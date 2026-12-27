"""Regression checks for the explicitly qualified GRASP beep reconstruction."""
from __future__ import annotations

import importlib.util
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("sneakers_grasp_score", ROOT / "tools" / "sneakers_grasp_score.py")
score = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = score
spec.loader.exec_module(score)


def read_vlq(data: bytes, pos: int) -> tuple[int, int]:
    value = 0
    while True:
        byte = data[pos]
        pos += 1
        value = (value << 7) | (byte & 0x7F)
        if byte < 0x80:
            return value, pos


def midi_events(data: bytes) -> list[tuple[int, int, bytes]]:
    if data[:4] != b"MThd" or data[8:10] != b"\x00\x00" or data[10:12] != b"\x00\x01":
        raise AssertionError("expected a one-track MIDI type 0 file")
    if data[14:18] != b"MTrk":
        raise AssertionError("missing MIDI track")
    track_length = int.from_bytes(data[18:22], "big")
    track = data[22:22 + track_length]
    pos = 0
    tick = 0
    result = []
    while pos < len(track):
        delta, pos = read_vlq(track, pos)
        tick += delta
        status = track[pos]
        pos += 1
        if status == 0xFF:
            meta_type = track[pos]
            pos += 1
            length, pos = read_vlq(track, pos)
            payload = track[pos:pos + length]
            pos += length
            result.append((tick, status, bytes([meta_type]) + payload))
            if meta_type == 0x2F:
                break
        elif status & 0xF0 in (0xC0, 0xD0):
            result.append((tick, status, track[pos:pos + 1]))
            pos += 1
        else:
            result.append((tick, status, track[pos:pos + 2]))
            pos += 2
    return result


class SneakersGraspScoreTests(unittest.TestCase):
    def test_source_pitch_series_and_note_bends(self):
        self.assertEqual(score.FREQUENCIES, list(range(20, 201, 20)))
        with tempfile.TemporaryDirectory() as d:
            target = Path(d) / "tone.mid"
            score.make_midi(target, 0)
            events = midi_events(target.read_bytes())
        ons = [(t, data[0]) for t, status, data in events if status == 0x90 and data[1] != 0]
        bends = [(t, data[0] | (data[1] << 7)) for t, status, data in events if status == 0xE0]
        self.assertEqual([t for t, _ in ons], [35 * i for i in range(10)])
        expected = [score.nearest_midi(hz) for hz in score.FREQUENCIES]
        self.assertEqual([note for _, note in ons], expected)
        source_bends = [value for tick, value in bends if tick in [35 * i for i in range(10)]]
        expected_bends = [score.pitch_data(hz)[1] for hz in score.FREQUENCIES]
        self.assertEqual(source_bends, expected_bends)

    def test_audible_version_is_exactly_two_octaves_up(self):
        with tempfile.TemporaryDirectory() as d:
            low = Path(d) / "low.mid"
            high = Path(d) / "high.mid"
            score.make_midi(low, 0)
            score.make_midi(high, 24)
            low_events = midi_events(low.read_bytes())
            high_events = midi_events(high.read_bytes())
        low_notes = [data[0] for _, status, data in low_events if status == 0x90 and data[1] != 0]
        high_notes = [data[0] for _, status, data in high_events if status == 0x90 and data[1] != 0]
        self.assertEqual(high_notes, [n + 24 for n in low_notes])

    def test_musicxml_has_ten_source_hz_labels_and_timing(self):
        with tempfile.TemporaryDirectory() as d:
            target = Path(d) / "tone.musicxml"
            score.make_musicxml(target)
            root = ET.parse(target).getroot()
        notes = root.findall(".//note")
        lyrics = [el.text for el in root.findall(".//lyric/text")]
        rests = root.findall(".//rest")
        self.assertEqual(len(notes), 10)
        self.assertEqual(lyrics, [f"{hz} Hz" for hz in score.FREQUENCIES])
        self.assertEqual([int(n.find("duration").text) for n in notes], [20] * 10)
        self.assertEqual(len(rests), 10)
        self.assertTrue(all(int(r.find("duration").text) == 120 for r in rests))


if __name__ == "__main__":
    unittest.main()
