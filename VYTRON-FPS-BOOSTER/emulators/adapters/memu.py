"""MEmu Play adapter."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List

from emulators.base import EmulatorAdapter, EmulatorInstance
from optimization.config_backup import backup_config_file


class MEmuAdapter(EmulatorAdapter):
    id = "memu"
    name = "MEmu Play"
    process_names = ("MEmu.exe", "MEmuHeadless.exe", "MEmuConsole.exe")
    exe_path_keywords = ("memu", "microvirt")
    install_candidates = (
        r"C:\Program Files\Microvirt\MEmu\MEmu.exe",
        r"C:\Program Files (x86)\Microvirt\MEmu\MEmu.exe",
        r"D:\Program Files\Microvirt\MEmu\MEmu.exe",
    )
    config_candidates = (
        r"C:\Program Files\Microvirt\MEmu\MemuHyperv VMs\*\*.memu",
    )
    registry_keys = (
        r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\MEmu",
        r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\MEmu",
    )
    supported_renderers = ("OpenGL", "DirectX")
    supported_fps = (60, 90, 120)
    supported_resolutions = ("960x540", "1280x720", "1600x900", "1920x1080")

    def discover_instances(self, config_paths: List[str], is_running: bool) -> List[EmulatorInstance]:
        return [
            EmulatorInstance(id=Path(c).stem, name=Path(c).stem, running=is_running, config_path=c)
            for c in config_paths
        ]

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
            "message": "MEmu VM XML backup created. Adjust CPU/RAM/FPS inside MEmu Settings to prevent VM checksum mismatch.",
            "backup_path": backup["backup_path"],
        }
