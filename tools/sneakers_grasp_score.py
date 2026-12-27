#!/usr/bin/env python3
"""Reconstruct the deterministic GRASP password-accepted beep loop.

Evidence: the decoded doss.txt contains MARK 10 / NOTE @loop*20,30,5 / LOOP.
The XGRASP GL-format README describes NOTE as frequency, duration, then a
post-note delay (its timing units are explicitly uncertain). This script uses
5 units = 50 ms and 30 units = 300 ms, matching the old GRASP WAITKEY
centisecond convention only as a stated approximation. For a more audible
rendering, a second MIDI raises pitches by two octaves.
"""
from __future__ import annotations

import math
import struct
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "artifacts"
FREQUENCIES = [20 * i for i in range(1, 11)]  # @loop is used as 1-based index
SCORE_TRANSPOSE = 24  # two octaves, explicitly for readable/audible output
NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
LETTER_INDEX = {"C": 0, "D": 1, "E": 2, "F": 3, "G": 4, "A": 5, "B": 6}


def nearest_midi(hz: float) -> int:
    return round(69 + 12 * math.log2(hz / 440.0))


def hz_for_midi(n: int) -> float:
    return 440.0 * 2 ** ((n - 69) / 12)


def note_label(n: int) -> str:
    return f"{NOTE_NAMES[n % 12]}{n // 12 - 1}"


def pitch_data(hz: int) -> tuple[int, int, float]:
    midi = nearest_midi(hz)
    semitone_delta = 12 * math.log2(hz / hz_for_midi(midi))
    cents = semitone_delta * 100
    # MIDI pitch bend defaults to +/-2 semitones. Preserve source Hz to the
    # nearest available 14-bit bend value in the actual MIDI files.
    bend = max(0, min(16383, round(8192 + semitone_delta / 2 * 8192)))
    return midi, bend, cents


def vlq(value: int) -> bytes:
    value = max(0, int(value))
    buf = [value & 0x7F]
    value >>= 7
    while value:
        buf.insert(0, (value & 0x7F) | 0x80)
        value >>= 7
    return bytes(buf)


def make_midi(path: Path, transpose: int) -> None:
    # 30 PPQN at 200 BPM = 100 MIDI ticks/second; 5 and 30 units map to
    # 50ms note duration and 300ms post-note delay.
    ppqn = 30
    events: list[tuple[int, int, bytes]] = []
    events.append((0, 0, b"\xff\x03" + vlq(len(b"Sneakers GRASP accepted beep")) + b"Sneakers GRASP accepted beep"))
    events.append((0, 1, b"\xff\x51\x03" + (300000).to_bytes(3, "big")))
    # GM program 81 (zero-based 80): square lead, a tonal stand-in for PC speaker.
    events.append((0, 2, bytes([0xC0, 80])))
    for i, hz in enumerate(FREQUENCIES):
        start = i * 35
        base, bend, _ = pitch_data(hz)
        note = base + transpose
        if not 0 <= note <= 127:
            raise ValueError(f"MIDI note out of range: {note}")
        events.append((start, 3, bytes([0xE0, bend & 0x7F, (bend >> 7) & 0x7F])))
        events.append((start, 4, bytes([0x90, note, 96])))
        events.append((start + 5, 0, bytes([0x80, note, 0])))
        # Restore neutral tuning after each sound; next bend is set before next note.
        events.append((start + 5, 1, bytes([0xE0, 0, 64])))
    events.append((350, 5, b"\xff\x2f\x00"))
    events.sort(key=lambda e: (e[0], e[1]))
    track = bytearray()
    previous = 0
    for tick, _order, data in events:
        track.extend(vlq(tick - previous))
        track.extend(data)
        previous = tick
    header = b"MThd" + struct.pack(">IHHH", 6, 0, 1, ppqn)
    path.write_bytes(header + b"MTrk" + struct.pack(">I", len(track)) + track)


def musicxml_note(hz: int, index: int) -> str:
    base, _bend, _cents = pitch_data(hz)
    written = base + SCORE_TRANSPOSE
    name = NOTE_NAMES[written % 12]
    step = name[0]
    alter = "<alter>1</alter>" if name.endswith("#") else ""
    octave = written // 12 - 1
    # 120 divisions/quarter at 200 qpm: 20 divisions = 50 ms tone;
    # 120 divisions = 300 ms delay/rest. The tone is a 3:2 sixteenth triplet.
    return f'''<note id="n{index}">
  <pitch><step>{step}</step>{alter}<octave>{octave}</octave></pitch>
  <duration>20</duration><voice>1</voice><type>16th</type>
  <time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>
  <stem>down</stem><notations><articulations><staccato/></articulations></notations>
  <lyric number="1"><syllabic>single</syllabic><text>{hz} Hz</text></lyric>
</note>
<rest><duration>120</duration><voice>1</voice><type>quarter</type></rest>'''


def make_musicxml(path: Path) -> None:
    notes = "\n".join(musicxml_note(hz, i + 1) for i, hz in enumerate(FREQUENCIES))
    xml = f'''<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>GRASP password-accepted beep loop (source reconstruction)</work-title></work>
  <movement-title>GRASP Password-Accepted Beep Loop</movement-title>
  <identification><creator type="arranger">Source-derived reconstruction by Arena coding agent</creator>
    <encoding><software>tools/sneakers_grasp_score.py</software><encoding-date>2026-11-17</encoding-date></encoding>
    <miscellaneous><miscellaneous-field name="scope">Not James Horner's soundtrack. Written two octaves up for readability; source Hz shown as lyrics.</miscellaneous-field>
      <miscellaneous-field name="timing">Assumes 1 GRASP time unit = 10 ms; 5-unit tone followed by 30-unit delay. This unit mapping is not proven for this NOTE command.</miscellaneous-field>
      <miscellaneous-field name="pitch">MusicXML rounds Hz to the nearest equal-tempered note; paired MIDI retains a per-note pitch bend for the stated Hz.</miscellaneous-field>
    </miscellaneous>
  </identification>
  <part-list><score-part id="P1"><part-name>PC speaker / square lead stand-in</part-name>
    <score-instrument id="I1"><instrument-name>Square lead (GM)</instrument-name></score-instrument>
    <midi-instrument id="I1"><midi-channel>1</midi-channel><midi-program>81</midi-program></midi-instrument>
  </score-part></part-list>
  <part id="P1"><measure number="1" implicit="yes">
    <attributes><divisions>120</divisions><clef><sign>G</sign><line>2</line></clef></attributes>
    <direction placement="above"><direction-type><words>Reconstructed from doss.txt: MARK 10; NOTE @loop*20,30,5; LOOP. Written +2 octaves for readability.</words></direction-type></direction>
    <direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>200</per-minute></metronome></direction-type><sound tempo="200"/></direction>
    {notes}
    <barline location="right"><bar-style>light-heavy</bar-style></barline>
  </measure></part>
</score-partwise>
'''
    path.write_text(xml, encoding="utf-8")


def svg_score(path: Path) -> None:
    width, height = 1500, 670
    x_positions = [155 + i * 128 for i in range(10)]
    bottom_y = 410  # treble clef bottom line E4
    staff_y = [bottom_y - 24, bottom_y - 18, bottom_y - 12, bottom_y - 6, bottom_y]
    parts: list[str] = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">']
    parts += [
        '<rect width="100%" height="100%" fill="#fff"/>',
        '<style>text{font-family:Arial,Helvetica,sans-serif;fill:#142237}.title{font-size:30px;font-weight:700}.sub{font-size:16px}.small{font-size:13px}.tiny{font-size:12px}.label{font-size:14px;font-weight:700}.staff{stroke:#243347;stroke-width:1.4}.ledger{stroke:#243347;stroke-width:1.3}.head{fill:#142237}.stem{stroke:#142237;stroke-width:2.4}.measure{stroke:#d8dfe8;stroke-width:1}.pill{fill:#edf4fa;stroke:#c7d8e6;stroke-width:1}</style>',
        '<text x="60" y="58" class="title">GRASP password-accepted beep loop</text>',
        '<text x="60" y="88" class="sub">A reconstruction of the short PC-speaker sequence in the Sneakers promotional diskette scripts — not James Horner’s film score.</text>',
        '<text x="60" y="124" class="small">Source: doss.txt, MARK 10 → NOTE @loop*20,30,5 → LOOP. @loop is used as a 1-based string index elsewhere in the same script.</text>',
        '<text x="60" y="150" class="small">Each labeled Hz value is the source frequency. Staff pitches are written two octaves higher for readability; nearest semitone shown, with MIDI pitch-bend preserving Hz.</text>',
        '<text x="60" y="176" class="small">Timing assumption only: 5 units = 50 ms tone + 30 units = 300 ms gap (1 unit = 10 ms). The NOTE command’s units are not independently documented for this build.</text>',
        '<text x="60" y="214" class="label">Treble clef — written +2 octaves; equal-tempered pitch names</text>',
    ]
    for y in staff_y:
        parts.append(f'<line x1="95" y1="{y}" x2="1400" y2="{y}" class="staff"/>')
    # Bar lines: visual grouping only, with no claim of an original meter.
    for x in (520, 904, 1288):
        parts.append(f'<line x1="{x}" y1="{staff_y[0]}" x2="{x}" y2="{staff_y[-1]}" class="measure"/>')
    # A simple treble-clef glyph, shaped as a stylized G-clef.
    parts.append('<text x="105" y="390" font-size="76" font-family="serif" fill="#142237">𝄞</text>')
    for i, (hz, x) in enumerate(zip(FREQUENCIES, x_positions), 1):
        base, _bend, cents = pitch_data(hz)
        written = base + SCORE_TRANSPOSE
        label = note_label(written)
        letter = NOTE_NAMES[written % 12][0]
        octave = written // 12 - 1
        diatonic = octave * 7 + LETTER_INDEX[letter]
        step = diatonic - (4 * 7 + LETTER_INDEX["E"])
        y = round(bottom_y - step * 6)
        # Ledger lines below or above the five-line staff at every second step.
        if step < 0:
            for ledger_step in range(-2, step - 1, -2):
                ly = bottom_y - ledger_step * 6
                parts.append(f'<line x1="{x-18}" y1="{ly}" x2="{x+18}" y2="{ly}" class="ledger"/>')
        elif step > 8:
            top_step = 8  # F5, top staff line
            for ledger_step in range(10, step + 1, 2):
                ly = bottom_y - ledger_step * 6
                parts.append(f'<line x1="{x-18}" y1="{ly}" x2="{x+18}" y2="{ly}" class="ledger"/>')
        if label.find('#') >= 0:
            parts.append(f'<text x="{x-28}" y="{y+5}" font-size="22">♯</text>')
        # Hollow-style oval notehead and upward/downward stem by staff position.
        parts.append(f'<ellipse cx="{x}" cy="{y}" rx="10" ry="6.4" transform="rotate(-18 {x} {y})" class="head"/>')
        if step >= 4:
            parts.append(f'<line x1="{x-9}" y1="{y+2}" x2="{x-9}" y2="{y+38}" class="stem"/>')
            parts.append(f'<circle cx="{x-9}" cy="{y+47}" r="2.2" class="head"/>')
        else:
            parts.append(f'<line x1="{x+9}" y1="{y-2}" x2="{x+9}" y2="{y-38}" class="stem"/>')
            parts.append(f'<circle cx="{x+9}" cy="{y-47}" r="2.2" class="head"/>')
        parts.append(f'<text x="{x}" y="535" text-anchor="middle" class="label">{label}</text>')
        parts.append(f'<text x="{x}" y="559" text-anchor="middle" class="small">{hz} Hz</text>')
        parts.append(f'<text x="{x}" y="582" text-anchor="middle" class="tiny">loop {i}</text>')
    parts += [
        '<rect x="60" y="610" width="340" height="34" rx="8" class="pill"/>',
        '<text x="78" y="632" class="small">Tonal range: 20–200 Hz (very low PC speaker beeps)</text>',
        '<text x="470" y="641" class="tiny">Source transcription, not an original soundtrack MIDI or a claim that the random CLASSIFIED notes form this sequence.</text>',
        '</svg>'
    ]
    path.write_text("\n".join(parts), encoding="utf-8")


def png_score(path: Path) -> None:
    # Pillow-only raster rendering so the sheet is viewable without a score
    # engraving program or SVG renderer. SVG remains the scalable master.
    from PIL import Image, ImageDraw, ImageFont

    scale = 2
    image = Image.new("RGB", (1500 * scale, 670 * scale), "white")
    draw = ImageDraw.Draw(image)
    base = Path("/usr/share/fonts/truetype/dejavu")
    normal = ImageFont.truetype(str(base / "DejaVuSans.ttf"), 14 * scale)
    small = ImageFont.truetype(str(base / "DejaVuSans.ttf"), 12 * scale)
    bold = ImageFont.truetype(str(base / "DejaVuSans-Bold.ttf"), 14 * scale)
    title = ImageFont.truetype(str(base / "DejaVuSans-Bold.ttf"), 30 * scale)
    subtitle = ImageFont.truetype(str(base / "DejaVuSans.ttf"), 16 * scale)

    def text(x: int, y: int, value: str, font=normal, fill="#142237", anchor=None) -> None:
        draw.text((x * scale, y * scale), value, font=font, fill=fill, anchor=anchor)

    text(60, 32, "GRASP password-accepted beep loop", title)
    text(60, 70, "A reconstruction of the short PC-speaker sequence in the Sneakers promotional diskette scripts — not James Horner’s film score.", subtitle)
    text(60, 112, "Source: doss.txt, MARK 10 → NOTE @loop*20,30,5 → LOOP. @loop is used as a 1-based string index elsewhere in the same script.")
    text(60, 138, "Each labeled Hz value is the source frequency. Staff pitches are written two octaves higher for readability; nearest semitone shown, with MIDI pitch-bend preserving Hz.")
    text(60, 164, "Timing assumption only: 5 units = 50 ms tone + 30 units = 300 ms gap (1 unit = 10 ms). The NOTE command’s units are not independently documented for this build.")
    text(60, 196, "Treble clef — written +2 octaves; equal-tempered pitch names", bold)

    bottom_y = 410
    staff_y = [bottom_y - 24, bottom_y - 18, bottom_y - 12, bottom_y - 6, bottom_y]
    for y in staff_y:
        draw.line((95 * scale, y * scale, 1400 * scale, y * scale), fill="#243347", width=2)
    for x in (520, 904, 1288):
        draw.line((x * scale, staff_y[0] * scale, x * scale, staff_y[-1] * scale), fill="#d8dfe8", width=2)
    # Stylized treble clef indicator: G centered on the second staff line.
    text(108, 349, "G", ImageFont.truetype(str(base / "DejaVuSerif-Bold.ttf"), 54 * scale), anchor="mm")

    x_positions = [155 + i * 128 for i in range(10)]
    for i, (hz, x) in enumerate(zip(FREQUENCIES, x_positions), 1):
        base_note, _bend, _cents = pitch_data(hz)
        written = base_note + SCORE_TRANSPOSE
        label = note_label(written)
        letter = NOTE_NAMES[written % 12][0]
        octave = written // 12 - 1
        step = octave * 7 + LETTER_INDEX[letter] - (4 * 7 + LETTER_INDEX["E"])
        y = round(bottom_y - step * 6)
        if step < 0:
            for ledger_step in range(-2, step - 1, -2):
                ly = bottom_y - ledger_step * 6
                draw.line(((x - 18) * scale, ly * scale, (x + 18) * scale, ly * scale), fill="#243347", width=2)
        elif step > 8:
            for ledger_step in range(10, step + 1, 2):
                ly = bottom_y - ledger_step * 6
                draw.line(((x - 18) * scale, ly * scale, (x + 18) * scale, ly * scale), fill="#243347", width=2)
        if label.find("#") >= 0:
            text(x - 27, y - 13, "#", ImageFont.truetype(str(base / "DejaVuSans.ttf"), 22 * scale))
        draw.ellipse(((x - 10) * scale, (y - 6) * scale, (x + 10) * scale, (y + 6) * scale), fill="#142237")
        if step >= 4:
            draw.line(((x - 9) * scale, (y + 2) * scale, (x - 9) * scale, (y + 38) * scale), fill="#142237", width=4)
            draw.ellipse(((x - 12) * scale, (y + 44) * scale, x * scale, (y + 50) * scale), fill="#142237")
        else:
            draw.line(((x + 9) * scale, (y - 2) * scale, (x + 9) * scale, (y - 38) * scale), fill="#142237", width=4)
            draw.ellipse((x * scale, (y - 50) * scale, (x + 12) * scale, (y - 44) * scale), fill="#142237")
        text(x, 535, label, bold, anchor="mm")
        text(x, 559, f"{hz} Hz", normal, anchor="mm")
        text(x, 582, f"loop {i}", small, fill="#536273", anchor="mm")
    draw.rounded_rectangle((60 * scale, 610 * scale, 400 * scale, 644 * scale), radius=8 * scale, fill="#edf4fa", outline="#c7d8e6", width=2)
    text(78, 618, "Tonal range: 20–200 Hz (very low PC speaker beeps)", small)
    text(430, 641, "Source transcription, not an original soundtrack MIDI or a claim that the random CLASSIFIED notes form this sequence.", small, fill="#536273")
    image.save(path, dpi=(300, 300))
    image.save(path.with_suffix(".pdf"), "PDF", resolution=300.0)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    make_midi(OUT / "sneakers-grasp-accepted-tone-source-pitch.mid", 0)
    make_midi(OUT / "sneakers-grasp-accepted-tone-audible-plus-2-octaves.mid", SCORE_TRANSPOSE)
    make_musicxml(OUT / "sneakers-grasp-accepted-tone.musicxml")
    svg_score(OUT / "sneakers-grasp-accepted-tone-sheet.svg")
    png_score(OUT / "sneakers-grasp-accepted-tone-sheet.png")
    print("Generated source-derived GRASP tone MIDI, audible transposition, MusicXML, SVG score, PNG preview, and PDF.")


if __name__ == "__main__":
    main()
