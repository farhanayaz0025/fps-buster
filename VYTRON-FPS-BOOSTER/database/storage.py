"""SQLite storage layer for settings, optimization snapshots, and audit logs."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


DEFAULT_SETTINGS: Dict[str, Any] = {
    "theme": "dark",
    "auto_detect_emulator": True,
    "refresh_rate_ms": 1500,
    "default_mode": "balanced",
    "start_with_windows": False,
    "warn_high_cpu_pct": 88,
    "warn_high_ram_pct": 85,
    "log_system_changes": True,
}


class VytronDatabase:
    """Thread-safe local SQLite store for VYTRON FPS BOOSTER."""

    def __init__(self, db_path: Optional[Path] = None) -> None:
        if db_path is None:
            base = Path(__file__).resolve().parent.parent / "database"
            base.mkdir(parents=True, exist_ok=True)
            db_path = base / "vytron.db"
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self.db_path))
        conn.row_factory = sqlite3.Row
        return conn

    def _init_schema(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS settings (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS optimization_snapshots (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    pid INTEGER NOT NULL,
                    process_name TEXT NOT NULL,
                    original_priority TEXT NOT NULL,
                    applied_priority TEXT NOT NULL,
                    restored INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    restored_at TEXT
                );

                CREATE TABLE IF NOT EXISTS audit_log (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    category TEXT NOT NULL,
                    message TEXT NOT NULL,
                    details_json TEXT,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS fps_sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    label TEXT NOT NULL,
                    source TEXT NOT NULL,
                    avg_fps REAL NOT NULL,
                    min_fps REAL NOT NULL,
                    max_fps REAL NOT NULL,
                    low_1pct REAL NOT NULL,
                    stutter_count INTEGER NOT NULL,
                    sample_count INTEGER NOT NULL,
                    created_at TEXT NOT NULL
                );
                """
            )
            now = datetime.now(timezone.utc).isoformat()
            for key, value in DEFAULT_SETTINGS.items():
                conn.execute(
                    "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?, ?, ?)",
                    (key, json.dumps(value), now),
                )

    def get_all_settings(self) -> Dict[str, Any]:
        result = dict(DEFAULT_SETTINGS)
        with self._connect() as conn:
            rows = conn.execute("SELECT key, value FROM settings").fetchall()
            for row in rows:
                try:
                    result[row["key"]] = json.loads(row["value"])
                except json.JSONDecodeError:
                    result[row["key"]] = row["value"]
        return result

    def set_setting(self, key: str, value: Any) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO settings (key, value, updated_at)
                VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
                """,
                (key, json.dumps(value), now),
            )

    def export_settings(self) -> Dict[str, Any]:
        return {
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "settings": self.get_all_settings(),
        }

    def import_settings(self, payload: Dict[str, Any]) -> int:
        raw = payload.get("settings", payload)
        count = 0
        for key in DEFAULT_SETTINGS:
            if key in raw:
                self.set_setting(key, raw[key])
                count += 1
        return count

    def record_priority_snapshot(
        self,
        session_id: str,
        pid: int,
        process_name: str,
        original_priority: str,
        applied_priority: str,
    ) -> int:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO optimization_snapshots
                (session_id, pid, process_name, original_priority, applied_priority, restored, created_at)
                VALUES (?, ?, ?, ?, ?, 0, ?)
                """,
                (session_id, pid, process_name, original_priority, applied_priority, now),
            )
            return int(cur.lastrowid)

    def get_unrestored_snapshots(self, session_id: Optional[str] = None) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            if session_id:
                rows = conn.execute(
                    "SELECT * FROM optimization_snapshots WHERE restored = 0 AND session_id = ? ORDER BY id DESC",
                    (session_id,),
                ).fetchall()
            else:
                rows = conn.execute(
                    "SELECT * FROM optimization_snapshots WHERE restored = 0 ORDER BY id DESC"
                ).fetchall()
        return [dict(r) for r in rows]

    def mark_snapshot_restored(self, snapshot_id: int) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                "UPDATE optimization_snapshots SET restored = 1, restored_at = ? WHERE id = ?",
                (now, snapshot_id),
            )

    def log_event(self, category: str, message: str, details: Optional[Dict[str, Any]] = None) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                "INSERT INTO audit_log (category, message, details_json, created_at) VALUES (?, ?, ?, ?)",
                (category, message, json.dumps(details or {}), now),
            )

    def get_recent_logs(self, limit: int = 100) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT id, category, message, details_json, created_at FROM audit_log ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [
            {
                "id": r["id"],
                "category": r["category"],
                "message": r["message"],
                "details": json.loads(r["details_json"] or "{}"),
                "created_at": r["created_at"],
            }
            for r in rows
        ]

    def save_fps_session(self, stats: Dict[str, Any]) -> int:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            cur = conn.execute(
                """
                INSERT INTO fps_sessions
                (label, source, avg_fps, min_fps, max_fps, low_1pct, stutter_count, sample_count, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    stats["label"],
                    stats["source"],
                    stats["avg_fps"],
                    stats["min_fps"],
                    stats["max_fps"],
                    stats["low_1pct"],
                    stats["stutter_count"],
                    stats["sample_count"],
                    now,
                ),
            )
            return int(cur.lastrowid)

    def list_fps_sessions(self, limit: int = 30) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM fps_sessions ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
        return [dict(r) for r in rows]
