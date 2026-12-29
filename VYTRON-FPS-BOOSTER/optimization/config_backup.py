"""Safe backup and restore utilities for emulator configuration files."""

from __future__ import annotations

import shutil
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional


DEFAULT_BACKUP_DIR = Path(__file__).resolve().parent.parent / "database" / "backups"


def backup_config_file(
    config_path: Path,
    emulator_id: str,
    backup_dir: Optional[Path] = None,
) -> Dict[str, Any]:
    """Create a timestamped byte-exact backup before modifying any emulator config."""
    src = Path(config_path)
    if not src.is_file():
        return {"ok": False, "status": "missing_file", "message": f"Cannot back up missing file: {src}"}

    target_dir = (backup_dir or DEFAULT_BACKUP_DIR) / emulator_id
    target_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    dest = target_dir / f"{stamp}_{src.name}.bak"

    try:
        shutil.copy2(src, dest)
        return {
            "ok": True,
            "status": "backed_up",
            "original_path": str(src),
            "backup_path": str(dest),
            "message": f"Backed up {src.name} to {dest.name}.",
        }
    except OSError as exc:
        return {"ok": False, "status": "backup_failed", "message": f"Backup failed: {exc}"}


def restore_config_backup(backup_path: str, original_path: str) -> Dict[str, Any]:
    """Restore a previously backed-up configuration file exactly."""
    bak = Path(backup_path)
    dest = Path(original_path)
    if not bak.is_file():
        return {"ok": False, "status": "missing_backup", "message": f"Backup file not found: {bak}"}
    try:
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(bak, dest)
        return {
            "ok": True,
            "status": "restored",
            "message": f"Restored {dest.name} from backup {bak.name}.",
        }
    except OSError as exc:
        return {"ok": False, "status": "restore_failed", "message": f"Restore failed: {exc}"}


def list_backups(emulator_id: Optional[str] = None, backup_dir: Optional[Path] = None) -> List[Dict[str, str]]:
    root = backup_dir or DEFAULT_BACKUP_DIR
    if not root.exists():
        return []
    search_dirs = [root / emulator_id] if emulator_id else [d for d in root.iterdir() if d.is_dir()]
    items: List[Dict[str, str]] = []
    for folder in search_dirs:
        if not folder.exists():
            continue
        for f in sorted(folder.glob("*.bak"), reverse=True):
            items.append({"emulator_id": folder.name, "filename": f.name, "path": str(f)})
    return items
