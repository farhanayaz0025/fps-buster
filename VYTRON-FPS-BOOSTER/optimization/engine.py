"""Reversible process priority and Gaming Mode optimization engine with honest status codes."""

from __future__ import annotations

import os
import uuid
from typing import Any, Dict, List, Optional

try:
    import psutil  # type: ignore
except ImportError:
    psutil = None  # type: ignore

from config.constants import MODE_PROFILES, OptimizationMode
from core.logger import get_logger
from core.safety import is_critical_process, is_optional_background_app
from database.storage import VytronDatabase

logger = get_logger("vytron.optimizer")


def _priority_const(level: str) -> Optional[int]:
    if psutil is None or os.name != "nt":
        return None
    mapping = {
        "normal": psutil.NORMAL_PRIORITY_CLASS,
        "above_normal": psutil.ABOVE_NORMAL_PRIORITY_CLASS,
        "high": psutil.HIGH_PRIORITY_CLASS,
        "below_normal": psutil.BELOW_NORMAL_PRIORITY_CLASS,
    }
    return mapping.get(level)


def _priority_name_from_value(value: int) -> str:
    if psutil is None or os.name != "nt":
        return f"nice:{value}"
    reverse = {
        psutil.IDLE_PRIORITY_CLASS: "idle",
        psutil.BELOW_NORMAL_PRIORITY_CLASS: "below_normal",
        psutil.NORMAL_PRIORITY_CLASS: "normal",
        psutil.ABOVE_NORMAL_PRIORITY_CLASS: "above_normal",
        psutil.HIGH_PRIORITY_CLASS: "high",
    }
    return reverse.get(value, "normal")


class OptimizationEngine:
    """Applies real, reversible emulator priority adjustments and reports exact outcomes."""

    def __init__(self, db: Optional[VytronDatabase] = None) -> None:
        self.db = db or VytronDatabase()
        self.active_session_id: Optional[str] = None

    def analyze_background_candidates(self, min_memory_mb: int = 180) -> List[Dict[str, Any]]:
        if psutil is None:
            return []
        candidates: List[Dict[str, Any]] = []
        for proc in psutil.process_iter(["pid", "name", "memory_info"]):
            try:
                name = proc.info.get("name") or ""
                pid = int(proc.info.get("pid") or 0)
                if is_critical_process(name, pid) or not is_optional_background_app(name):
                    continue
                mem_mb = round(proc.info["memory_info"].rss / (1024 * 1024), 1)
                if mem_mb >= min_memory_mb:
                    candidates.append({"pid": pid, "name": name, "memory_mb": mem_mb})
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue
        candidates.sort(key=lambda item: item["memory_mb"], reverse=True)
        return candidates

    def activate_gaming_mode(
        self,
        mode: OptimizationMode = OptimizationMode.BALANCED,
        emulator_pids: Optional[List[int]] = None,
        approved_close_pids: Optional[List[int]] = None,
    ) -> Dict[str, Any]:
        profile = MODE_PROFILES[mode]
        session_id = uuid.uuid4().hex[:12]
        ram_before_mb = round(psutil.virtual_memory().used / (1024 * 1024), 1) if psutil else 0.0

        priority_changes: List[Dict[str, Any]] = []
        closed_apps: List[Dict[str, Any]] = []
        errors: List[str] = []

        if psutil is None:
            return {
                "ok": False,
                "status": "unavailable",
                "session_id": None,
                "mode": profile.id.value,
                "mode_label": profile.label,
                "errors": ["psutil is not installed. Cannot inspect or adjust running processes."],
                "priority_changes": [],
                "closed_apps": [],
            }

        # Close ONLY user-approved non-critical background apps.
        for pid in approved_close_pids or []:
            try:
                proc = psutil.Process(pid)
                name = proc.name()
                if is_critical_process(name, pid):
                    errors.append(f"Blocked protected process: {name} ({pid})")
                    continue
                proc.terminate()
                closed_apps.append({"pid": pid, "name": name})
                self.db.log_event("close_app", f"Closed user-approved app {name} (PID {pid})")
            except Exception as exc:
                errors.append(f"Failed to close PID {pid}: {exc}")

        # Adjust ONLY verified emulator PIDs on Windows.
        target_val = _priority_const(profile.emulator_priority)
        for pid in emulator_pids or []:
            if os.name != "nt":
                errors.append(f"Priority changes for PID {pid} require Windows 10/11.")
                continue
            try:
                proc = psutil.Process(pid)
                name = proc.name()
                if is_critical_process(name, pid):
                    errors.append(f"Skipped protected process {name} ({pid})")
                    continue
                original_label = _priority_name_from_value(int(proc.nice()))
                if target_val is None:
                    errors.append(f"Unsupported priority constant for PID {pid}.")
                    continue
                proc.nice(target_val)
                self.db.record_priority_snapshot(
                    session_id=session_id,
                    pid=pid,
                    process_name=name,
                    original_priority=original_label,
                    applied_priority=profile.emulator_priority,
                )
                priority_changes.append({"pid": pid, "name": name, "from": original_label, "to": profile.emulator_priority})
                logger.info("Priority adjusted: %s (%s) %s -> %s", name, pid, original_label, profile.emulator_priority)
            except Exception as exc:
                errors.append(f"Priority change failed for PID {pid}: {exc}")

        changed_count = len(priority_changes) + len(closed_apps)
        if changed_count > 0:
            self.active_session_id = session_id
            status = "partial" if errors else "succeeded"
            ok = True
        elif errors:
            status = "failed"
            ok = False
        else:
            status = "no_op"
            ok = False
            errors.append("No running emulator processes or approved background apps were selected to modify.")

        ram_after_mb = round(psutil.virtual_memory().used / (1024 * 1024), 1)
        report = {
            "ok": ok,
            "status": status,
            "session_id": session_id if changed_count > 0 else None,
            "mode": profile.id.value,
            "mode_label": profile.label,
            "ram_before_mb": ram_before_mb,
            "ram_after_mb": ram_after_mb,
            "ram_freed_mb": round(ram_before_mb - ram_after_mb, 1),
            "priority_changes": priority_changes,
            "closed_apps": closed_apps,
            "errors": errors,
        }
        self.db.log_event("gaming_mode_on", f"Gaming Mode ({profile.label}) finished with status={status}", report)
        return report

    def restore_previous_settings(self, session_id: Optional[str] = None) -> Dict[str, Any]:
        target_session = session_id or self.active_session_id
        snapshots = self.db.get_unrestored_snapshots(target_session)
        restored: List[Dict[str, Any]] = []
        errors: List[str] = []

        for snap in snapshots:
            pid = int(snap["pid"])
            original = str(snap["original_priority"])
            try:
                if psutil and psutil.pid_exists(pid) and os.name == "nt":
                    proc = psutil.Process(pid)
                    val = _priority_const(original)
                    if val is not None:
                        proc.nice(val)
                self.db.mark_snapshot_restored(int(snap["id"]))
                restored.append({"pid": pid, "name": snap["process_name"], "restored_to": original})
            except Exception as exc:
                errors.append(f"Could not restore {snap['process_name']} ({pid}): {exc}")

        if target_session == self.active_session_id:
            self.active_session_id = None

        status = "failed" if (errors and not restored) else ("partial" if errors else "succeeded")
        report = {
            "ok": not errors,
            "status": status,
            "session_id": target_session,
            "restored_count": len(restored),
            "restored": restored,
            "errors": errors,
        }
        self.db.log_event("gaming_mode_off", f"Restored {len(restored)} snapshot(s) with status={status}", report)
        return report
