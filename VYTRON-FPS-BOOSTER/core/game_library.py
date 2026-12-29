"""SQLite-backed Game Library with safe read-only emulator game detection."""

from __future__ import annotations

import os
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from emulators.detector import detect_emulators, get_adapter

KNOWN_GAME_SIGNATURES = (
    {
        "id": "free_fire",
        "name": "Free Fire",
        "package_name": "com.dts.freefireth",
        "keywords": ("free fire", "com.dts.freefireth"),
        "exclude_keywords": ("max", "freefiremax"),
        "icon_type": "freefire",
    },
    {
        "id": "free_fire_max",
        "name": "Free Fire MAX",
        "package_name": "com.dts.freefiremax",
        "keywords": ("free fire max", "com.dts.freefiremax"),
        "exclude_keywords": (),
        "icon_type": "freefire_max",
    },
)


class GameLibraryStore:
    """Persists detected and manually added games inside local SQLite."""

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
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS games (
                    id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    package_name TEXT,
                    emulator_id TEXT NOT NULL,
                    launch_target TEXT,
                    icon_type TEXT NOT NULL DEFAULT 'custom',
                    is_manual INTEGER NOT NULL DEFAULT 0,
                    detected_source TEXT,
                    last_played_at TEXT,
                    created_at TEXT NOT NULL
                )
                """
            )

    def list_games(self) -> List[Dict[str, Any]]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM games ORDER BY (last_played_at IS NULL), last_played_at DESC, name ASC"
            ).fetchall()
        return [dict(r) for r in rows]

    def add_game(
        self,
        name: str,
        emulator_id: str,
        package_name: str = "",
        launch_target: str = "",
        icon_type: str = "custom",
        is_manual: bool = True,
        detected_source: str = "Manual Entry",
        game_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        cleaned_name = (name or "").strip()
        if not cleaned_name:
            raise ValueError("Game name is required.")
        gid = game_id or f"game_{uuid.uuid4().hex[:10]}"
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO games (id, name, package_name, emulator_id, launch_target, icon_type, is_manual, detected_source, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO UPDATE SET
                    name=excluded.name,
                    emulator_id=excluded.emulator_id,
                    package_name=excluded.package_name,
                    launch_target=excluded.launch_target
                """,
                (gid, cleaned_name, package_name.strip(), emulator_id, launch_target.strip(), icon_type, int(is_manual), detected_source, now),
            )
            row = conn.execute("SELECT * FROM games WHERE id = ?", (gid,)).fetchone()
        return dict(row) if row else {}

    def remove_game(self, game_id: str) -> bool:
        with self._connect() as conn:
            cur = conn.execute("DELETE FROM games WHERE id = ?", (game_id,))
            return cur.rowcount > 0

    def mark_played(self, game_id: str) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self._connect() as conn:
            conn.execute("UPDATE games SET last_played_at = ? WHERE id = ?", (now, game_id))

    def detect_installed_games(self) -> List[Dict[str, Any]]:
        """Read-only scan of Windows Desktop shortcuts & emulator metadata for Free Fire / MAX."""
        found: List[Dict[str, Any]] = []
        if os.name != "nt":
            return found

        desktop = Path(os.path.expandvars(r"%USERPROFILE%\Desktop"))
        shortcuts = list(desktop.glob("*.lnk")) if desktop.is_dir() else []
        emulators = detect_emulators()
        first_installed = next((e["id"] for e in emulators if e["installed"]), "bluestacks5")

        for shortcut in shortcuts:
            lower = shortcut.stem.lower()
            for sig in KNOWN_GAME_SIGNATURES:
                if any(ex in lower for ex in sig["exclude_keywords"]):
                    continue
                if any(kw in lower for kw in sig["keywords"]):
                    entry = self.add_game(
                        game_id=f"auto_{sig['id']}",
                        name=sig["name"],
                        emulator_id=str(first_installed),
                        package_name=sig["package_name"],
                        launch_target=str(shortcut),
                        icon_type=sig["icon_type"],
                        is_manual=False,
                        detected_source=f"Shortcut: {shortcut.name}",
                    )
                    found.append(entry)
        return found

    def launch_game(self, game_id: str) -> Dict[str, Any]:
        games = [g for g in self.list_games() if g["id"] == game_id]
        if not games:
            return {"ok": False, "status": "not_found", "message": "Game not found in library."}
        game = games[0]
        target = game.get("launch_target") or ""
        if target and os.name == "nt" and Path(target).is_file():
            try:
                os.startfile(target)  # type: ignore[attr-defined]
                self.mark_played(game_id)
                return {"ok": True, "status": "launched", "message": f"Launched {game['name']}."}
            except OSError as exc:
                return {"ok": False, "status": "failed", "message": f"Could not launch shortcut: {exc}"}

        adapter = get_adapter(str(game["emulator_id"]))
        if not adapter:
            return {"ok": False, "status": "no_adapter", "message": f"No adapter for emulator '{game['emulator_id']}'."}
        res = adapter.start()
        if res.get("ok"):
            self.mark_played(game_id)
        return res
