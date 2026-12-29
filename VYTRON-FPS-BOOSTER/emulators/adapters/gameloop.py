"""GameLoop adapter."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

from emulators.base import EmulatorAdapter
from optimization.config_backup import backup_config_file


class GameLoopAdapter(EmulatorAdapter):
    id = "gameloop"
    name = "GameLoop"
    process_names = ("AndroidEmulatorEx.exe", "AndroidEmulator.exe", "AppMarket.exe")
    exe_path_keywords = ("txgameassistant", "gameloop")
    install_candidates = (
        r"C:\Program Files\TxGameAssistant\UI\AndroidEmulatorEx.exe",
        r"D:\Program Files\TxGameAssistant\UI\AndroidEmulatorEx.exe",
    )
    config_candidates = (
        r"C:\Program Files\TxGameAssistant\UI\config.ini",
        r"D:\Program Files\TxGameAssistant\UI\config.ini",
    )
    registry_keys = (
        r"SOFTWARE\WOW6432Node\Tencent\MobileGamePC\UI",
        r"SOFTWARE\Tencent\MobileGamePC\UI",
    )
    supported_renderers = ("OpenGL+", "DirectX+", "Smart Mode")
    supported_fps = (60, 90, 120)
    supported_resolutions = ("1024x576", "1280x720", "1600x900", "1920x1080")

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
            "message": "GameLoop config backed up. Set Engine mode (DirectX+/OpenGL+) directly inside GameLoop Settings.",
            "backup_path": backup["backup_path"],
        }
