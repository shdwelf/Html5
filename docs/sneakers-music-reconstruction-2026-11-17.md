# *Sneakers* music: source search and reconstructed GRASP sound

**Date:** 2026-11-17

## What was and was not found

- I searched the supplied `Sneakers_Promotional_Diskette.zip` and the 224-member embedded GRASP library: **no MIDI or audio track** was present.
- No soundtrack MIDI file was located in the web search. That is not proof that no private or fan-made MIDI exists.
- I did find a legitimate sheet-music source for the actual James Horner film score: Omni Music Publishing lists a **257-page printed full orchestral score**, with cues including “Janek Surveillance,” “There’s The Black Box,” and “Scrabble & Black Box Secrets.” The listing was **$63.75 at retrieval**; price/stock may change. It is a commercial score, not a free MIDI. [Omni Music Publishing — *Sneakers* Full Orchestral Score](https://omnimusicpublishing.com/product/james-horner-sneakers-full-orchestral-score/).
- The soundtrack itself is James Horner’s orchestral score, not the computer beeps decoded below. Film-music reporting lists the 1992 album and the expanded score release. [Film Music Reporter, expanded album announcement](https://filmmusicreporter.com/2023/11/23/expanded-sneakers-soundtrack-album-announced/).

## What the promotional diskette does contain

The extracted `doss.txt` source has a deterministic password-success sound:

```text
mark 10
    note @loop*20,30,5
loop
```

This is in the `yesway` / “ACCESS GRANTED TO SECURITY LEVEL #” routine. Elsewhere in the same script, `@loop` is used as the position argument to `mid(string, @loop, 1)`, so the source supports reading it as a 1-based loop index. With ten iterations, the first argument selects frequencies `20, 40, 60, ... 200 Hz`.

The separate flashing “CLASSIFIED” effect calls `note (random(20,200)/10)*10,30,5` twice. Those are randomized tones; the source does **not** contain a fixed melody for them, so they are not what the score files transcribe.

A community reverse-engineering README for the GRASP player describes `note` as a frequency plus a delay/duration pair, but explicitly says the timing units are uncertain. The original GRASP 1.10 manual documents `WAITKEY` in hundredths of a second; that older command's units do not prove that `NOTE` uses the same units in the later runtime. [Patrick Naughton, XGRASP / GL-format README](http://www.martinreddy.net/gfx/2d/GL.txt); [GRASP 1.10 manual transcription](https://pastebin.com/AVuEdKxN).

## Deliverables made here

These are explicitly **source-derived reconstructions of a short PC-speaker success beep**, not James Horner's film score and not a recovered soundtrack MIDI:

- `artifacts/sneakers-grasp-accepted-tone-sheet.pdf` — printable one-page score.
- `artifacts/sneakers-grasp-accepted-tone-sheet.svg` — scalable vector score.
- `artifacts/sneakers-grasp-accepted-tone-sheet.png` — preview.
- `artifacts/sneakers-grasp-accepted-tone.musicxml` — editable notation file; written two octaves higher for readability, source hertz shown below each note.
- `artifacts/sneakers-grasp-accepted-tone-source-pitch.mid` — source-register MIDI (very low; 20–200 Hz, and may be inaudible on small speakers).
- `artifacts/sneakers-grasp-accepted-tone-audible-plus-2-octaves.mid` — same sequence two octaves higher for playback. It is an audition aid, not the literal source register.
- `artifacts/sneakers-grasp-accepted-tone-source-pitch-js.wav` — PCM render from the JavaScript port, source register.
- `artifacts/sneakers-grasp-accepted-tone-plus-2-octaves-js.wav` — JavaScript render raised two octaves for easier listening.
- `tools/sneakers_grasp_score.py` — reproducible score/MIDI generator.
- `tools/sneakers_grasp_sound.mjs` — runnable JavaScript port of the audio loop (`node tools/sneakers_grasp_sound.mjs` writes the two WAVs).
- `tests/sneakers-grasp-sound.test.mjs` — checks frequency sequence, transposition, and WAV output.

## Whole-script JavaScript conversion

The earlier sound-only conversion has now been superseded by a full source-driven port of `doss.txt`:

- `tests/fixtures/sneakers/doss.txt` preserves the recovered 19,697-byte source fixture (SHA-256 `ce4df1262920b15fa3b4e764ce7ef11c928e8052f66986bc8f559d5634f2e941`).
- `tools/sneakers_grasp_dossier_data.mjs` retains the dossier, biography, help-message and screen-copy records, plus the simple text-block coordinate/count metadata.
- `tools/sneakers_grasp_dossier.mjs` ports the full eight-file control flow: startup/top-level drawing calls, character data and status, left/right/SPACE/ESC routing, portrait and biography toggles, James' three-attempt password/hint sequence, access levels 2 and 3, message/text helpers, the 24 randomized `CLASSIFIED` note calls, the ten deterministic `ACCESS GRANTED` notes, and return-to-menu cleanup. It emits source-named GRASP drawing/audio operations through an optional host adapter rather than pretending to recreate GRASPRT graphics.
- `tests/sneakers-grasp-dossier.test.mjs` checks the pinned source, all eight entries/data blocks, navigation/access paths, both accepted phrases, the source's third-attempt fallback, input handling, and raw NOTE arguments.

This is a tested **control-flow/data/command port**, not a drop-in GRASPRT 4.00d emulator or a fully rendered reproduction. Exact palette/bitmap drawing, font metrics, sound playback, `WAITKEY`/`NOTE` timing, `random()` bounds, the parent `int5rtn` and `menu` programs, and host-specific input behavior remain unverified. In particular, the randomized “CLASSIFIED” notes remain separate from the deterministic password-success sequence, and neither is the film soundtrack. The earlier WAV/MIDI/score assets retain their explicitly stated timing assumptions.

The MIDI files use per-note pitch bend so their source-register tones retain the stated integer frequencies rather than just rounding to the nearest semitone. The MusicXML/printed score uses the nearest equal-tempered note name and labels each source frequency. The score and MIDI/WAV timing currently assume the `5` argument is a 50 ms tone and `30` is a 300 ms following gap (one time unit = 10 ms). This is a disclosed approximation, not independently verified GRASP 4.00d timing. The order of those two timing fields is likewise inferred from reverse-engineered command notes, not verified against GRASPRT playback.

## Further confirmation needed for an exact source recording

The pitch list is well-supported by the script's expression, but a faithful original-register recording would require confirming the exact `NOTE` argument order/time units in the matching GRASP runtime (or capturing its PC-speaker output while it runs). No such capture was made. The press-kit file's separate random “CLASSIFIED” sound would additionally need its runtime random seed/state to transcribe one exact performance.
