"""LDPlayer adapter reading leidian*.config JSON instances safely."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from emulators.base import EmulatorAdapter, EmulatorInstance
from optimization.config_backup import backup_config_file


class LDPlayerAdapter(EmulatorAdapter):
    id = "ldplayer"
    name = "LDPlayer"
    process_names = ("dnplayer.exe", "LdVBoxHeadless.exe", "Ld9BoxHeadless.exe")
    exe_path_keywords = ("ldplayer",)
    install_candidates = (
        r"C:\LDPlayer\LDPlayer9\dnplayer.exe",
        r"C:\LDPlayer\LDPlayer4.0\dnplayer.exe",
        r"D:\LDPlayer\LDPlayer9\dnplayer.exe",
        r"E:\LDPlayer\LDPlayer9\dnplayer.exe",
    )
    config_candidates = (
        r"C:\LDPlayer\LDPlayer9\vms\config\leidian*.config",
        r"D:\LDPlayer\LDPlayer9\vms\config\leidian*.config",
    )
    registry_keys = (
        r"SOFTWARE\XuanZhi\LDPlayer9",
        r"SOFTWARE\WOW6432Node\XuanZhi\LDPlayer9",
    )
    supported_renderers = ("OpenGL", "DirectX")
    supported_fps = (60, 90, 120)
    supported_resolutions = ("960x540", "1280x720", "1600x900", "1920x1080")

    def build_launch_args(self, instance_id: Optional[str] = None) -> List[str]:
        return [f"index={instance_id}"] if instance_id else []

    def discover_instances(self, config_paths: List[str], is_running: bool) -> List[EmulatorInstance]:
        instances: List[EmulatorInstance] = []
        for cfg in config_paths:
            p = Path(cfg)
            stem = p.stem.replace("leidian", "")
            if not stem.isdigit():
                continue
            disp = f"LDPlayer Instance {stem}"
            try:
                data = json.loads(p.read_text(encoding="utf-8", errors="ignore"))
                disp = str(data.get("statusSettings.playerName") or disp)
            except (json.JSONDecodeError, OSError):
                pass
            instances.append(EmulatorInstance(id=stem, name=disp, running=is_running, config_path=str(p)))
        return instances

    def apply_config_overrides(
        self,
        config_path: str,
        cpu_cores: int,
        ram_mb: int,
        resolution: str,
        dpi: int,
        fps_limit: int,
        renderer: str,
    ) -> Dict[str, Any]:
        path = Path(config_path)
        if not path.is_file():
            return {"ok": False, "status": "missing_config", "message": f"Config not found: {config_path}"}
        backup = backup_config_file(path, emulator_id=self.id)
        if not backup["ok"]:
            return backup

        try:
            data = json.loads(path.read_text(encoding="utf-8", errors="ignore"))
        except json.JSONDecodeError as exc:
            return {"ok": False, "status": "failed", "message": f"Invalid LDPlayer JSON config: {exc}"}

        width, height = [int(x) for x in resolution.split("x")]
        data["advancedSettings.cpuCount"] = int(cpu_cores)
        data["advancedSettings.memorySize"] = int(ram_mb)
        data["advancedSettings.resolution"] = {"width": width, "height": height}
        data["advancedSettings.resolutionDpi"] = int(dpi)
        data["basicSettings.fps"] = int(fps_limit)
        path.write_text(json.dumps(data, indent=2), encoding="utf-8")
        return {
            "ok": True,
            "status": "applied",
            "message": f"Updated LDPlayer config ({cpu_cores} cores, {ram_mb} MB, {resolution}, {fps_limit} FPS).",
            "backup_path": backup["backup_path"],
        }
