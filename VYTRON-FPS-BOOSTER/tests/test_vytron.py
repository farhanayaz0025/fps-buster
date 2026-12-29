"""Comprehensive unit tests covering all 9 emulator adapters, safety, backup/undo, bottlenecks, and honest reporting."""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from analytics.fps_analyzer import analyze_frametimes, parse_frametime_csv
from core.game_library import GameLibraryStore
from core.performance_score import calculate_headroom_score
from core.recommendations import analyze_bottlenecks, classify_hardware_tier, recommend_emulator_settings
from core.safety import is_critical_process, is_optional_background_app, is_safe_cleanup_path
from database.storage import VytronDatabase
from emulators.adapters.bluestacks5 import BlueStacks5Adapter
from emulators.adapters.ldplayer import LDPlayerAdapter
from emulators.adapters.msi_app_player import MsiAppPlayerAdapter
from emulators.detector import ALL_ADAPTERS, detect_emulators
from monitoring.fps_probe import probe_live_fps
from optimization.benchmark import MeasurementSnapshot, compare_snapshots
from optimization.cleaner import delete_confirmed_files
from optimization.config_backup import backup_config_file, restore_config_backup
from optimization.engine import OptimizationEngine


class TestVytronSafety(unittest.TestCase):
    def test_critical_processes_protected(self) -> None:
        self.assertTrue(is_critical_process("lsass.exe", 500))
        self.assertTrue(is_critical_process("csrss.exe", 420))
        self.assertTrue(is_critical_process("MsMpEng.exe", 1200))
        self.assertTrue(is_critical_process("custom.exe", 4))
        self.assertFalse(is_critical_process("chrome.exe", 4512))

    def test_optional_apps_classified(self) -> None:
        self.assertTrue(is_optional_background_app("Discord.exe"))
        self.assertFalse(is_optional_background_app("svchost.exe"))

    def test_cleanup_path_guardrails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            self.assertTrue(is_safe_cleanup_path(root / "session.tmp", (root,)))
            self.assertFalse(is_safe_cleanup_path(Path("/etc/passwd"), (root,)))
            self.assertFalse(is_safe_cleanup_path(root / "free fire" / "data.tmp", (root,)))

    def test_cleanup_requires_confirmation(self) -> None:
        with self.assertRaises(ValueError):
            delete_confirmed_files(["/tmp/nope.tmp"], confirmed=False)


class TestEmulatorAdapters(unittest.TestCase):
    def test_all_nine_adapters_registered(self) -> None:
        ids = {a.id for a in ALL_ADAPTERS}
        expected = {
            "bluestacks5", "msi_app_player", "ldplayer", "memu", "nox",
            "mumu", "gameloop", "genymotion", "android_studio",
        }
        self.assertEqual(ids, expected)
        self.assertEqual(len(detect_emulators()), 9)

    def test_bluestacks_vs_msi_disambiguation(self) -> None:
        bs = BlueStacks5Adapter()
        msi = MsiAppPlayerAdapter()
        self.assertTrue(bs.matches_process("HD-Player.exe", r"C:\Program Files\BlueStacks_nxt\HD-Player.exe"))
        self.assertFalse(msi.matches_process("HD-Player.exe", r"C:\Program Files\BlueStacks_nxt\HD-Player.exe"))
        self.assertTrue(msi.matches_process("HD-Player.exe", r"C:\Program Files\BlueStacks_msi5\HD-Player.exe"))
        self.assertFalse(bs.matches_process("HD-Player.exe", r"C:\Program Files\BlueStacks_msi5\HD-Player.exe"))

    def test_crash_detection_distinguishes_unexpected_exit(self) -> None:
        bs = BlueStacks5Adapter()
        crashed, _ = bs.evaluate_crash([1001])
        self.assertFalse(crashed)
        crashed, msg = bs.evaluate_crash([])
        self.assertTrue(crashed)
        self.assertIn("1001", msg or "")

    def test_ldplayer_config_backup_update_and_restore(self) -> None:
        adapter = LDPlayerAdapter()
        with tempfile.TemporaryDirectory() as tmp:
            cfg = Path(tmp) / "leidian0.config"
            original = {"statusSettings.playerName": "FreeFire", "advancedSettings.cpuCount": 4, "advancedSettings.memorySize": 4096}
            cfg.write_text(json.dumps(original), encoding="utf-8")

            res = adapter.apply_config_overrides(str(cfg), 2, 4096, "1280x720", 240, 60, "DirectX")
            self.assertTrue(res["ok"])
            updated = json.loads(cfg.read_text(encoding="utf-8"))
            self.assertEqual(updated["advancedSettings.cpuCount"], 2)

            restore = restore_config_backup(res["backup_path"], str(cfg))
            self.assertTrue(restore["ok"])
            restored = json.loads(cfg.read_text(encoding="utf-8"))
            self.assertEqual(restored["advancedSettings.cpuCount"], 4)

    def test_start_missing_emulator_never_reports_success(self) -> None:
        bs = BlueStacks5Adapter()
        res = bs.start()
        self.assertFalse(res["ok"])
        self.assertEqual(res["status"], "not_installed")


class TestRecommendationsAndBottlenecks(unittest.TestCase):
    def test_i5_6500_hd530_realistic_profile(self) -> None:
        bn = analyze_bottlenecks(4, 4, 16.0, "Intel HD Graphics 530", False)
        self.assertEqual(bn["primary_bottleneck"], "Integrated GPU")
        self.assertTrue(bn["is_skylake_hd530"])

        rec = recommend_emulator_settings("bluestacks5", 4, 16.0, "Intel HD Graphics 530", False, "balanced", cpu_threads=4)
        self.assertEqual(rec["renderer"], "DirectX")
        self.assertEqual(rec["resolution"], "1280x720")
        self.assertEqual(rec["fps_limit"], 60)
        self.assertEqual(rec["cpu_cores"], 2)
        self.assertEqual(rec["ram_mb"], 4096)

    def test_i5_6500_low_end_drops_to_540p(self) -> None:
        rec = recommend_emulator_settings("ldplayer", 4, 16.0, "Intel HD Graphics 530", False, "low_end", cpu_threads=4)
        self.assertEqual(rec["resolution"], "960x540")
        self.assertEqual(rec["fps_limit"], 60)

    def test_hardware_tiers(self) -> None:
        self.assertEqual(classify_hardware_tier(2, 4.0, False), "Entry / Low-End")
        self.assertEqual(classify_hardware_tier(8, 16.0, True), "High-End")


class TestBenchmarkAndFps(unittest.TestCase):
    def test_fps_probe_honest_on_linux(self) -> None:
        probe = probe_live_fps()
        self.assertFalse(probe["available"])
        self.assertEqual(probe["label"], "NOT AVAILABLE")

    def test_before_after_honest_verdicts(self) -> None:
        b = MeasurementSnapshot("Before", "t0", 60.0, 50.0, 4000.0, None, None, None, "NOT AVAILABLE")
        a_same = MeasurementSnapshot("After", "t1", 59.5, 50.1, 4020.0, None, None, None, "NOT AVAILABLE")
        self.assertEqual(compare_snapshots(b, a_same)["verdict"], "No Measurable Change")

        a_better = MeasurementSnapshot("After", "t1", 42.0, 44.0, 3600.0, None, None, None, "NOT AVAILABLE")
        self.assertEqual(compare_snapshots(b, a_better)["verdict"], "Improved")

        a_worse = MeasurementSnapshot("After", "t1", 75.0, 58.0, 4600.0, None, None, None, "NOT AVAILABLE")
        self.assertEqual(compare_snapshots(b, a_worse)["verdict"], "Deteriorated")

    def test_fps_analyzer_empty_and_csv(self) -> None:
        self.assertFalse(analyze_frametimes([])["available"])
        res = parse_frametime_csv("MsBetweenPresents\n16.6\n16.6\n16.6\n35.0\n", "test.csv")
        self.assertTrue(res["available"])
        self.assertEqual(res["stutter_count"], 1)


class TestOptimizationHonesty(unittest.TestCase):
    def test_noop_never_reports_success(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db = VytronDatabase(Path(tmp) / "t.db")
            engine = OptimizationEngine(db)
            res = engine.activate_gaming_mode(emulator_pids=[])
            self.assertFalse(res["ok"])
            self.assertIn(res["status"], ("no_op", "unavailable"))


class TestDatabase(unittest.TestCase):
    def test_settings_and_snapshots(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db = VytronDatabase(Path(tmp) / "test.db")
            db.set_setting("theme", "light")
            self.assertEqual(db.get_all_settings()["theme"], "light")
            snap_id = db.record_priority_snapshot("sess1", 1234, "HD-Player.exe", "normal", "high")
            self.assertEqual(len(db.get_unrestored_snapshots("sess1")), 1)
            db.mark_snapshot_restored(snap_id)
            self.assertEqual(len(db.get_unrestored_snapshots("sess1")), 0)


class TestPerformanceScoreAndLibrary(unittest.TestCase):
    def test_headroom_score_real_calculation_and_missing(self) -> None:
        missing = calculate_headroom_score(None, 40.0)
        self.assertFalse(missing["available"])
        self.assertIsNone(missing["score"])
        self.assertEqual(missing["label"], "NOT AVAILABLE")

        ready = calculate_headroom_score(10.0, 20.0)
        self.assertTrue(ready["available"])
        self.assertEqual(ready["score"], 86)
        self.assertEqual(ready["label"], "Ready")

        clamped = calculate_headroom_score(150.0, -20.0)
        self.assertEqual(clamped["score"], 45)
        self.assertEqual(clamped["label"], "High Load")

    def test_game_library_crud_and_honest_launch(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            store = GameLibraryStore(Path(tmp) / "games.db")
            entry = store.add_game("Free Fire", "bluestacks5", "com.dts.freefireth")
            self.assertEqual(entry["name"], "Free Fire")
            self.assertEqual(len(store.list_games()), 1)

            store.mark_played(entry["id"])
            updated = store.list_games()[0]
            self.assertIsNotNone(updated["last_played_at"])

            missing_launch = store.launch_game("does_not_exist")
            self.assertFalse(missing_launch["ok"])
            self.assertEqual(missing_launch["status"], "not_found")

            self.assertTrue(store.remove_game(entry["id"]))
            self.assertEqual(len(store.list_games()), 0)


if __name__ == "__main__":
    unittest.main()
