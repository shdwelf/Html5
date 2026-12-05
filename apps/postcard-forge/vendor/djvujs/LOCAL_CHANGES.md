# Local DjVu.js build changes

The imported `src/` files remain byte-for-byte upstream `djvujs-dist@0.5.4`,
verified by `source-lock.json`. They have not been overwritten with patched
copies. `build.mjs` applies the GPL-2.0-only `local-zp-fix.mjs` transformation
while bundling; this recipe and transformation accompany the corresponding
source ZIP and the Postcard Forge package.

## Unsigned ZP encoder carry byte — revision 1

Source: `src/ZPCodec.js`, original SHA-256
`d86e9a6109ec505ed9ba30d79c4c53e268a8228704081a9ff5783ee4477ae342`.
The transformation refuses any other input bytes.

`ZPEncoder.zemit()` keeps a 24-bit pending buffer, which can temporarily become
`-1` when subtracting the carry during renormalization. Upstream JavaScript's
`buffer >> 24` sign-extends that value to `-1`; its switch expects the unsigned
high byte `0xff`. The C++ reference uses an **unsigned int** buffer. Use
`buffer >>> 24` to obtain the unsigned high byte without changing the subsequent
24-bit mask or arithmetic. Do not turn the error branch into a success/no-op.

Also replace this branch's undefined `Exception` constructor with the standard
`Error`, preserving a real error for invalid states instead of masking it with
“Exception is not defined”. No encoder quality, chroma delay, size/time bound,
segmentation, OCR or decoder policy is changed.

Reference implementation: DjVuLibre `libdjvu/ZPCodec.cpp` / `ZPCodec.h` at
[`3341545edba359b292a8ef6db1b7d342caf3dcf1`](https://github.com/DjVuLibre/DjVuLibre/tree/3341545edba359b292a8ef6db1b7d342caf3dcf1/libdjvu).
The reference is research evidence, not an added runtime dependency or a claim
that native DjVuLibre conversion was run.

Regression coverage uses original synthetic arithmetic streams and a saved,
independently reopened image/PDF. No supplied document or extracted user image
belongs in the public fixture or source package.
