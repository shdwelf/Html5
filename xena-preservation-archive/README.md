# Xena Preservation Archive — kr0mecorp / +ORC / byzantium

A Xena-inspired preservation package for the intertwined 1990s reverse-engineering
riddles recovered in this repository: the **kr0mecorp `hidden.html`** riddle (Tripod,
1998, still open) and **+ORC's** heraldic riddle (1996), culminating in the 2026-12-14
recovery of Basilisk's four-part **`found` series** from Wayback captures on two
Australian mirrors.

This follows the established house pattern in
[`docs/fna102b-xena-preservation.md`](../docs/fna102b-xena-preservation.md) and
`docs/geomate-gpx-preservation.md`: a **BagIt 1.0** bag (RFC 8493) with SHA-256
payload and tag manifests.

> **Xena-inspired, not native Xena.** This retains source objects and records a
> preservation event. It is **not processed by Xena** (National Archives of Australia)
> and is **not a native `.xena` object**; it has not been opened in a real Xena
> installation.

## Layout

```
xena-preservation-archive/
  bagit.txt                          # BagIt 1.0 declaration
  manifest-sha256.txt                # payload hashes
  tagmanifest-sha256.txt             # tag-file hashes
  data/
    original/
      kr0mecorp-deep-dive.md         # primary analysis (byte-identical)
      kr0mecorp-deep-dive.md.b64     # transport: base64
      kr0mecorp-deep-dive.md.uue     # transport: uuencode
      fna102b-xena-preservation.md   # house pattern reference
      search-engines-catalog.md      # methodology reference
  metadata/
    preservation-event.json          # the normalization event + exclusions
```

## Verify

```sh
cd xena-preservation-archive
sha256sum -c manifest-sha256.txt
sha256sum -c tagmanifest-sha256.txt
```

## Scope & honesty

- The kr0mecorp `hidden.html` riddle remains **unsolved and unverifiable** — its target
  host died with the Monolith redirect service in December 1998.
- The `found` series was recovered from live Wayback captures; all quotations are
  verbatim with capture timestamps and SHA-1 digests recorded in the deep-dive.
- `nederlander.jpg` is located (digest `5KSZ2QIHZZ7KZNFQ5DIJDNJEMQD7YEYN`) but **not
  yet mirrored**; see the deep-dive §9.
- No encrypted/garbled member was decrypted and no DRM was removed.
