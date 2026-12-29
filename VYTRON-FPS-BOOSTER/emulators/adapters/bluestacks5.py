"""BlueStacks 5 adapter with instance parsing and safe bluestacks.conf updates."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Dict, List, Optional

from emulators.base import EmulatorAdapter, EmulatorInstance
from optimization.config_backup import backup_config_file


def _parse_bluestacks_instances(config_paths: List[str], is_running: bool) -> List[EmulatorInstance]:
    names: Dict[str, str] = {}
    cfg_used: Optional[str] = None
    for cfg in config_paths:
        p = Path(cfg)
        if not p.is_file():
            continue
        cfg_used = str(p)
        try:
            text = p.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        for match in re.finditer(r'bst\.instance\.([A-Za-z0-9_]+)\.display_name="([^"]*)"', text):
            names[match.group(1)] = match.group(2) or match.group(1)
    if not names:
        if not cfg_used and not is_running:
            return []
        return [EmulatorInstance(id="Pie64", name="Default Instance", running=is_running, config_path=cfg_used)]
    return [
        EmulatorInstance(id=inst_id, name=disp, running=is_running, config_path=cfg_used)
        for inst_id, disp in sorted(names.items())
    ]


class BlueStacks5Adapter(EmulatorAdapter):
    id = "bluestacks5"
    name = "BlueStacks 5"
    process_names = ("HD-Player.exe", "Bluestacks.exe", "BstkSVC.exe")
    exe_path_keywords = ("bluestacks_nxt",)
    install_candidates = (
        r"C:\Program Files\BlueStacks_nxt\HD-Player.exe",
        r"C:\Program Files (x86)\BlueStacks_nxt\HD-Player.exe",
    )
    config_candidates = (r"C:\ProgramData\BlueStacks_nxt\bluestacks.conf",)
    registry_keys = (
        r"SOFTWARE\BlueStacks_nxt",
        r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\BlueStacks_nxt",
    )
    supported_renderers = ("OpenGL", "DirectX", "Vulkan")
    supported_fps = (60, 90, 120, 240)
    supported_resolutions = ("960x540", "1280x720", "1600x900", "1920x1080")

    def build_launch_args(self, instance_id: Optional[str] = None) -> List[str]:
        return ["--instance", instance_id] if instance_id else []

    def discover_instances(self, config_paths: List[str], is_running: bool) -> List[EmulatorInstance]:
        return _parse_bluestacks_instances(config_paths, is_running)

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
        if resolution not in self.supported_resolutions or renderer not in self.supported_renderers:
            return {"ok": False, "status": "unsupported", "message": "Requested setting is not supported by BlueStacks 5."}

        backup = backup_config_file(path, emulator_id=self.id)
        if not backup["ok"]:
            return backup

        width, height = resolution.split("x")
        renderer_map = {"OpenGL": "gl", "DirectX": "dx", "Vulkan": "vlcn"}
        text = path.read_text(encoding="utf-8", errors="ignore")
        inst_match = re.search(r"bst\.instance\.([A-Za-z0-9_]+)\.", text)
        inst = inst_match.group(1) if inst_match else "Pie64"

        updates = {
            f"bst.instance.{inst}.cpus": str(cpu_cores),
            f"bst.instance.{inst}.ram": str(ram_mb),
            f"bst.instance.{inst}.fb_width": width,
            f"bst.instance.{inst}.fb_height": height,
            f"bst.instance.{inst}.dpi": str(dpi),
            f"bst.instance.{inst}.max_fps": str(fps_limit),
            f"bst.instance.{inst}.graphics_renderer": renderer_map[renderer],
        }
        updated_keys: List[str] = []
        for k, v in updates.items():
            pattern = re.compile(rf'^{re.escape(k)}="[^"]*"$', re.M)
            replacement = f'{k}="{v}"'
            if pattern.search(text):
                text = pattern.sub(replacement, text)
            else:
                text += f"\n{replacement}"
            updated_keys.append(k)

        path.write_text(text, encoding="utf-8")
        return {
            "ok": True,
            "status": "applied",
            "message": f"Updated {len(updated_keys)} BlueStacks 5 setting(s) for instance '{inst}'.",
            "backup_path": backup["backup_path"],
            "updated_keys": updated_keys,
        }
