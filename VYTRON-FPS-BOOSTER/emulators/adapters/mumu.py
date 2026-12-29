"""MuMu Player adapter."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

from emulators.base import EmulatorAdapter
from optimization.config_backup import backup_config_file


class MuMuPlayerAdapter(EmulatorAdapter):
    id = "mumu"
    name = "MuMu Player"
    process_names = ("MuMuPlayer.exe", "MuMuVMMHeadless.exe", "NemuPlayer.exe")
    exe_path_keywords = ("mumu", "nemu")
    install_candidates = (
        r"C:\Program Files\Netease\MuMuPlayer-12.0\shell\MuMuPlayer.exe",
        r"C:\Program Files\Netease\MuMu\emulator\nemu\EmulatorShell\NemuPlayer.exe",
        r"D:\Program Files\Netease\MuMuPlayer-12.0\shell\MuMuPlayer.exe",
    )
    config_candidates = (
        r"C:\Program Files\Netease\MuMuPlayer-12.0\vms\*\configs\customer_config.json",
    )
    registry_keys = (
        r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\MuMuPlayer-12.0",
        r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\Nemu",
    )
    supported_renderers = ("Vulkan", "DirectX")
    supported_fps = (60, 90, 120)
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
            "message": "MuMu config backed up. Apply recommended CPU/RAM/DirectX settings inside MuMu Settings.",
            "backup_path": backup["backup_path"],
        }
