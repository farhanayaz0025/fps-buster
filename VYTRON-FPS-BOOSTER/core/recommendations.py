"""Smart hardware bottleneck analyzer & capability-constrained emulator recommendation engine."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any, Dict, List


@dataclass(frozen=True)
class EmulatorCapability:
    id: str
    name: str
    supported_renderers: List[str]
    supported_fps: List[int]
    supported_resolutions: List[str]
    supported_dpi: List[int]
    max_cpu_cores: int
    max_ram_mb: int


EMULATOR_CAPABILITIES: Dict[str, EmulatorCapability] = {
    "bluestacks5": EmulatorCapability("bluestacks5", "BlueStacks 5", ["OpenGL", "DirectX", "Vulkan"], [60, 90, 120, 240], ["960x540", "1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
    "msi_app_player": EmulatorCapability("msi_app_player", "MSI App Player", ["OpenGL", "DirectX", "Vulkan"], [60, 90, 120, 240], ["960x540", "1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
    "ldplayer": EmulatorCapability("ldplayer", "LDPlayer", ["OpenGL", "DirectX"], [60, 90, 120], ["960x540", "1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
    "memu": EmulatorCapability("memu", "MEmu Play", ["OpenGL", "DirectX"], [60, 90, 120], ["960x540", "1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
    "nox": EmulatorCapability("nox", "NoxPlayer", ["OpenGL", "DirectX"], [60, 120], ["960x540", "1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
    "mumu": EmulatorCapability("mumu", "MuMu Player", ["Vulkan", "DirectX"], [60, 90, 120], ["960x540", "1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
    "gameloop": EmulatorCapability("gameloop", "GameLoop", ["OpenGL+", "DirectX+", "Smart Mode"], [60, 90, 120], ["1024x576", "1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
    "genymotion": EmulatorCapability("genymotion", "Genymotion", ["OpenGL", "ANGLE"], [60], ["1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
    "android_studio": EmulatorCapability("android_studio", "Android Studio Emulator", ["Hardware (ANGLE)", "Host GPU (OpenGL)", "SwiftShader"], [60], ["960x540", "1280x720", "1600x900", "1920x1080"], [160, 240, 320], 8, 8192),
}


def analyze_bottlenecks(cpu_cores: int, cpu_threads: int, ram_gb: float, gpu_name: str, dedicated_gpu: bool) -> Dict[str, Any]:
    """Identify realistic CPU, RAM, and GPU bottlenecks before recommending emulator settings."""
    gpu_lower = (gpu_name or "").lower()
    is_skylake_hd = "hd graphics 530" in gpu_lower or "hd 530" in gpu_lower
    is_intel_igpu = "intel" in gpu_lower and not dedicated_gpu

    findings: List[str] = []
    if not dedicated_gpu:
        primary = "Integrated GPU"
        if is_skylake_hd:
            findings.append("Intel HD Graphics 530 (Skylake GT2) has no dedicated VRAM and limited fillrate. 1080p or Vulkan will cause severe frame drops.")
        else:
            findings.append("Integrated graphics shares system memory bandwidth and has lower shader throughput than discrete GPUs.")
    elif cpu_threads <= 4:
        primary = "CPU Thread Count"
    elif ram_gb < 8:
        primary = "System Memory"
    else:
        primary = "Balanced / No Severe Bottleneck"

    if cpu_threads <= 4:
        findings.append(f"Only {cpu_threads} logical thread(s) available: allocating all cores starves Windows 11 DWM and audio scheduling.")
    if ram_gb >= 12:
        findings.append(f"{ram_gb:.1f} GB RAM is sufficient; assigning more than 4096 MB to Free Fire gives minimal FPS benefit.")
    elif ram_gb < 6:
        findings.append(f"Low installed RAM ({ram_gb:.1f} GB) risks page-file stuttering when browsers run alongside the emulator.")

    return {
        "primary_bottleneck": primary,
        "is_intel_igpu": is_intel_igpu,
        "is_skylake_hd530": is_skylake_hd,
        "findings": findings,
    }


def classify_hardware_tier(cpu_cores: int, ram_gb: float, dedicated_gpu: bool) -> str:
    if cpu_cores <= 2 or ram_gb < 6.0:
        return "Entry / Low-End"
    if cpu_cores <= 4 or ram_gb < 12.0 or not dedicated_gpu:
        return "Integrated / Mid-Range" if not dedicated_gpu else "Mid-Range"
    return "High-End"


def recommend_emulator_settings(
    emulator_id: str,
    cpu_cores: int,
    ram_gb: float,
    gpu_name: str = "Unknown GPU",
    dedicated_gpu: bool = False,
    mode: str = "balanced",
    cpu_threads: int | None = None,
) -> Dict[str, Any]:
    """Generate realistic, bottleneck-aware, capability-constrained recommendations."""
    cap = EMULATOR_CAPABILITIES.get(emulator_id, EMULATOR_CAPABILITIES["bluestacks5"])
    threads = cpu_threads or cpu_cores
    tier = classify_hardware_tier(cpu_cores, ram_gb, dedicated_gpu)
    bottlenecks = analyze_bottlenecks(cpu_cores, threads, ram_gb, gpu_name, dedicated_gpu)
    gpu_lower = (gpu_name or "").lower()

    # Reserve at least 1 core for Windows 11 scheduler on 4C/4T CPUs (e.g. i5-6500).
    safe_cores = max(1, min(cap.max_cpu_cores, cpu_cores - 1 if cpu_cores > 2 else 1))
    if mode == "low_end":
        allocated_cores = max(1, min(safe_cores, 2))
    elif mode == "max_performance" and cpu_cores >= 4:
        allocated_cores = min(safe_cores, 3 if cpu_cores == 4 and threads == 4 else 4)
    else:
        allocated_cores = max(1, min(safe_cores, 2 if threads <= 4 else 4))

    # Cap RAM at 4096 MB for integrated GPUs / Free Fire unless high-end discrete GPU.
    usable_ram_mb = int(max(1024, (ram_gb - (2.5 if ram_gb >= 8 else 1.5)) * 1024))
    target_cap = 2048 if mode == "low_end" else (4096 if ram_gb >= 12 else 3072)
    bounded_ram = min(usable_ram_mb, target_cap, cap.max_ram_mb)
    recommended_ram_mb = max((s for s in (1024, 2048, 3072, 4096, 6144, 8192) if s <= bounded_ram), default=1024)

    # Resolution choice strictly respecting HD 530 / iGPU fillrate limits.
    if mode == "low_end" and not dedicated_gpu and "960x540" in cap.supported_resolutions:
        resolution = "960x540"
        dpi = 160
    elif not dedicated_gpu or tier == "Entry / Low-End":
        resolution = "1280x720"
        dpi = 160 if mode == "low_end" else 240
    elif mode == "balanced" and tier == "High-End":
        resolution = "1920x1080"
        dpi = 240
    else:
        resolution = "1600x900" if "1600x900" in cap.supported_resolutions else cap.supported_resolutions[0]
        dpi = 240

    # Never recommend Vulkan on Intel Skylake HD 530 (unstable Windows driver).
    if cap.id == "gameloop":
        renderer = "DirectX+" if bottlenecks["is_intel_igpu"] else ("OpenGL+" if dedicated_gpu else "Smart Mode")
    elif bottlenecks["is_intel_igpu"] and "DirectX" in cap.supported_renderers:
        renderer = "DirectX"
    elif ("nvidia" in gpu_lower or "amd" in gpu_lower or "radeon" in gpu_lower) and "Vulkan" in cap.supported_renderers and mode == "max_performance":
        renderer = "Vulkan"
    elif "OpenGL" in cap.supported_renderers:
        renderer = "OpenGL"
    else:
        renderer = cap.supported_renderers[0]

    # Realistic FPS caps (never promise 90/120 FPS on Intel HD 530).
    if not dedicated_gpu:
        fps_limit = min(cap.supported_fps, key=lambda v: abs(v - 60))
        realistic_range = "40–60 FPS (Free Fire Smooth) · 30–48 FPS (Free Fire MAX)"
    elif mode == "low_end":
        fps_limit = min(cap.supported_fps, key=lambda v: abs(v - 60))
        realistic_range = "55–60 FPS stable cap"
    elif mode == "max_performance" and tier == "High-End":
        fps_limit = min(cap.supported_fps, key=lambda v: abs(v - 120))
        realistic_range = "90–120 FPS depending on emulator version"
    else:
        fps_limit = min(cap.supported_fps, key=lambda v: abs(v - 90))
        realistic_range = "60–90 FPS depending on scene load"

    notes = list(bottlenecks["findings"])
    notes.append(f"Reserved {max(1, cpu_cores - allocated_cores)} CPU core(s) for Windows scheduling and audio stability.")
    if bottlenecks["is_skylake_hd530"]:
        notes.append("Avoid Vulkan on HD Graphics 530; DirectX with 720p (or 540p in Low-End Mode) delivers steadier frame pacing.")

    return {
        "emulator_id": cap.id,
        "emulator_name": cap.name,
        "hardware_tier": tier,
        "primary_bottleneck": bottlenecks["primary_bottleneck"],
        "realistic_fps_expectation": realistic_range,
        "cpu_cores": allocated_cores,
        "ram_mb": recommended_ram_mb,
        "resolution": resolution,
        "dpi": dpi,
        "renderer": renderer,
        "fps_limit": fps_limit,
        "notes": notes,
        "capabilities": asdict(cap),
    }
