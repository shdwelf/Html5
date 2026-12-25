# English edition files — Amharic Bible Dictionary

Generated from the provisional English Markdown translation in this directory.

## Files

- `Aduct_Bible_Dictionary_English_Provisional.rtf` — editable rich-text edition.
- `Aduct_Bible_Dictionary_English_Provisional.epub` — reflowable EPUB 3 with a navigation table of contents.
- `Aduct_Bible_Dictionary_English_Provisional.gpub` — Gempub/GPUB archive.
- `Aduct_Bible_Dictionary_English_Provisional.gempub` — byte-identical copy of the GPUB archive with the `.gempub` extension.
- `Aduct_Bible_Dictionary_English_Provisional.djvu` — fixed-layout, 479-page typeset edition. Its pagination is newly generated and does not match the original 287-page scan; printed source-page references remain in the text.

No previous RTF edition was present in `deliverables/`; the English RTF here is newly generated and did not overwrite an existing file.

## Editorial and format notes

The English text remains a provisional OCR-assisted draft, not independently reviewed by a qualified Amharic-English translator. Names, Bible references, measures, damaged OCR passages, theological wording and the partially legible maps may still contain errors or omissions. This status is stated inside the editions. The visually transcribed tables for source pages 58 and 125 and the visual notes for page 19 are included at their corresponding locations.

The Gempub and GPUB outputs use the same archive structure and content; the two files are retained only to satisfy both requested extensions. The DjVu is a text-oriented reflow/typesetting of the English translation, not a reproduction of the scanned source pages.

## Rebuilding

Run from the repository root:

```sh
python3 tools/build_aduct_english_editions.py
```

To also build the DjVu, install Python packages `pypdfium2` and `Pillow`, provide Node dependencies used by `tests/lib-browser.mjs`, and install DjVuLibre's `cjb2` and `djvm` executables. If the DjVuLibre tools are not on `PATH`, set `CJB2` and `DJVM` to their executable paths, then run:

```sh
CJB2=/path/to/cjb2 DJVM=/path/to/djvm \
  python3 tools/build_aduct_english_editions.py --djvu
```
