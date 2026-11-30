# Haiku Workbench — the original Gen2 tabbed suite

This is **one integrated application**, restored from the complete upload `bip39-haiku-workbench-gen2-2026-08-23T11-46-10-756Z.html` (SHA-256 `e410f0b57bf53c8bbde711f99d3a899eefd046a98b63eff47791d93c3e7e5b08`). Its `(1)` copy is byte-identical. The originals remain unchanged. This is not a re-creation using similarly named standalone apps.

## Where the tools actually are

- **Workbench:** original mnemonic/checksum/derivation explorer. The initial `abandon … about` phrase is a PUBLIC test vector. Never fund it.
- **Zen Garden:** original themes, not another wallet app.
- **Ensō Forge:** original brush-physics artwork, configurable ink, paper and hanko; SVG/PNG and public-art metadata exports.
- **Art Studio:** Generative Editions, **Arcane Seed Cards** (the fantasy trading-card generator) and Mathematical Keyspaces. Forge a card set; export SVG, PNG, metadata or a ZIP. PNG export uses a CPU-backed canvas to avoid slow GPU readback, preserves the SVG's aspect ratio (a 2× fantasy card is 1488×2078, not a stretched square), and reports rendering/errors with a 30-second work bound. “Save selected card to Files” writes its SVG and non-secret metadata into `/vault/cards`.
- **Automaton, Cryptomonopoly, Solver Lab and Poetry:** the original local tools. Cryptomonopoly is a deterministic board game with fictional units, not a blockchain, financial balance or transaction.
- **Fridge Magnets:** real pointer-drag tiles, reading order, plaintext poem download and “save poem to Files.”
- **Files:** original IndexedDB filesystem, with an explicit memory-only fallback when persistence is unavailable. Upload, browse, preview, edit small text files, rename, delete, export a filesystem image/ZIP and import an image. Imports and their merge with existing file/directory paths are prevalidated before the first write (not an all-or-nothing disk/quota transaction). Maximum 256 entries, 1 MiB per imported file, 4 MiB merged data and 8 MiB JSON text; the text editor is limited to 65,536 characters. The browser may still refuse persistence or run out of quota; a download is the portable backup.
- **PIM:** requires a real Webxdc host and the separate “Enable Webxdc sharing” action. A browser preview never fabricates a peer, sent message or delivery receipt. Sharing exposes content to the conversation's participants; do not share secret keys.
- **Quine:** original self-download tools. App-only cloning is the default; embedding Files requires the explicit checkbox. Embedded Files and exported `.hfs.json`/ZIP files are **UNENCRYPTED**. Do not upload secrets into Files and then distribute a clone. A clone is executable code, not a credential backup or a verified installation.

Two maintained tools are integrated as additional tabs, not additional catalog apps:

- **Haiku Research:** one memory-only, bounded BIP-39 experiment and authenticated encrypted-file workflow, consolidated from the three identical branded replacements. Searches stop after 10,000 attempts / 5 seconds; cancellation discards late results. No automatic secret cookies/storage, guessed balance or default password. `.haikuvault` exports preserve the existing PBKDF2-SHA256/120,000/AES-256-GCM interoperability format; it is a legacy compatibility setting, not a modern-KDF or certification claim. The two documented legacy Zen/Haikuie authenticated file formats remain readable. Art tabs do not automatically consume the mnemonic typed into Workbench.
- **Banano Lab:** real legacy 32-byte hexadecimal seed/index derivation using Blake2b-256 and the Banano Ed25519-Blake2b variant, plus Banano address encoding/checksum. New random throwaway seed, exact account index, public address-card download and authenticated encrypted seed/index file export/import. New `.bananovault` files use fixed PBKDF2-SHA256/600,000, a random 16-byte salt, AES-256-GCM, random 12-byte IV and authenticated format header. Wrong passwords/damaged files never replace the session. No RPC, balance, signing, official MonKey art/rarity, proof-of-work or funds workflow. The imported fake-address generator is not used.

## Important boundaries

This is **research and public art, not a custody wallet**. The original Ensō forge derives mnemonic-shaped art from a **32-bit collectible ID**; a printed “128-bit entropy” representation is not 128 bits of unpredictable entropy. Its metadata/haiku exports are plaintext. A poetic filter also biases random mnemonic selection; remaining entropy is unmeasured. Never use these outputs or browser-generated test keys for funds.

Files are ordinary plaintext local storage, not an encrypted vault. Research/Banano secrets are not automatically written there; only explicit public-art/poem saves write into Files. Reloading or leaving the research/Banano tab loses unsaved memory-only state. JavaScript cannot guarantee erasure of immutable strings, browser memory or downloaded files.

The reviewed build removes external analytics/fonts and denies background connections with CSP. It retains the original app's layout, rendering engines and local tools, adds the existing strict Poetry repair, bounds public-art mining and repairs file operations. Package `provenance.json` records source and output hashes. The new Banano adapter uses exact installed `@noble/curves` and `@noble/hashes` 2.4.0, with independently generated official-upstream vectors; that custom composition is not claimed to fall within an independent library audit. The historical compiled libraries elsewhere in the original upload have **not** been silently relabeled as those new versions. `node tools/check-banano-reference.mjs --fetch` reproducibly downloads the independent pinned official reference into ignored cache, verifies its hashes before execution, and checks the six generated derivations plus two separate published address fixtures. The old SDK/CryptoJS callsites in the separate Recovery suite are not claimed migrated.

No CMVP certificate has been established for this app, the custom Banano composition, browser WebCrypto or the Android host used here. AES/EdDSA standards, passing vectors and upstream audits are not FIPS module validation. See repository `docs/research/creative-suite/crypto-module-review.md` for the certificate/version/environment review.

## Packaging and compatibility

`haiku-workbench.xdc` contains this whole suite. Cybervault embeds a complete copy of it, so the tools do not depend on a sibling catalog entry when offline. The old Zen Wallet/BIP-39 Haiku/Haikuie URLs and XDC names are explicitly labeled compatibility aliases; they are not three independently restored apps. Node/Chromium and Webxdc-stub evidence is not Android-device acceptance or a security audit.
