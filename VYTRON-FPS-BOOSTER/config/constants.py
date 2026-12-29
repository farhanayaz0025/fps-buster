"""Application constants, optimization profiles, and safety lists."""

from dataclasses import dataclass
from enum import Enum
from typing import Dict, List, Tuple


APP_NAME = "VYTRON FPS BOOSTER"
APP_VERSION = "1.0.0"
APP_SUBTITLE = "Emulator Performance Suite"


class OptimizationMode(str, Enum):
    LOW_END = "low_end"
    BALANCED = "balanced"
    MAX_PERFORMANCE = "max_performance"


@dataclass(frozen=True)
class ModeProfile:
    id: OptimizationMode
    label: str
    description: str
    emulator_priority: str
    background_threshold_mb: int
    refresh_ms: int
    target_resolution: str
    target_dpi: int
    preferred_fps_cap: int


MODE_PROFILES: Dict[OptimizationMode, ModeProfile] = {
    OptimizationMode.LOW_END: ModeProfile(
        id=OptimizationMode.LOW_END,
        label="Low-End Mode",
        description="Prioritize frame stability and minimize memory footprint on older hardware.",
        emulator_priority="above_normal",
        background_threshold_mb=180,
        refresh_ms=2000,
        target_resolution="1280x720",
        target_dpi=160,
        preferred_fps_cap=60,
    ),
    OptimizationMode.BALANCED: ModeProfile(
        id=OptimizationMode.BALANCED,
        label="Balanced Mode",
        description="Maintain crisp visuals while keeping background overhead low.",
        emulator_priority="above_normal",
        background_threshold_mb=320,
        refresh_ms=1500,
        target_resolution="1600x900",
        target_dpi=240,
        preferred_fps_cap=90,
    ),
    OptimizationMode.MAX_PERFORMANCE: ModeProfile(
        id=OptimizationMode.MAX_PERFORMANCE,
        label="Max Performance",
        description="Prioritize emulator scheduling within safe Windows stability limits.",
        emulator_priority="high",
        background_threshold_mb=240,
        refresh_ms=1000,
        target_resolution="1280x720",
        target_dpi=240,
        preferred_fps_cap=120,
    ),
}


# Critical Windows and system processes that must NEVER be terminated or lowered.
CRITICAL_PROCESS_NAMES: Tuple[str, ...] = (
    "system",
    "system idle process",
    "registry",
    "smss.exe",
    "csrss.exe",
    "wininit.exe",
    "winlogon.exe",
    "services.exe",
    "lsass.exe",
    "lsm.exe",
    "svchost.exe",
    "dwm.exe",
    "explorer.exe",
    "fontdrvhost.exe",
    "sihost.exe",
    "taskhostw.exe",
    "ctfmon.exe",
    "conhost.exe",
    "audiodg.exe",
    "spoolsv.exe",
    "msmpeng.exe",
    "nissrv.exe",
    "securityhealthservice.exe",
    "securityhealthsystray.exe",
    "smartscreen.exe",
    "windefend",
    "wuauserv",
    "searchindexer.exe",
    "runtimebroker.exe",
    "shellexperiencehost.exe",
    "startmenuexperiencehost.exe",
    "memory compression",
    "vboxheadless.exe",
    "init",
    "systemd",
    "kthreadd",
    "sshd",
)

# Processes recognized as non-essential candidates for optional user-approved closure.
OPTIONAL_BACKGROUND_APPS: Tuple[str, ...] = (
    "chrome.exe",
    "msedge.exe",
    "firefox.exe",
    "opera.exe",
    "brave.exe",
    "discord.exe",
    "spotify.exe",
    "steam.exe",
    "steamwebhelper.exe",
    "epicgameslauncher.exe",
    "onedrive.exe",
    "dropbox.exe",
    "teams.exe",
    "slack.exe",
    "zoom.exe",
    "cortana.exe",
    "YourPhone.exe",
    "skype.exe",
    "obs64.exe",
)

# Safe temporary directory path suffixes allowed for scanning/cleanup.
SAFE_TEMP_EXTENSIONS: Tuple[str, ...] = (
    ".tmp",
    ".temp",
    ".log",
    ".bak",
    ".old",
    ".dmp",
    ".cache",
)

# Protected path fragments that the cleaner must NEVER delete from.
PROTECTED_PATH_FRAGMENTS: Tuple[str, ...] = (
    "windows\\system32",
    "windows\\syswow64",
    "windows\\winsxs",
    "program files",
    "documents",
    "desktop",
    "downloads",
    "pictures",
    "videos",
    "music",
    "free fire",
    "com.dts.freefire",
    "appdata\\roaming\\microsoft",
    "users\\default",
    "boot",
)
