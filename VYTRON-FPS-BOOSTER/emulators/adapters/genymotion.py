"""Genymotion emulator adapter."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List

from emulators.base import EmulatorAdapter, EmulatorInstance


class GenymotionAdapter(EmulatorAdapter):
    id = "genymotion"
    name = "Genymotion"
    process_names = ("genymotion.exe", "player.exe", "VBoxHeadless.exe")
    exe_path_keywords = ("genymotion", "genymobile")
    install_candidates = (
        r"C:\Program Files\Genymobile\Genymotion\genymotion.exe",
        r"C:\Program Files\Genymobile\Genymotion\player.exe",
    )
    config_candidates = (r"%LOCALAPPDATA%\Genymobile\Genymotion\deployed\*\*.vbox",)
    registry_keys = (
        r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\Genymotion",
    )
    supported_renderers = ("OpenGL", "ANGLE")
    supported_fps = (60,)
    supported_resolutions = ("1280x720", "1600x900", "1920x1080")

    def discover_instances(self, config_paths: List[str], is_running: bool) -> List[EmulatorInstance]:
        return [
            EmulatorInstance(id=Path(c).parent.name, name=Path(c).parent.name, running=is_running, config_path=c)
            for c in config_paths
        ]

    def apply_config_overrides(
        self, config_path: str, cpu_cores: int, ram_mb: int, resolution: str, dpi: int, fps_limit: int, renderer: str
    ) -> Dict[str, Any]:
        return {
            "ok": False,
            "status": "manual_recommended",
            "message": "Use Genymotion Device Manager to adjust VirtualBox CPU/RAM safely without corrupting .vbox state.",
        }
