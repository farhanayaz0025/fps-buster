"""Base class and shared types for modular Windows Android emulator adapters."""

from __future__ import annotations

import os
import re
import subprocess
import time
from abc import ABC, abstractmethod
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

try:
    import psutil  # type: ignore
except ImportError:
    psutil = None  # type: ignore


@dataclass
class EmulatorInstance:
    id: str
    name: str
    running: bool = False
    config_path: Optional[str] = None


@dataclass
class EmulatorDetection:
    id: str
    name: str
    installed: bool
    running: bool
    install_path: Optional[str] = None
    executable_path: Optional[str] = None
    version: str = "Unknown"
    running_pids: List[int] = field(default_factory=list)
    active_process: Optional[str] = None
    instances: List[Dict[str, Any]] = field(default_factory=list)
    config_found: bool = False
    config_paths: List[str] = field(default_factory=list)
    crashed_detected: bool = False
    crash_message: Optional[str] = None
    supported_renderers: List[str] = field(default_factory=list)
    supported_fps: List[int] = field(default_factory=list)
    supported_resolutions: List[str] = field(default_factory=list)
    status_message: str = "Not detected"

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def read_windows_registry_paths(subkey_patterns: Tuple[str, ...]) -> List[str]:
    """Query Windows Uninstall / software registry keys safely when on Windows."""
    if os.name != "nt":
        return []
    found: List[str] = []
    try:
        import winreg  # type: ignore

        hives = [winreg.HKEY_LOCAL_MACHINE, winreg.HKEY_CURRENT_USER]
        for hive in hives:
            for key_path in subkey_patterns:
                try:
                    with winreg.OpenKey(hive, key_path) as key:
                        for value_name in ("InstallLocation", "InstallDir", "DisplayIcon", "Path"):
                            try:
                                raw, _ = winreg.QueryValueEx(key, value_name)
                                if raw:
                                    cleaned = str(raw).strip().strip('"').split(",")[0]
                                    if cleaned and cleaned not in found:
                                        found.append(cleaned)
                            except OSError:
                                continue
                except OSError:
                    continue
    except ImportError:
        return []
    return found


def read_windows_file_version(exe_path: Optional[str]) -> str:
    """Extract executable FileVersion on Windows without spawning external shells."""
    if not exe_path or os.name != "nt":
        return "Unknown"
    try:
        import win32api  # type: ignore

        info = win32api.GetFileVersionInfo(exe_path, "\\")
        ms = info.get("FileVersionMS", 0)
        ls = info.get("FileVersionLS", 0)
        return f"{ms >> 16}.{ms & 0xFFFF}.{ls >> 16}.{ls & 0xFFFF}"
    except Exception:
        return "Unknown"


class EmulatorAdapter(ABC):
    """Abstract adapter for detecting, inspecting, and safely controlling an Android emulator."""

    id: str
    name: str
    process_names: Tuple[str, ...]
    exe_path_keywords: Tuple[str, ...] = ()
    install_candidates: Tuple[str, ...] = ()
    config_candidates: Tuple[str, ...] = ()
    registry_keys: Tuple[str, ...] = ()
    supported_renderers: Tuple[str, ...] = ("OpenGL", "DirectX")
    supported_fps: Tuple[int, ...] = (60, 90, 120)
    supported_resolutions: Tuple[str, ...] = ("1280x720", "1600x900", "1920x1080")

    def __init__(self) -> None:
        self._last_running_pids: Set[int] = set()
        self._intentional_stop: bool = False

    def find_executable(self) -> Optional[str]:
        """Find installed executable path using default locations and Windows registry."""
        for candidate in self.install_candidates:
            expanded = os.path.expandvars(candidate)
            if Path(expanded).is_file():
                return str(Path(expanded))

        for reg_path in read_windows_registry_paths(self.registry_keys):
            p = Path(reg_path)
            if p.is_file() and p.suffix.lower() == ".exe":
                return str(p)
            if p.is_dir():
                for pname in self.process_names:
                    test = p / pname
                    if test.is_file():
                        return str(test)
        return None

    def find_config_files(self) -> List[str]:
        found: List[str] = []
        for candidate in self.config_candidates:
            expanded = os.path.expandvars(candidate)
            if "*" in expanded:
                p = Path(expanded)
                if p.parent.exists():
                    for match in sorted(p.parent.glob(p.name)):
                        if match.is_file():
                            found.append(str(match))
            elif Path(expanded).is_file():
                found.append(str(Path(expanded)))
        return found

    def matches_process(self, proc_name: str, proc_exe: Optional[str]) -> bool:
        """Verify process belongs to this specific emulator (prevents BlueStacks/MSI collisions)."""
        name_lower = (proc_name or "").lower()
        if not any(name_lower == target.lower() for target in self.process_names):
            return False
        if not self.exe_path_keywords:
            return True
        if not proc_exe:
            return True
        exe_lower = proc_exe.lower()
        return any(kw.lower() in exe_lower for kw in self.exe_path_keywords)

    def find_running_processes(self) -> Tuple[List[int], Optional[str]]:
        if psutil is None:
            return [], None
        pids: List[int] = []
        active_name: Optional[str] = None
        for proc in psutil.process_iter(["pid", "name", "exe"]):
            try:
                name = proc.info.get("name") or ""
                exe = proc.info.get("exe")
                pid = int(proc.info.get("pid") or 0)
                if self.matches_process(name, exe):
                    pids.append(pid)
                    if active_name is None:
                        active_name = name
            except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
                continue
        return pids, active_name

    def detect_version(self, exe_path: Optional[str], config_paths: List[str]) -> str:
        ver = read_windows_file_version(exe_path)
        if ver != "Unknown":
            return ver
        for cfg in config_paths:
            try:
                text = Path(cfg).read_text(encoding="utf-8", errors="ignore")[:8192]
                m = re.search(r'(?:version|ver|bst\.version)[\s=":=]+([0-9]+\.[0-9][0-9.]*)', text, re.I)
                if m:
                    return m.group(1)
            except OSError:
                continue
        return "Unknown"

    def discover_instances(self, config_paths: List[str], is_running: bool) -> List[EmulatorInstance]:
        """Override in adapters that support named multi-instance enumeration."""
        if not config_paths and not is_running:
            return []
        return [
            EmulatorInstance(
                id="default",
                name="Default Instance",
                running=is_running,
                config_path=config_paths[0] if config_paths else None,
            )
        ]

    def evaluate_crash(self, current_pids: List[int]) -> Tuple[bool, Optional[str]]:
        """Detect unexpected process exit between polls when not intentionally stopped."""
        current_set = set(current_pids)
        crashed = False
        message: Optional[str] = None
        if self._last_running_pids and not current_set and not self._intentional_stop:
            crashed = True
            gone = ", ".join(str(p) for p in sorted(self._last_running_pids))
            message = f"Process(es) {gone} exited unexpectedly while monitored."
        if current_set:
            self._intentional_stop = False
        self._last_running_pids = current_set
        return crashed, message

    def detect(self) -> EmulatorDetection:
        exe_path = self.find_executable()
        config_paths = self.find_config_files()
        running_pids, active_proc = self.find_running_processes()
        installed = exe_path is not None
        running = len(running_pids) > 0
        crashed, crash_msg = self.evaluate_crash(running_pids)
        instances = self.discover_instances(config_paths, running)
        version = self.detect_version(exe_path, config_paths) if (installed or config_paths) else "Unknown"
        install_dir = str(Path(exe_path).parent) if exe_path else None

        if running:
            status = f"Running ({active_proc}, {len(running_pids)} PID(s))"
        elif crashed:
            status = "Unexpected exit detected"
        elif installed:
            status = "Installed (stopped)"
        elif os.name != "nt":
            status = "Unavailable on non-Windows host"
        else:
            status = "Not installed"

        return EmulatorDetection(
            id=self.id,
            name=self.name,
            installed=installed,
            running=running,
            install_path=install_dir,
            executable_path=exe_path,
            version=version,
            running_pids=running_pids,
            active_process=active_proc,
            instances=[asdict(i) for i in instances],
            config_found=len(config_paths) > 0,
            config_paths=config_paths,
            crashed_detected=crashed,
            crash_message=crash_msg,
            supported_renderers=list(self.supported_renderers),
            supported_fps=list(self.supported_fps),
            supported_resolutions=list(self.supported_resolutions),
            status_message=status,
        )

    def start(self, instance_id: Optional[str] = None) -> Dict[str, Any]:
        """Launch the emulator executable cleanly if installed on this host."""
        exe_path = self.find_executable()
        if not exe_path:
            return {
                "ok": False,
                "status": "not_installed",
                "message": f"{self.name} executable not found on this machine.",
                "affected_pids": [],
            }
        self._intentional_stop = False
        try:
            args = [exe_path, *self.build_launch_args(instance_id)]
            proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return {
                "ok": True,
                "status": "started",
                "message": f"Started {self.name} (PID {proc.pid}).",
                "affected_pids": [proc.pid],
            }
        except OSError as exc:
            return {
                "ok": False,
                "status": "failed",
                "message": f"Failed to launch {self.name}: {exc}",
                "affected_pids": [],
            }

    def build_launch_args(self, instance_id: Optional[str] = None) -> List[str]:
        return []

    def stop(self, timeout_sec: float = 8.0) -> Dict[str, Any]:
        """Gracefully terminate ONLY verified processes belonging to this emulator."""
        if psutil is None:
            return {
                "ok": False,
                "status": "unavailable",
                "message": "psutil is required to stop running processes.",
                "affected_pids": [],
            }
        pids, _ = self.find_running_processes()
        if not pids:
            return {
                "ok": True,
                "status": "already_stopped",
                "message": f"{self.name} is not currently running.",
                "affected_pids": [],
            }

        self._intentional_stop = True
        procs = []
        errors: List[str] = []
        for pid in pids:
            try:
                p = psutil.Process(pid)
                # Double-check identity right before terminate().
                if self.matches_process(p.name(), p.exe()):
                    p.terminate()
                    procs.append(p)
            except Exception as exc:
                errors.append(f"PID {pid}: {exc}")

        _, alive = psutil.wait_procs(procs, timeout=timeout_sec)
        for p in alive:
            try:
                if self.matches_process(p.name(), p.exe()):
                    p.kill()
            except Exception as exc:
                errors.append(f"PID {p.pid} kill failed: {exc}")

        self._last_running_pids.clear()
        if errors:
            return {
                "ok": False,
                "status": "partial",
                "message": f"Stopped {len(procs)} PID(s) with errors: {'; '.join(errors)}",
                "affected_pids": [p.pid for p in procs],
            }
        return {
            "ok": True,
            "status": "stopped",
            "message": f"Stopped {self.name} ({len(procs)} process(es)).",
            "affected_pids": [p.pid for p in procs],
        }

    def restart(self, instance_id: Optional[str] = None) -> Dict[str, Any]:
        stop_res = self.stop()
        if not stop_res["ok"] and stop_res["status"] not in ("already_stopped",):
            return {
                "ok": False,
                "status": "failed",
                "message": f"Restart aborted because stop failed: {stop_res['message']}",
                "affected_pids": stop_res.get("affected_pids", []),
            }
        time.sleep(1.0)
        return self.start(instance_id=instance_id)

    @abstractmethod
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
        """Apply validated, backed-up configuration updates supported by this emulator."""
