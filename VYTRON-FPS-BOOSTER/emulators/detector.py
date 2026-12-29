"""Universal emulator detection manager orchestrating all 9 Windows adapters."""

from __future__ import annotations

from typing import Dict, List, Optional

from emulators.adapters.android_studio import AndroidStudioEmulatorAdapter
from emulators.adapters.bluestacks5 import BlueStacks5Adapter
from emulators.adapters.gameloop import GameLoopAdapter
from emulators.adapters.genymotion import GenymotionAdapter
from emulators.adapters.ldplayer import LDPlayerAdapter
from emulators.adapters.memu import MEmuAdapter
from emulators.adapters.msi_app_player import MsiAppPlayerAdapter
from emulators.adapters.mumu import MuMuPlayerAdapter
from emulators.adapters.nox import NoxPlayerAdapter
from emulators.base import EmulatorAdapter


ALL_ADAPTERS: List[EmulatorAdapter] = [
    BlueStacks5Adapter(),
    MsiAppPlayerAdapter(),
    LDPlayerAdapter(),
    MEmuAdapter(),
    NoxPlayerAdapter(),
    MuMuPlayerAdapter(),
    GameLoopAdapter(),
    GenymotionAdapter(),
    AndroidStudioEmulatorAdapter(),
]

ADAPTER_MAP: Dict[str, EmulatorAdapter] = {adapter.id: adapter for adapter in ALL_ADAPTERS}


def get_adapter(emulator_id: str) -> Optional[EmulatorAdapter]:
    return ADAPTER_MAP.get(emulator_id)


def detect_emulators() -> List[Dict[str, object]]:
    """Run all 9 emulator adapters and return detailed detection records."""
    return [adapter.detect().to_dict() for adapter in ALL_ADAPTERS]


def get_active_emulator() -> Optional[Dict[str, object]]:
    """Return the first currently running emulator, if any."""
    for adapter in ALL_ADAPTERS:
        res = adapter.detect()
        if res.running:
            return res.to_dict()
    return None
