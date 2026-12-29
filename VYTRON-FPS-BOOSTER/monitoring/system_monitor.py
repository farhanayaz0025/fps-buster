"""Real-time hardware and GPU monitoring with honest unsupported-sensor reporting."""

from __future__ import annotations

import os
import platform
import shutil
import subprocess
from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional

try:
    import psutil  # type: ignore
except ImportError:
    psutil = None  # type: ignore

from core.safety import is_critical_process, is_optional_background_app


@dataclass
class GpuTelemetry:
    available: bool
    name: str
    utilization_pct: Optional[float]
    dedicated_mem_used_mb: Optional[float]
    dedicated_mem_total_mb: Optional[float]
    shared_mem_used_mb: Optional[float]
    driver_version: str
    reason: str


def get_gpu_telemetry() -> GpuTelemetry:
    """Query Windows GPU Performance Counters / WMI when running on Windows."""
    if os.name != "nt":
        return GpuTelemetry(
            available=False,
            name="Unavailable",
            utilization_pct=None,
            dedicated_mem_used_mb=None,
            dedicated_mem_total_mb=None,
            shared_mem_used_mb=None,
            driver_version="Unavailable",
            reason="Windows GPU Performance Counters require Windows 10/11.",
        )

    # Try NVIDIA SMI first if available for accurate utilization + VRAM.
    nvidia_smi = shutil.which("nvidia-smi")
    if nvidia_smi:
        try:
            proc = subprocess.run(
                [
                    nvidia_smi,
                    "--query-gpu=name,utilization.gpu,memory.used,memory.total,driver_version",
                    "--format=csv,noheader,nounits",
                ],
                capture_output=True,
                text=True,
                timeout=3,
                check=False,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                parts = [p.strip() for p in proc.stdout.strip().splitlines()[0].split(",")]
                if len(parts) >= 5:
                    return GpuTelemetry(
                        available=True,
                        name=parts[0],
                        utilization_pct=float(parts[1]),
                        dedicated_mem_used_mb=float(parts[2]),
                        dedicated_mem_total_mb=float(parts[3]),
                        shared_mem_used_mb=None,
                        driver_version=parts[4],
                        reason="Live NVIDIA telemetry via nvidia-smi",
                    )
        except Exception:
            pass

    # Fallback: WMI video controller details + Windows typeperf GPU engine counters.
    gpu_name = "Unavailable"
    driver_version = "Unavailable"
    vram_total_mb: Optional[float] = None
    try:
        import wmi  # type: ignore

        c = wmi.WMI()
        controllers = c.Win32_VideoController()
        if controllers:
            ctrl = controllers[0]
            gpu_name = getattr(ctrl, "Name", None) or "Unknown GPU"
            driver_version = getattr(ctrl, "DriverVersion", None) or "Unavailable"
            adapter_ram = getattr(ctrl, "AdapterRAM", None)
            if adapter_ram:
                vram_total_mb = round(float(adapter_ram) / (1024 * 1024), 1)
    except Exception:
        pass

    util_pct: Optional[float] = None
    try:
        ps_cmd = (
            "(Get-Counter '\\GPU Engine(*engtype_3D)\\Utilization Percentage' -ErrorAction SilentlyContinue)"
            ".CounterSamples | Measure-Object -Property CookedValue -Sum | Select-Object -ExpandProperty Sum"
        )
        proc = subprocess.run(
            ["powershell", "-NoProfile", "-Command", ps_cmd],
            capture_output=True,
            text=True,
            timeout=4,
            check=False,
        )
        if proc.returncode == 0 and proc.stdout.strip():
            util_pct = round(min(100.0, float(proc.stdout.strip())), 1)
    except Exception:
        util_pct = None

    return GpuTelemetry(
        available=util_pct is not None or gpu_name != "Unavailable",
        name=gpu_name,
        utilization_pct=util_pct,
        dedicated_mem_used_mb=None,
        dedicated_mem_total_mb=vram_total_mb,
        shared_mem_used_mb=None,
        driver_version=driver_version,
        reason=(
            "Live Windows GPU engine counter"
            if util_pct is not None
            else "GPU hardware identified; real-time utilization counter unavailable for this driver."
        ),
    )


def get_cpu_temperature() -> Dict[str, Any]:
    """Read CPU temperature if supported by the OS and hardware sensors."""
    if psutil is not None and hasattr(psutil, "sensors_temperatures"):
        try:
            temps = psutil.sensors_temperatures() or {}
            for key in ("coretemp", "k10temp", "zenpower", "cpu_thermal", "acpitz"):
                entries = temps.get(key)
                if entries:
                    return {
                        "available": True,
                        "celsius": round(float(entries[0].current), 1),
                        "source": key,
                        "reason": "Hardware sensor readout",
                    }
        except Exception:
            pass
    return {
        "available": False,
        "celsius": None,
        "source": None,
        "reason": "No supported CPU temperature sensor exposed without a vendor/kernel driver.",
    }


def collect_system_metrics() -> Dict[str, Any]:
    """Collect a real-time snapshot of CPU, RAM, disk, GPU, and temperature."""
    if psutil is None:
        return {
            "available": False,
            "reason": "psutil is not installed. Run: pip install -r requirements.txt",
        }

    cpu_pct = round(psutil.cpu_percent(interval=None), 1)
    mem = psutil.virtual_memory()
    disk_root = "C:\\" if os.name == "nt" else "/"
    disk = shutil.disk_usage(disk_root)
    disk_used_pct = round((disk.used / disk.total) * 100.0, 1) if disk.total > 0 else 0.0
    gpu = get_gpu_telemetry()
    temp = get_cpu_temperature()

    status = "Optimal"
    if cpu_pct >= 88 or mem.percent >= 88:
        status = "High Load"
    elif cpu_pct >= 68 or mem.percent >= 72:
        status = "Moderate Load"

    return {
        "available": True,
        "cpu_pct": cpu_pct,
        "ram_pct": round(mem.percent, 1),
        "ram_used_gb": round(mem.used / (1024**3), 2),
        "ram_available_gb": round(mem.available / (1024**3), 2),
        "ram_total_gb": round(mem.total / (1024**3), 2),
        "disk_used_pct": disk_used_pct,
        "disk_free_gb": round(disk.free / (1024**3), 1),
        "disk_total_gb": round(disk.total / (1024**3), 1),
        "gpu": asdict(gpu),
        "cpu_temp": temp,
        "performance_status": status,
    }


def list_processes(limit: int = 80) -> List[Dict[str, Any]]:
    """Return real active processes sorted by memory usage with safety classification."""
    if psutil is None:
        return []
    rows: List[Dict[str, Any]] = []
    for proc in psutil.process_iter(["pid", "name", "memory_info", "cpu_percent", "status"]):
        try:
            info = proc.info
            name = info.get("name") or "unknown"
            pid = int(info.get("pid") or 0)
            mem_info = info.get("memory_info")
            mem_mb = round((mem_info.rss / (1024 * 1024)), 1) if mem_info else 0.0
            rows.append(
                {
                    "pid": pid,
                    "name": name,
                    "memory_mb": mem_mb,
                    "cpu_pct": round(float(info.get("cpu_percent") or 0.0), 1),
                    "status": info.get("status") or "running",
                    "protected": is_critical_process(name, pid),
                    "optional_candidate": is_optional_background_app(name),
                }
            )
        except (psutil.NoSuchProcess, psutil.AccessDenied, psutil.ZombieProcess):
            continue
    rows.sort(key=lambda item: item["memory_mb"], reverse=True)
    return rows[:limit]


def get_system_hardware_info() -> Dict[str, Any]:
    """Gather detailed hardware specifications for system profiling."""
    mem_total_gb = round(psutil.virtual_memory().total / (1024**3), 2) if psutil else 0.0
    cpu_cores_physical = psutil.cpu_count(logical=False) if psutil else None
    cpu_cores_logical = psutil.cpu_count(logical=True) if psutil else os.cpu_count()
    disk_root = "C:\\" if os.name == "nt" else "/"
    disk = shutil.disk_usage(disk_root)
    gpu = get_gpu_telemetry()

    cpu_model = platform.processor() or "Unknown CPU"
    if os.name == "nt":
        try:
            import wmi  # type: ignore

            c = wmi.WMI()
            cpus = c.Win32_Processor()
            if cpus and getattr(cpus[0], "Name", None):
                cpu_model = cpus[0].Name.strip()
        except Exception:
            pass

    return {
        "os": f"{platform.system()} {platform.release()}",
        "os_version": platform.version(),
        "architecture": platform.machine(),
        "hostname": platform.node(),
        "cpu_model": cpu_model,
        "cpu_cores": cpu_cores_physical or cpu_cores_logical or 1,
        "cpu_threads": cpu_cores_logical or 1,
        "ram_total_gb": mem_total_gb,
        "gpu_name": gpu.name,
        "gpu_vram_mb": gpu.dedicated_mem_total_mb,
        "gpu_driver": gpu.driver_version,
        "dedicated_gpu": bool(gpu.dedicated_mem_total_mb and gpu.dedicated_mem_total_mb >= 1024),
        "storage_free_gb": round(disk.free / (1024**3), 1),
        "storage_total_gb": round(disk.total / (1024**3), 1),
    }
