"""Redesigned 5-tab PySide6 desktop GUI inspired by mobile Game Booster suites."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional

from PySide6.QtCore import Qt, QTimer
from PySide6.QtWidgets import (
    QCheckBox,
    QComboBox,
    QFileDialog,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QHeaderView,
    QInputDialog,
    QLabel,
    QMainWindow,
    QMessageBox,
    QProgressBar,
    QPushButton,
    QStackedWidget,
    QTabWidget,
    QTableWidget,
    QTableWidgetItem,
    QTextEdit,
    QVBoxLayout,
    QWidget,
)

from analytics.fps_analyzer import parse_frametime_csv
from config.constants import APP_NAME, MODE_PROFILES, OptimizationMode
from core.game_library import GameLibraryStore
from core.performance_score import calculate_headroom_score
from core.recommendations import EMULATOR_CAPABILITIES, recommend_emulator_settings
from database.storage import VytronDatabase
from emulators.detector import detect_emulators, get_active_emulator, get_adapter
from monitoring.fps_probe import probe_live_fps
from monitoring.system_monitor import (
    collect_system_metrics,
    get_system_hardware_info,
    list_processes,
)
from optimization.benchmark import MeasurementSnapshot, capture_snapshot, compare_snapshots
from optimization.cleaner import delete_confirmed_files, scan_temp_files
from optimization.config_backup import backup_config_file, list_backups, restore_config_backup
from optimization.engine import OptimizationEngine
from ui.theme import DARK_QSS, LIGHT_QSS


def _make_card(title: str = "") -> QFrame:
    card = QFrame()
    card.setObjectName("Card")
    layout = QVBoxLayout(card)
    layout.setContentsMargins(18, 16, 18, 16)
    layout.setSpacing(8)
    if title:
        lbl = QLabel(title)
        lbl.setObjectName("Muted")
        layout.addWidget(lbl)
    return card


class VytronMainWindow(QMainWindow):
    """5-tab gaming optimization suite: Home, Games, Boost, Emulators, Settings."""

    def __init__(self) -> None:
        super().__init__()
        self.db = VytronDatabase()
        self.games = GameLibraryStore(self.db.db_path)
        self.settings = self.db.get_all_settings()
        self.engine = OptimizationEngine(self.db)
        self.hw_info = get_system_hardware_info()
        self.gaming_mode_active = False
        self.before_snapshot: Optional[MeasurementSnapshot] = None
        self.last_scan_files: List[Dict[str, object]] = []
        self._emulator_rows: List[Dict[str, object]] = []
        self.nav_buttons: List[QPushButton] = []

        self.setWindowTitle(APP_NAME)
        self.resize(1320, 820)
        self.setMinimumSize(1020, 680)

        root = QWidget()
        root.setObjectName("RootWindow")
        self.setCentralWidget(root)
        main_layout = QHBoxLayout(root)
        main_layout.setContentsMargins(0, 0, 0, 0)
        main_layout.setSpacing(0)

        # Clean 5-tab sidebar
        sidebar = QFrame()
        sidebar.setObjectName("Sidebar")
        sidebar.setFixedWidth(220)
        side_layout = QVBoxLayout(sidebar)
        side_layout.setContentsMargins(14, 22, 14, 20)
        side_layout.setSpacing(6)

        brand = QLabel("VYTRON BOOSTER")
        brand.setObjectName("BrandTitle")
        side_layout.addWidget(brand)
        sub = QLabel("Emulator Suite")
        sub.setObjectName("Muted")
        side_layout.addWidget(sub)
        side_layout.addSpacing(18)

        self.stack = QStackedWidget()
        for idx, label in enumerate(["Home", "Games", "Boost", "Emulators", "Settings"]):
            btn = QPushButton(label)
            btn.setObjectName("NavBtn")
            btn.setCursor(Qt.PointingHandCursor)
            btn.clicked.connect(lambda checked=False, i=idx: self._switch_page(i))
            side_layout.addWidget(btn)
            self.nav_buttons.append(btn)

        side_layout.addStretch(1)
        self.mode_selector = QComboBox()
        for mode in OptimizationMode:
            self.mode_selector.addItem(MODE_PROFILES[mode].label, mode.value)
        side_layout.addWidget(QLabel("Boost Mode"))
        side_layout.addWidget(self.mode_selector)
        main_layout.addWidget(sidebar)

        self.stack.addWidget(self._build_home_page())
        self.stack.addWidget(self._build_games_page())
        self.stack.addWidget(self._build_boost_page())
        self.stack.addWidget(self._build_emulators_page())
        self.stack.addWidget(self._build_settings_page())
        main_layout.addWidget(self.stack, 1)

        self._apply_theme(str(self.settings.get("theme", "dark")))
        self._switch_page(0)

        self.timer = QTimer(self)
        self.timer.timeout.connect(self.refresh_telemetry)
        self.timer.start(int(self.settings.get("refresh_rate_ms", 1500)))
        self.refresh_telemetry()

    def _apply_theme(self, theme: str) -> None:
        self.setStyleSheet(LIGHT_QSS if theme == "light" else DARK_QSS)

    def _switch_page(self, index: int) -> None:
        self.stack.setCurrentIndex(index)
        for i, btn in enumerate(self.nav_buttons):
            btn.setProperty("active", "true" if i == index else "false")
            btn.style().unpolish(btn)
            btn.style().polish(btn)
        if index == 1:
            self.refresh_games()
        elif index == 2:
            self.refresh_processes()
        elif index == 3:
            self.refresh_emulators()

    def _build_home_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(18)

        title = QLabel("Game Booster Home")
        title.setObjectName("SectionTitle")
        layout.addWidget(title)

        hero = _make_card()
        hero_row = QHBoxLayout()
        score_col = QVBoxLayout()
        score_col.addWidget(QLabel("System Headroom Score (CPU + RAM)"))
        self.lbl_score = QLabel("--")
        self.lbl_score.setStyleSheet("font-size: 46px; font-weight: 800; color: #39FF88;")
        score_col.addWidget(self.lbl_score)
        self.lbl_home_status = QLabel("Reading live host metrics...")
        self.lbl_home_status.setObjectName("Muted")
        score_col.addWidget(self.lbl_home_status)
        hero_row.addLayout(score_col, 1)

        self.home_boost_btn = QPushButton("BOOST")
        self.home_boost_btn.setObjectName("BoostOrb")
        self.home_boost_btn.setFixedSize(164, 164)
        self.home_boost_btn.setCursor(Qt.PointingHandCursor)
        self.home_boost_btn.clicked.connect(self.run_real_boost)
        hero_row.addWidget(self.home_boost_btn, alignment=Qt.AlignCenter)
        hero.layout().addLayout(hero_row)
        layout.addWidget(hero)

        grid = QGridLayout()
        grid.setSpacing(14)
        self.bar_cpu = QProgressBar()
        self.bar_ram = QProgressBar()
        self.lbl_cpu = QLabel("--")
        self.lbl_ram = QLabel("--")
        self.lbl_gpu = QLabel("NOT AVAILABLE")
        self.lbl_emu = QLabel("None")
        for lbl in (self.lbl_cpu, self.lbl_ram, self.lbl_gpu, self.lbl_emu):
            lbl.setObjectName("MetricValue")

        c_cpu = _make_card("CPU Usage")
        c_cpu.layout().addWidget(self.lbl_cpu)
        c_cpu.layout().addWidget(self.bar_cpu)
        c_ram = _make_card("RAM Usage")
        c_ram.layout().addWidget(self.lbl_ram)
        c_ram.layout().addWidget(self.bar_ram)
        c_gpu = _make_card("GPU Utilization")
        c_gpu.layout().addWidget(self.lbl_gpu)
        c_emu = _make_card("Active Emulator")
        c_emu.layout().addWidget(self.lbl_emu)

        grid.addWidget(c_cpu, 0, 0)
        grid.addWidget(c_ram, 0, 1)
        grid.addWidget(c_gpu, 1, 0)
        grid.addWidget(c_emu, 1, 1)
        layout.addLayout(grid)
        layout.addStretch(1)
        return page

    def _build_games_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(14)

        top = QHBoxLayout()
        title = QLabel("Game Library")
        title.setObjectName("SectionTitle")
        top.addWidget(title)
        top.addStretch(1)
        btn_scan = QPushButton("Auto-Detect Games")
        btn_scan.setObjectName("SecondaryBtn")
        btn_scan.clicked.connect(self.scan_games)
        btn_add = QPushButton("Add Game")
        btn_add.setObjectName("PrimaryBtn")
        btn_add.clicked.connect(self.add_game_dialog)
        btn_play = QPushButton("Play Selected")
        btn_play.setObjectName("PrimaryBtn")
        btn_play.clicked.connect(self.play_selected_game)
        btn_rm = QPushButton("Remove")
        btn_rm.setObjectName("DangerBtn")
        btn_rm.clicked.connect(self.remove_selected_game)
        for b in (btn_scan, btn_add, btn_play, btn_rm):
            top.addWidget(b)
        layout.addLayout(top)

        self.games_table = QTableWidget(0, 4)
        self.games_table.setHorizontalHeaderLabels(["Game", "Emulator", "Package / Shortcut", "Source"])
        self.games_table.horizontalHeader().setSectionResizeMode(2, QHeaderView.Stretch)
        self.games_table.setSelectionBehavior(QTableWidget.SelectRows)
        layout.addWidget(self.games_table, 1)
        return page

    def _build_boost_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(14)

        top = QHBoxLayout()
        title = QLabel("Boost & Resource Analysis")
        title.setObjectName("SectionTitle")
        top.addWidget(title)
        top.addStretch(1)
        btn_before = QPushButton("Capture Before")
        btn_before.setObjectName("SecondaryBtn")
        btn_before.clicked.connect(self.record_before)
        btn_boost = QPushButton("Run Real Boost")
        btn_boost.setObjectName("PrimaryBtn")
        btn_boost.clicked.connect(self.run_real_boost)
        btn_after = QPushButton("Capture After & Compare")
        btn_after.setObjectName("SecondaryBtn")
        btn_after.clicked.connect(self.record_after_and_compare)
        btn_undo = QPushButton("Undo / Restore")
        btn_undo.setObjectName("DangerBtn")
        btn_undo.clicked.connect(self.restore_settings)
        for b in (btn_before, btn_boost, btn_after, btn_undo):
            top.addWidget(b)
        layout.addLayout(top)

        self.proc_table = QTableWidget(0, 4)
        self.proc_table.setHorizontalHeaderLabels(["PID", "Process", "RAM (MB)", "Safety"])
        self.proc_table.horizontalHeader().setSectionResizeMode(1, QHeaderView.Stretch)
        layout.addWidget(self.proc_table, 1)

        self.opt_log = QTextEdit()
        self.opt_log.setReadOnly(True)
        self.opt_log.setMaximumHeight(210)
        self.opt_log.setPlaceholderText("Real optimization & before/after logs appear here.")
        layout.addWidget(self.opt_log)
        return page

    def _build_emulators_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(12)

        top = QHBoxLayout()
        title = QLabel("Emulator Center (9 Supported)")
        title.setObjectName("SectionTitle")
        top.addWidget(title)
        top.addStretch(1)
        btn_scan = QPushButton("Rescan All")
        btn_scan.setObjectName("SecondaryBtn")
        btn_scan.clicked.connect(self.refresh_emulators)
        top.addWidget(btn_scan)
        layout.addLayout(top)

        self.emu_table = QTableWidget(0, 6)
        self.emu_table.setHorizontalHeaderLabels(["Emulator", "Version", "Installed", "Running", "Instances", "Status"])
        self.emu_table.horizontalHeader().setSectionResizeMode(5, QHeaderView.Stretch)
        self.emu_table.setSelectionBehavior(QTableWidget.SelectRows)
        layout.addWidget(self.emu_table, 1)

        btns = QHBoxLayout()
        for label, obj, fn in (
            ("Start", "PrimaryBtn", lambda: self.control_selected_emulator("start")),
            ("Stop", "DangerBtn", lambda: self.control_selected_emulator("stop")),
            ("Restart", "SecondaryBtn", lambda: self.control_selected_emulator("restart")),
            ("Optimize Config", "PrimaryBtn", self.optimize_selected_emulator),
            ("Backup Config", "SecondaryBtn", self.backup_selected_emulator),
            ("Restore Backup", "DangerBtn", self.restore_selected_backup),
        ):
            b = QPushButton(label)
            b.setObjectName(obj)
            b.clicked.connect(fn)
            btns.addWidget(b)
        btns.addStretch(1)
        layout.addLayout(btns)
        return page

    def _build_settings_page(self) -> QWidget:
        page = QWidget()
        layout = QVBoxLayout(page)
        layout.setContentsMargins(28, 24, 28, 24)
        layout.setSpacing(12)

        title = QLabel("Settings, Analytics & Hardware")
        title.setObjectName("SectionTitle")
        layout.addWidget(title)

        tabs = QTabWidget()

        # Tab 1: Preferences
        pref_w = QWidget()
        pref_l = QVBoxLayout(pref_w)
        self.theme_box = QComboBox()
        self.theme_box.addItems(["dark", "light"])
        self.theme_box.setCurrentText(str(self.settings.get("theme", "dark")))
        self.theme_box.currentTextChanged.connect(self._on_theme_change)
        pref_l.addWidget(QLabel("Theme"))
        pref_l.addWidget(self.theme_box)
        self.chk_auto_emu = QCheckBox("Automatically detect running Android emulators")
        self.chk_auto_emu.setChecked(bool(self.settings.get("auto_detect_emulator", True)))
        self.chk_auto_emu.toggled.connect(lambda v: self.db.set_setting("auto_detect_emulator", v))
        pref_l.addWidget(self.chk_auto_emu)
        pref_l.addStretch(1)
        tabs.addTab(pref_w, "Preferences")

        # Tab 2: FPS Analytics
        fps_w = QWidget()
        fps_l = QVBoxLayout(fps_w)
        probe = probe_live_fps()
        info = QLabel(f"Live FPS: {probe['label']} — {probe['reason']}")
        info.setWordWrap(True)
        fps_l.addWidget(info)
        btn_csv = QPushButton("Import PresentMon / Frame-Time CSV")
        btn_csv.setObjectName("PrimaryBtn")
        btn_csv.clicked.connect(self.import_fps_csv)
        fps_l.addWidget(btn_csv, alignment=Qt.AlignLeft)
        self.fps_output = QTextEdit()
        self.fps_output.setReadOnly(True)
        fps_l.addWidget(self.fps_output, 1)
        tabs.addTab(fps_w, "FPS Monitor")

        # Tab 3: Hardware & Recommendations
        hw_w = QWidget()
        hw_l = QVBoxLayout(hw_w)
        self.rec_emu = QComboBox()
        for emu_id, cap in EMULATOR_CAPABILITIES.items():
            self.rec_emu.addItem(cap.name, emu_id)
        self.rec_emu.currentIndexChanged.connect(self.update_recommendations)
        hw_l.addWidget(QLabel("Target Emulator"))
        hw_l.addWidget(self.rec_emu)
        self.rec_output = QTextEdit()
        self.rec_output.setReadOnly(True)
        hw_l.addWidget(self.rec_output, 1)
        tabs.addTab(hw_w, "Hardware")

        # Tab 4: Storage Cleaner
        cl_w = QWidget()
        cl_l = QVBoxLayout(cl_w)
        row = QHBoxLayout()
        btn_scan = QPushButton("Scan Temporary Files")
        btn_scan.setObjectName("SecondaryBtn")
        btn_scan.clicked.connect(self.run_temp_scan)
        btn_clean = QPushButton("Clean Confirmed Files")
        btn_clean.setObjectName("DangerBtn")
        btn_clean.clicked.connect(self.run_confirmed_cleanup)
        row.addWidget(btn_scan)
        row.addWidget(btn_clean)
        row.addStretch(1)
        cl_l.addLayout(row)
        self.cleaner_summary = QLabel("Read-only scan finds safe temp files before asking confirmation.")
        cl_l.addWidget(self.cleaner_summary)
        self.cleaner_table = QTableWidget(0, 3)
        self.cleaner_table.setHorizontalHeaderLabels(["File", "Category", "Size (KB)"])
        self.cleaner_table.horizontalHeader().setSectionResizeMode(0, QHeaderView.Stretch)
        cl_l.addWidget(self.cleaner_table, 1)
        tabs.addTab(cl_w, "Cleaner")

        layout.addWidget(tabs, 1)
        self.update_recommendations()
        return page

    def _on_theme_change(self, theme: str) -> None:
        self.db.set_setting("theme", theme)
        self._apply_theme(theme)

    def refresh_telemetry(self) -> None:
        data = collect_system_metrics()
        if not data.get("available"):
            self.lbl_home_status.setText(str(data.get("reason")))
            self.lbl_score.setText("N/A")
            return
        cpu = float(data["cpu_pct"])
        ram = float(data["ram_pct"])
        score = calculate_headroom_score(cpu, ram)
        self.lbl_score.setText(str(score["score"]) if score["available"] else "N/A")
        self.lbl_cpu.setText(f"{cpu:.1f}%")
        self.lbl_ram.setText(f"{ram:.1f}%")
        self.bar_cpu.setValue(int(round(cpu)))
        self.bar_ram.setValue(int(round(ram)))
        gpu = data["gpu"]
        self.lbl_gpu.setText(f"{gpu['utilization_pct']:.1f}%" if gpu["utilization_pct"] is not None else "NOT AVAILABLE")
        active_emu = get_active_emulator() if self.settings.get("auto_detect_emulator", True) else None
        self.lbl_emu.setText(str(active_emu["name"]) if active_emu else "None")
        self.lbl_home_status.setText(f"{score['label']} · Available RAM: {data['ram_available_gb']} GB")

    def refresh_games(self) -> None:
        self._game_rows = self.games.list_games()
        self.games_table.setRowCount(len(self._game_rows))
        for i, g in enumerate(self._game_rows):
            self.games_table.setItem(i, 0, QTableWidgetItem(str(g["name"])))
            self.games_table.setItem(i, 1, QTableWidgetItem(str(g["emulator_id"])))
            self.games_table.setItem(i, 2, QTableWidgetItem(str(g.get("package_name") or g.get("launch_target") or "")))
            self.games_table.setItem(i, 3, QTableWidgetItem(str(g.get("detected_source") or "Manual")))

    def scan_games(self) -> None:
        found = self.games.detect_installed_games()
        self.refresh_games()
        QMessageBox.information(self, "Game Scan", f"Detected {len(found)} game shortcut(s) on Desktop.")

    def add_game_dialog(self) -> None:
        name, ok = QInputDialog.getText(self, "Add Game", "Game name (e.g. Free Fire MAX):")
        if not ok or not name.strip():
            return
        emu_names = list(EMULATOR_CAPABILITIES.keys())
        emu_id, ok2 = QInputDialog.getItem(self, "Target Emulator", "Choose emulator:", emu_names, 0, False)
        if not ok2:
            return
        self.games.add_game(name=name.strip(), emulator_id=emu_id, is_manual=True)
        self.refresh_games()

    def play_selected_game(self) -> None:
        row = self.games_table.currentRow()
        if row < 0 or not hasattr(self, "_game_rows"):
            QMessageBox.information(self, "Play Game", "Select a game first.")
            return
        res = self.games.launch_game(str(self._game_rows[row]["id"]))
        if res["ok"]:
            QMessageBox.information(self, "Launch Game", res["message"])
        else:
            QMessageBox.warning(self, "Launch Failed", res["message"])

    def remove_selected_game(self) -> None:
        row = self.games_table.currentRow()
        if row < 0 or not hasattr(self, "_game_rows"):
            return
        self.games.remove_game(str(self._game_rows[row]["id"]))
        self.refresh_games()

    def refresh_processes(self) -> None:
        rows = list_processes(60)
        self.proc_table.setRowCount(len(rows))
        for i, row in enumerate(rows):
            self.proc_table.setItem(i, 0, QTableWidgetItem(str(row["pid"])))
            self.proc_table.setItem(i, 1, QTableWidgetItem(str(row["name"])))
            self.proc_table.setItem(i, 2, QTableWidgetItem(f"{row['memory_mb']:.1f}"))
            safety = "Protected" if row["protected"] else ("Optional" if row["optional_candidate"] else "Standard")
            self.proc_table.setItem(i, 3, QTableWidgetItem(safety))

    def refresh_emulators(self) -> None:
        self._emulator_rows = detect_emulators()
        self.emu_table.setRowCount(len(self._emulator_rows))
        for i, emu in enumerate(self._emulator_rows):
            self.emu_table.setItem(i, 0, QTableWidgetItem(str(emu["name"])))
            self.emu_table.setItem(i, 1, QTableWidgetItem(str(emu["version"])))
            self.emu_table.setItem(i, 2, QTableWidgetItem("Yes" if emu["installed"] else "No"))
            self.emu_table.setItem(i, 3, QTableWidgetItem("Yes" if emu["running"] else "No"))
            self.emu_table.setItem(i, 4, QTableWidgetItem(str(len(emu["instances"]))))
            self.emu_table.setItem(i, 5, QTableWidgetItem(str(emu["status_message"])))

    def _selected_emulator_row(self) -> Optional[Dict[str, object]]:
        idx = self.emu_table.currentRow()
        if idx < 0 or idx >= len(self._emulator_rows):
            QMessageBox.information(self, "Emulators", "Select an emulator row first.")
            return None
        return self._emulator_rows[idx]

    def control_selected_emulator(self, action: str) -> None:
        row = self._selected_emulator_row()
        if not row:
            return
        adapter = get_adapter(str(row["id"]))
        if not adapter:
            return
        res = getattr(adapter, action)()
        (QMessageBox.information if res["ok"] else QMessageBox.warning)(self, f"{adapter.name} ({action})", res["message"])
        self.refresh_emulators()

    def optimize_selected_emulator(self) -> None:
        row = self._selected_emulator_row()
        if not row:
            return
        adapter = get_adapter(str(row["id"]))
        if not adapter or not row["config_paths"]:
            QMessageBox.warning(self, "Optimize Config", "No emulator config file detected on disk.")
            return
        mode_val = str(self.mode_selector.currentData() or "balanced")
        rec = recommend_emulator_settings(
            emulator_id=adapter.id,
            cpu_cores=int(self.hw_info.get("cpu_cores", 4)),
            cpu_threads=int(self.hw_info.get("cpu_threads", 4)),
            ram_gb=float(self.hw_info.get("ram_total_gb", 8.0)),
            gpu_name=str(self.hw_info.get("gpu_name", "Unknown")),
            dedicated_gpu=bool(self.hw_info.get("dedicated_gpu", False)),
            mode=mode_val,
        )
        res = adapter.apply_config_overrides(
            config_path=str(row["config_paths"][0]),
            cpu_cores=int(rec["cpu_cores"]),
            ram_mb=int(rec["ram_mb"]),
            resolution=str(rec["resolution"]),
            dpi=int(rec["dpi"]),
            fps_limit=int(rec["fps_limit"]),
            renderer=str(rec["renderer"]),
        )
        (QMessageBox.information if res["ok"] else QMessageBox.warning)(self, "Optimize Emulator", res["message"])

    def backup_selected_emulator(self) -> None:
        row = self._selected_emulator_row()
        if not row or not row["config_paths"]:
            QMessageBox.warning(self, "Backup Config", "No config file found for selected emulator.")
            return
        res = backup_config_file(Path(str(row["config_paths"][0])), str(row["id"]))
        (QMessageBox.information if res["ok"] else QMessageBox.warning)(self, "Backup Config", res["message"])

    def restore_selected_backup(self) -> None:
        row = self._selected_emulator_row()
        if not row or not row["config_paths"]:
            QMessageBox.warning(self, "Restore Backup", "No config target available for selected emulator.")
            return
        backups = list_backups(str(row["id"]))
        if not backups:
            QMessageBox.information(self, "Restore Backup", "No backups recorded yet for this emulator.")
            return
        res = restore_config_backup(backups[0]["path"], str(row["config_paths"][0]))
        (QMessageBox.information if res["ok"] else QMessageBox.warning)(self, "Restore Backup", res["message"])

    def record_before(self) -> None:
        self.before_snapshot = capture_snapshot("Before Boost")
        self.opt_log.append("BEFORE SNAPSHOT:\n" + json.dumps(self.before_snapshot.to_dict(), indent=2) + "\n")

    def record_after_and_compare(self) -> None:
        if not self.before_snapshot:
            QMessageBox.information(self, "Compare", "Capture a Before Snapshot first.")
            return
        report = compare_snapshots(self.before_snapshot, capture_snapshot("After Boost"))
        self.opt_log.append("COMPARISON:\n" + json.dumps(report, indent=2) + "\n")

    def run_real_boost(self) -> None:
        if self.gaming_mode_active:
            self.restore_settings()
            return
        mode = OptimizationMode(str(self.mode_selector.currentData() or "balanced"))
        active = get_active_emulator()
        emu_pids = list(active["running_pids"]) if active else []
        report = self.engine.activate_gaming_mode(mode=mode, emulator_pids=emu_pids)
        if report["ok"]:
            self.gaming_mode_active = True
            self.home_boost_btn.setText("RESTORE")
        else:
            QMessageBox.warning(self, "Boost Not Applied", "\n".join(report["errors"]) or "No eligible running process found.")
        self.opt_log.append(f"BOOST ({report['status']}):\n" + json.dumps(report, indent=2) + "\n")

    def restore_settings(self) -> None:
        report = self.engine.restore_previous_settings()
        self.gaming_mode_active = False
        self.home_boost_btn.setText("BOOST")
        self.opt_log.append(f"RESTORE ({report['status']}):\n" + json.dumps(report, indent=2) + "\n")

    def run_temp_scan(self) -> None:
        res = scan_temp_files()
        self.last_scan_files = list(res["files"])
        self.cleaner_summary.setText(f"Found {res['file_count']} safe temp file(s) totaling {res['total_mb']} MB.")
        self.cleaner_table.setRowCount(len(self.last_scan_files))
        for i, f in enumerate(self.last_scan_files):
            self.cleaner_table.setItem(i, 0, QTableWidgetItem(str(f["name"])))
            self.cleaner_table.setItem(i, 1, QTableWidgetItem(str(f["category"])))
            self.cleaner_table.setItem(i, 2, QTableWidgetItem(f"{int(f['size_bytes']) / 1024:.1f}"))

    def run_confirmed_cleanup(self) -> None:
        if not self.last_scan_files:
            QMessageBox.information(self, "Cleaner", "Scan temporary files first.")
            return
        reply = QMessageBox.question(self, "Confirm Cleanup", f"Delete {len(self.last_scan_files)} temporary file(s)?", QMessageBox.Yes | QMessageBox.No)
        if reply == QMessageBox.Yes:
            res = delete_confirmed_files([str(f["path"]) for f in self.last_scan_files], confirmed=True)
            QMessageBox.information(self, "Cleanup Complete", f"Deleted {res['deleted_count']} file(s), freed {res['freed_mb']} MB.")
            self.run_temp_scan()

    def import_fps_csv(self) -> None:
        path, _ = QFileDialog.getOpenFileName(self, "Import Frame-Time CSV", "", "CSV Files (*.csv);;All Files (*)")
        if not path:
            return
        report = parse_frametime_csv(Path(path).read_text(encoding="utf-8", errors="ignore"), source=Path(path).name)
        self.fps_output.setText(json.dumps(report, indent=2))

    def update_recommendations(self) -> None:
        emu_id = str(self.rec_emu.currentData() or "bluestacks5")
        mode_val = str(self.mode_selector.currentData() or "balanced")
        rec = recommend_emulator_settings(
            emulator_id=emu_id,
            cpu_cores=int(self.hw_info.get("cpu_cores", 4)),
            cpu_threads=int(self.hw_info.get("cpu_threads", 4)),
            ram_gb=float(self.hw_info.get("ram_total_gb", 8.0)),
            gpu_name=str(self.hw_info.get("gpu_name", "Unknown")),
            dedicated_gpu=bool(self.hw_info.get("dedicated_gpu", False)),
            mode=mode_val,
        )
        self.rec_output.setText(json.dumps(rec, indent=2))
