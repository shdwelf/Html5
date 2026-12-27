# Sneakers press-kit: Alice, Bob, and `0xDEADBEEF`

**Research note — interpretation, not a recovered message or author-intent claim.** This note separates the conventional cryptography vocabulary from the literal bytes and on-screen labels in the *Sneakers* promotional-diskette material.

## What the sources establish

- “Alice” and “Bob” are conventional names for participants in cryptographic protocol examples. Informational RFC 1824 (August 1995) explicitly says its example users are referred to as “A, B, C or Alice and Bob.” The Project Gutenberg edition of *The New Hacker’s Dictionary* 4.2.2 (2000) has an “Alice and Bob” entry defining them as archetypal individuals used in cryptographic-protocol discussions.
- `0xDEADBEEF` is a memorable hexadecimal value with several unrelated uses (including debug/memory patterns). A narrower, historically relevant cryptography use is the 1990s “dead beef attack”: a public-key identity/key-ID collision or spoofing issue in PGP key management, where relying on a short key identifier rather than checking the actual key/fingerprint can misidentify a key.
- A contemporaneous April 1, 1996 sci.crypt post by Raph Levien says it demonstrates a forged PGP key with a matching visible identifier and explicitly says the issue is key-management/UI identity confusion, **not a break of PGP message encryption**. The thread includes debate about the practical conditions and stresses checking fingerprints. The post is evidence of what the author claimed and the discussion, not independent proof that any *Sneakers* artifact uses that attack.
- The press-kit extraction in this repository contains literal text `Voice print: 0xDEADBEEF, Private Key: [REDACTED]`; the old DOS notes also show `Ciphertext: 0xDEADBEEF`. The value is embedded in fictional display/content. The GRASP reader does not interpret it as an OpenPGP key, fingerprint, key ID, private key, checksum, or ciphertext.

## Bounded interpretation

The co-occurrence of a DEADBEEF label with fictional “private key” / “ciphertext” language makes a cryptography in-joke or “dead beef attack” allusion plausible. It is not demonstrated authorial intent. “Alice and Bob” in a cryptographic discussion are generic protocol roles; they do not identify two characters or participants in the film, nor are those names evidence of a protocol hidden in the diskette.

Most importantly, the historical dead-beef attack concerns *key identification and trust decisions*. It does not decrypt ciphertext, recover a private key, or establish that a four-byte `DEADBEEF` value is the key ID. The press-kit string is not enough input to perform a collision check: that would require an actual certificate/public key and the target fingerprint or identity record. Do not supply a speculative “Alice/Bob” or PGP mode to the standalone decoder.

## Impact on Black Box scope and readiness

The standalone page at `public/apps/cyberchef/black-box.html` is a static, byte-tested GRASP format reader with a pinned known example and a separately inspected GRASP library-directory path. It does not execute DOS code, infer an unknown cipher, implement OpenPGP, verify key ownership, or establish a decryptable hidden message. The focused tests are useful regression evidence, not a formal security audit or proof of production readiness.

Before describing it as production-ready, perform an explicit review of malformed/truncated library directories, browser/mobile memory behavior, output handling and download names, accessibility/keyboard operation, deployment CSP/origin policy, and independent byte-level verification against a second reader or known corpus. This pass added a 64 MiB library-file cap (checked before reading), a 16 MiB decoded-input cap for pasted hex, and a regression that checks oversized files are refused before `arrayBuffer()`; these are defensive bounds, not measured low-end-device acceptance. The page uses text nodes for decoded output and escapes member names before rendering its directory, but these implementation details do not replace a full review.

## Sources

- H. Danisch, [RFC 1824: The Exponential Security System TESS](https://www.rfc-editor.org/rfc/rfc1824.html), August 1995, §1.1 (Alice/Bob as example users). Informational, not an Internet Standard.
- Eric S. Raymond et al., [*The New Hacker’s Dictionary* 4.2.2](https://www.gutenberg.org/files/3008/3008-h/3008-h.htm), Project Gutenberg eBook #3008 (released January 2002; text labels the dictionary snapshot 20 August 2000), entries “Alice and Bob,” “dead beef attack,” and “DEADBEEF.” Cite the version; this is a jargon dictionary, not a cryptographic standard.
- Raph Levien et al., [“‘Dead beef’ attack against PGP’s key management”](https://groups.google.com/g/sci.crypt/c/JSSM6NbfweQ/m/A572NzAPmxMJ), sci.crypt thread, April 1, 1996. Read the full thread and retain the contemporary dissent/qualification; it is not evidence of the film creators’ intent.
- [RFC 9580: OpenPGP](https://www.rfc-editor.org/rfc/rfc9580.html), especially §5.5.4 on key IDs and fingerprints. A key ID is not a substitute for authenticating the owner/key binding; do not infer ownership from an eight-digit label.
- Repository evidence: `webxdc-dos/public/roms/SNEAKERS.DAT`, `webxdc-dos/public/roms/README_SNEAKERS.md`, `artifacts/sneakers-steg-analysis.md`, `public/apps/cyberchef/black-box.html`, and `tests/sneakers-black-box.test.mjs`. These are project artifacts; repository parsing/test results do not authenticate fictional labels as real cryptographic data.
