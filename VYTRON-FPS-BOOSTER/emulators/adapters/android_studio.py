"""Android Studio Emulator (AVD / qemu-system-x86_64) adapter."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any, Dict, List, Optional

from emulators.base import EmulatorAdapter, EmulatorInstance
from optimization.config_backup import backup_config_file


class AndroidStudioEmulatorAdapter(EmulatorAdapter):
    id = "android_studio"
    name = "Android Studio Emulator"
    process_names = ("emulator.exe", "qemu-system-x86_64.exe", "qemu-system-x86_64-headless.exe")
    exe_path_keywords = ("android", "sdk", "emulator")
    install_candidates = (
        r"%LOCALAPPDATA%\Android\Sdk\emulator\emulator.exe",
        r"C:\Android\Sdk\emulator\emulator.exe",
    )
    config_candidates = (
        os.path.join("~", ".android", "avd", "*.avd", "config.ini"),
        r"%USERPROFILE%\.android\avd\*\config.ini",
    )
    registry_keys = (r"SOFTWARE\Android Studio",)
    supported_renderers = ("Hardware (ANGLE)", "Host GPU (OpenGL)", "SwiftShader")
    supported_fps = (60,)
    supported_resolutions = ("960x540", "1280x720", "1600x900", "1920x1080")

    def build_launch_args(self, instance_id: Optional[str] = None) -> List[str]:
        return ["-avd", instance_id] if instance_id else []

    def find_config_files(self) -> List[str]:
        found: List[str] = []
        avd_dir = Path(os.path.expanduser("~/.android/avd"))
        if avd_dir.is_dir():
            for child in sorted(avd_dir.glob("*.avd")):
                cfg = child / "config.ini"
                if cfg.is_file():
                    found.append(str(cfg))
        return found

    def discover_instances(self, config_paths: List[str], is_running: bool) -> List[EmulatorInstance]:
        return [
            EmulatorInstance(
                id=Path(c).parent.stem,
                name=Path(c).parent.stem,
                running=is_running,
                config_path=c,
            )
            for c in config_paths
        ]

    def apply_config_overrides(
        self, config_path: str, cpu_cores: int, ram_mb: int, resolution: str, dpi: int, fps_limit: int, renderer: str
    ) -> Dict[str, Any]:
        path = Path(config_path)
        if not path.is_file():
            return {"ok": False, "status": "missing_config", "message": f"AVD config not found: {config_path}"}
        backup = backup_config_file(path, emulator_id=self.id)
        if not backup["ok"]:
            return backup
        width, height = resolution.split("x")
        lines = path.read_text(encoding="utf-8", errors="ignore").splitlines()
        kv: Dict[str, str] = {}
        for line in lines:
            if "=" in line:
                k, v = line.split("=", 1)
                kv[k.strip()] = v.strip()
        kv["hw.cpu.ncore"] = str(cpu_cores)
        kv["hw.ramSize"] = str(ram_mb)
        kv["hw.lcd.width"] = width
        kv["hw.lcd.height"] = height
        kv["hw.lcd.density"] = str(dpi)
        kv["hw.gpu.enabled"] = "yes"
        path.write_text("\n".join(f"{k}={v}" for k, v in kv.items()) + "\n", encoding="utf-8")
        return {
            "ok": True,
            "status": "applied",
            "message": f"Updated AVD config ({cpu_cores} cores, {ram_mb} MB RAM, {resolution}).",
            "backup_path": backup["backup_path"],
        }
