# MP3 → OGG conversion: optimal settings

Investigation into transcoding MP3 audio to the OGG ecosystem, with concrete,
justified encoder settings. Repo context: `apps/AURA_SoundStudio_Quine_*.html`
records via `MediaRecorder`, encodes MP3 with `lame`, and references Opus — this
doc covers the offline/ffmpeg side of the same codecs.

## 0. First, two facts that change everything

1. **"OGG" is a container, not a codec.** An `.ogg` file usually holds **Vorbis**
   audio, but an Ogg container can also hold **Opus**, FLAC, or Theora. The
   codec — not the container — decides quality [5](https://cleverutils.com/ogg-to-mp3/ogg-vorbis-vs-opus).
2. **MP3→OGG is lossy→lossy transcoding ("generation loss").** The MP3 already
   discarded data; the OGG encoder re-compresses that approximation and discards
   *more*. You can never gain quality — only limit the extra damage. If you have
   the lossless source (WAV/FLAC), encode from that instead [5](https://cleverutils.com/ogg-to-mp3/ogg-vorbis-vs-opus).

**Therefore the optimal settings are about *minimizing additional* loss, not
"improving" the audio.**

## 1. Vorbis vs. Opus — which codec in the Ogg container?

Xiph.Org has recommended **Opus over Vorbis for all new projects since 2013**;
Opus matches or beats Vorbis at *every* bitrate, with the biggest win below
96 kbps [5](https://cleverutils.com/ogg-to-mp3/ogg-vorbis-vs-opus).

| Your constraint | Choose |
| --- | --- |
| Maximum compatibility with old/embedded players, game engines | **Vorbis** (`.ogg`) |
| Modern playback, best quality-per-bit, speech, web | **Opus** (`.opus`, still an Ogg container) |

## 2. Optimal Vorbis settings (if you must use Vorbis)

Vorbis is quality-targeted VBR: `-q:a N` (0–10) sets a *quality* goal and the
bitrate is the result, not the target [2](https://cleverutils.com/ogg-to-mp3/vorbis-quality-settings).

| `-q:a` | ~Stereo bitrate | Quality | Use |
| --- | --- | --- | --- |
| q3 | ~112 kbps | Good | voice / casual |
| **q5** | **~160 kbps** | Transparent for most listeners | **floor for quality music** |
| **q6** | **~192 kbps** | Near-transparent | **recommended MP3→OGG sweet spot** |
| q7 | ~224 kbps | Transparent ("almost nobody hears above Q7") | high-quality / archival-ish |
| q8–q10 | ~256–500 kbps | Transparent, no audible gain | wasted space above q7 |

**Recommendation for MP3→Vorbis:** `-q:a 6` (≈192 kbps). Rationale: the MP3
source is already lossy, so you overshoot the point of transparency to avoid
cascading artifacts; q6/q7 covers that without the waste of q8+. Going *below*
q5 risks audible stacking of MP3 + Vorbis artifacts [2](https://cleverutils.com/ogg-to-mp3/vorbis-quality-settings).

```bash
ffmpeg -i input.mp3 -c:a libvorbis -q:a 6 -map_metadata 0 output.ogg
```

## 3. Optimal Opus settings (the better default)

Opus is bitrate-targeted (`-b:a`). **64 kb/s stereo Opus is perceptually
transparent for music in blind tests**; 96–128 kb/s adds margin [3](https://kaijuconverter.com/guides/opus-audio-codec-streaming-voip-music-guide).

| Goal | Setting | Notes |
| --- | --- | --- |
| Music (transparent, default) | `-b:a 128k` | safe margin over the 64–96k transparency point |
| Music (efficient) | `-b:a 96k` | transparent for most listeners |
| Speech / podcast (stereo) | `-b:a 64k` | excellent |
| Speech (mono) | `-b:a 32k -ac 1` | better than 64k MP3 mono |

Notes: Opus internally runs at 48 kHz (it resamples — this is normal and *not*
"upsampling loss"); use `-application audio` and default VBR. The `.opus`
extension is conventional but the container is still Ogg [3](https://kaijuconverter.com/guides/opus-audio-codec-streaming-voip-music-guide) [5](https://cleverutils.com/ogg-to-mp3/ogg-vorbis-vs-opus).

```bash
ffmpeg -i input.mp3 -c:a libopus -b:a 128k -application audio -map_metadata 0 output.opus
```

## 4. Settings you should NOT change

- **Sample rate** — keep the source rate for Vorbis (44.1 kHz for most MP3s);
  never upsample (no quality gain, larger files). Opus resamples to 48 kHz by
  design — let it.
- **Channels** — keep stereo unless you deliberately want mono (speech); a
  forced downmix is a one-way loss.
- **Bitrate far above the source** — transcoding a 128 kbps MP3 to "320 kbps
  OGG" cannot recreate detail; it only bloats the file.

## 5. Preserve metadata and gapless playback

- `-map_metadata 0` carries tags across; verify title/artist/album after.
- MP3 has inherent encoder delay/padding (gapless needs LAME tags); Vorbis and
  Opus handle gapless sample-accurately, so MP3→OGG can actually *fix* gapless
  if the tags are honored — but re-rip from lossless if gapless is critical.

## 6. The honest "should you transcode at all?" decision tree

| Situation | Verdict |
| --- | --- |
| You have the lossless source | Encode OGG **from lossless**, not from MP3 |
| Archival / you care about fidelity | **Don't transcode** — keep the MP3 (or the lossless) |
| Compatibility requires OGG (game engine, old player) | Vorbis **q6** |
| Modern playback, want smaller+better | Opus **96–128k** |
| Source MP3 is already ≤96 kbps | Avoid; re-encoding audibly degrades it further |

## 7. TL;DR recommendation

- **Default (modern):** `ffmpeg -i in.mp3 -c:a libopus -b:a 128k -map_metadata 0 out.opus`
- **Legacy/OGG-required:** `ffmpeg -i in.mp3 -c:a libvorbis -q:a 6 -map_metadata 0 out.ogg`
- **Never:** transcode to "improve" quality, upsample, or use q8+/320k on an
  already-lossy MP3. Encode from lossless whenever it exists.

> Settings reflect the Xiph recommendation (Opus ≥ Vorbis since 2013) and the
> Hydrogenaudio-style transparency consensus cited above. Bitrate↔quality
> figures are averages for stereo music; verify on your own material for
> critical work. Educational guidance, not a certification of any app.
