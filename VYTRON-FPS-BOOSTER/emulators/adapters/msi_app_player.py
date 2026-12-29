"""MSI App Player adapter (disambiguated from BlueStacks 5 via BlueStacks_msi* paths)."""

from __future__ import annotations

from emulators.adapters.bluestacks5 import BlueStacks5Adapter


class MsiAppPlayerAdapter(BlueStacks5Adapter):
    id = "msi_app_player"
    name = "MSI App Player"
    process_names = ("HD-Player.exe", "Bluestacks.exe", "HD-Frontend.exe")
    exe_path_keywords = ("bluestacks_msi", "msi app player")
    install_candidates = (
        r"C:\Program Files\BlueStacks_msi5\HD-Player.exe",
        r"C:\Program Files\BlueStacks_msi2\HD-Player.exe",
    )
    config_candidates = (
        r"C:\ProgramData\BlueStacks_msi5\bluestacks.conf",
        r"C:\ProgramData\BlueStacks_msi2\bluestacks.conf",
    )
    registry_keys = (
        r"SOFTWARE\BlueStacks_msi5",
        r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\BlueStacks_msi5",
    )
