"""Entry point for VYTRON FPS BOOSTER Windows desktop application."""

from __future__ import annotations

import sys
from pathlib import Path

# Ensure package root is on sys.path for both source execution and PyInstaller bundles.
ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from PySide6.QtWidgets import QApplication

from config.constants import APP_NAME
from ui.main_window import VytronMainWindow


def main() -> int:
    app = QApplication(sys.argv)
    app.setApplicationName(APP_NAME)
    window = VytronMainWindow()
    window.show()
    return app.exec()


if __name__ == "__main__":
    raise SystemExit(main())
