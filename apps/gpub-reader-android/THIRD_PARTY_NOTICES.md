# Third-party codec notices

The Android converter and browser reader bundle LZMA codec code so conversion
and reading remain fully offline.

## 7-Zip LZMA SDK Java port

Files under `app/src/main/java/SevenZip/` are from
[`cstroe/SevenZip-Java`](https://github.com/cstroe/SevenZip-Java), commit
`899c64df6f3254fb5c4ab970daa2acdf74c18695`, a Java port of the 7-Zip LZMA SDK
9.20. The upstream README states that the SDK is released into the public
domain. Source logic is unchanged; line endings and trailing whitespace were
normalized for repository checks.

## LZMA-JS decoder

`tools/gpub-reader/vendor/lzma-d.js` is the decoder-only browser source from
[`nmrugg/LZMA-JS`](https://github.com/nmrugg/LZMA-JS), npm package `lzma`
version `2.3.2`. Its UTF-8 heuristic was removed so it always returns the
original decompressed byte array, and its final global export now selects `window` or Node's `global` rather
than relying on top-level `this`, for strict-mode inlining. Copyright © 2015
Nathan Rugg.
MIT License:

> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the “Software”), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in
> all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
> THE SOFTWARE.
