# VYTRON FPS BOOSTER

Safe, transparent Windows 10/11 (64-bit) performance monitoring and reversible optimization software designed for Free Fire / Free Fire MAX players using Android emulators (BlueStacks 5, MSI App Player, LDPlayer, MEmu Play, NoxPlayer, MuMu Player, GameLoop, Genymotion, and Android Studio Emulator).

## Core Principles

- **Zero placebo features**: No fake RAM cleaners, bogus registry hacks, or fabricated FPS counters.
- **Strict safety guardrails**: Never disables Windows Defender, Windows Firewall, or essential Windows services. Never modifies Free Fire game files or anti-cheat components. Never terminates critical OS processes.
- **Fully reversible**: Every process priority adjustment and emulator config override is backed up automatically and restored on request.
- **Honest telemetry**: Unsupported sensors (such as GPU counters or CPU temperature without compatible hardware probes, or FPS without an active PresentMon/RTSS source) explicitly report `NOT AVAILABLE` instead of invented numbers.

## Project Structure

```text
VYTRON-FPS-BOOSTER/
├── main.py                  # PySide6 application entry point
├── requirements.txt         # Runtime and packaging dependencies
├── config/                  # Constants, optimization modes, emulator specs
├── assets/                  # App icons and vector assets
├── core/                    # Safety guardrails, logging, bottleneck engine, game library, headroom score
├── monitoring/              # CPU, RAM, disk, GPU counters, PresentMon/RTSS FPS probe
├── optimization/            # Reversible priority engine, temp cleaner, config backup, before/after benchmark
├── emulators/               # Base ABC + 9 modular emulator adapters (BlueStacks 5 .. Android Studio)
├── analytics/               # Honest FPS CSV/JSON frame-time analyzer & stutter detector
├── database/                # SQLite settings, games library, optimization snapshots, action logs
├── ui/                      # PySide6 5-tab Game Booster GUI (Home, Games, Boost, Emulators, Settings)
├── logs/                    # Rotating action & audit logs
├── tests/                   # Unit tests (runnable with Python unittest)
└── build/                   # PyInstaller spec & Windows build scripts
```

## Quick Start (Windows 10 / 11)

1. Install Python 3.12+ (64-bit) and check "Add python.exe to PATH".
2. Open PowerShell inside `VYTRON-FPS-BOOSTER`:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```
3. Run the automated test suite:
   ```powershell
   python -m unittest discover -s tests -v
   ```
4. Launch VYTRON FPS BOOSTER:
   ```powershell
   python main.py
   ```
   Run as Administrator **only** if you want to adjust elevated process priorities or clear system-level temporary files. Standard monitoring and emulator detection work without elevation.

## Building a Standalone Windows EXE

On a Windows 10/11 machine:
```bat
build\build_windows.bat
```
Or manually with PyInstaller:
```powershell
pyinstaller --clean --noconfirm build\vytron.spec
```
The compiled executable will be generated at `dist\VYTRON-FPS-BOOSTER.exe`.

> **Environment Note**: Native Windows `.exe` binaries must be compiled on Windows using PyInstaller because PyInstaller does not cross-compile Windows PE executables from Linux. This package contains the complete source code, PyInstaller specification, and Windows build scripts ready for one-click packaging on Windows.
