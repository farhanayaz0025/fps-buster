"""NoxPlayer adapter."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

from emulators.base import EmulatorAdapter
from optimization.config_backup import backup_config_file


class NoxPlayerAdapter(EmulatorAdapter):
    id = "nox"
    name = "NoxPlayer"
    process_names = ("Nox.exe", "NoxVMHandle.exe", "MultiPlayerManager.exe")
    exe_path_keywords = ("nox",)
    install_candidates = (
        r"C:\Program Files (x86)\Nox\bin\Nox.exe",
        r"C:\Program Files\Nox\bin\Nox.exe",
        r"D:\Program Files\Nox\bin\Nox.exe",
    )
    config_candidates = (r"%LOCALAPPDATA%\Nox\conf.ini",)
    registry_keys = (
        r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Nox",
        r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Nox",
    )
    supported_renderers = ("OpenGL", "DirectX")
    supported_fps = (60, 120)
    supported_resolutions = ("960x540", "1280x720", "1600x900", "1920x1080")

    def apply_config_overrides(
        self, config_path: str, cpu_cores: int, ram_mb: int, resolution: str, dpi: int, fps_limit: int, renderer: str
    ) -> Dict[str, Any]:
        path = Path(config_path)
        if not path.is_file():
            return {"ok": False, "status": "missing_config", "message": f"Config not found: {config_path}"}
        backup = backup_config_file(path, emulator_id=self.id)
        if not backup["ok"]:
            return backup
        return {
            "ok": False,
            "status": "manual_recommended",
            "message": "Nox conf.ini backed up. Apply CPU/RAM/FPS values in Nox System Settings for safe persistence.",
            "backup_path": backup["backup_path"],
        }
