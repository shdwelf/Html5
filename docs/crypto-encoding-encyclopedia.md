# Cryptography, Encoding, and Error-Correction Encyclopedia

A deep-dive reference for the techniques that appear across this repository's
backlog applications. It is an educational survey, not a substitute for a
current cryptographic standard, a security audit, or professional advice.
Algorithms age — always check the *status* column and a live authority
(NIST, IETF RFCs, academic literature) before relying on anything here.

Repo anchors referenced throughout (all real, on disk):

- `apps/Cipher-Machines-and-Cryptology-Suite-*.html` — classical + machine
  ciphers (restored locally as `cipher-suite`).
- `apps/cryptofountain-bbs.html` — fountain/Raptor/erasure-code P2P microblog.
- `apps/cybervault-1781736948866.html` — AES-GCM vault with homomorphic notes.
- `apps/bip39-standalone.html`, `bip39-haiku-workbench-*.html` — BIP-39 seeds.
- `tools/recovery-review/` — the Recovery vault migration (AES-GCM, BIP32/39,
  secp256k1, legacy CryptoJS CBC/MD5 read-only import).
- `tools/utility-restoration/kryptos-runtime.mjs` — the Kryptos utility's
  Vigenère/Caesar/transposition/Playfair simulator.
- `tools/epub2gpub.py` — Gempub (gpub) converter, unrelated to crypto but part
  of the same offline-format family.

---

## 0. Orientation: the four families people constantly conflate

| Family | Goal | Reversible? | Needs a key? | Examples |
| --- | --- | --- | --- | --- |
| **Encryption** | Confidentiality | Yes (decryption) | Yes | AES-GCM, RSA-OAEP, ChaCha20-Poly1305 |
| **Hashing** | Integrity / fingerprint | No (one-way) | No (except HMAC/KDF) | SHA-256, SHA-3, BLAKE2, Argon2 |
| **Encoding** | Representation / transport | Yes (decode) | No — **not security** | Base64, hex, Base58, Bech32, UTF-8 |
| **Error/erasure correction** | Recover from loss/corruption | Yes (reconstruct) | No | Reed–Solomon, LT, Raptor/RaptorQ, LDPC |

The single most common real-world vulnerability in this space is treating an
**encoding** (Base64) or a **hash** (MD5) as if it were **encryption**. Encoding
is a public, keyless, fully reversible transform; anyone can undo it. Several
backlog apps shipped exactly this bug (e.g. the ACME suite's "Base64 plaintext
mislabeled strong encryption").

---

## 1. Symmetric (secret-key) encryption

One shared key encrypts and decrypts. Fast; the hard part is key distribution.

### 1.1 Block ciphers

Operate on fixed-size blocks; paired with a *mode* (§1.3) to handle real data.

| Cipher | Block | Key sizes | Status | Notes |
| --- | --- | --- | --- | --- |
| **AES (Rijndael)** | 128 | 128/192/256 | ✅ Standard | FIPS-197 (2001). 10/12/14 rounds. The default everywhere; AES-NI hardware instructions make it near-free. |
| **DES** | 64 | 56 | ❌ Broken | 1977. 56-bit key brute-forced (EFF Deep Crack, 1998). Never use. |
| **Triple-DES (3DES/TDEA)** | 64 | 112/168 | ⚠️ Deprecated | NIST withdrew it (2023/2024); Sweet64 small-block risk. Legacy only. |
| **Blowfish** | 64 | 32–448 | ⚠️ Legacy | Small 64-bit block (Sweet64). Succeeded by Twofish. |
| **Twofish** | 128 | ≤256 | ✅ (unused) | AES finalist. Fine but AES won. |
| **Serpent** | 128 | 128/192/256 | ✅ (unused) | AES finalist; conservative, slower in software. |
| **Camellia** | 128 | 128/192/256 | ✅ | AES-equivalent; used in some TLS/Japanese systems. |
| **SM4** | 128 | 128 | ✅ | Chinese national standard (GB/T 32907). |

### 1.2 Stream ciphers

Generate a keystream XORed with the plaintext.

| Cipher | Status | Notes |
| --- | --- | --- |
| **ChaCha20** | ✅ | DJB design, 20 rounds, 256-bit key, fast in software (no AES hardware needed). |
| **RC4** | ❌ Broken | Biases (e.g. in WEP/TLS) led to deprecation (RFC 7465). Never use. |
| **Salsa20** | ✅ | ChaCha's predecessor; the eSTREAM winner family. |
| **One-time pad** | ✅* | Information-theoretically perfect (Shannon) *only if* the key is truly random, as long as the message, and never reused. Impractical; reuse is catastrophic. |

### 1.3 Modes of operation (how a block cipher encrypts >1 block)

| Mode | Confidentiality | Integrity | Verdict |
| --- | --- | --- | --- |
| **ECB** | leaks structure (the "ECB penguin") | none | ❌ never for data |
| **CBC** | ok w/ random IV | none — padding-oracle attacks (Vaudenay) | ⚠️ legacy; prefer AEAD |
| **CTR** | turns block→stream | none | ⚠️ needs separate MAC; nonce reuse fatal |
| **GCM** | ✅ | ✅ (GHASH) | ✅ AEAD standard; **nonce reuse is catastrophic** (leaks auth key) |
| **CCM** | ✅ | ✅ (CBC-MAC) | ✅ AEAD, embedded/802.11 |
| **XTS** | ✅ (tweakable) | none | ✅ disk/sector encryption only |
| **OCB** | ✅ | ✅ | ✅ fast AEAD (patent history slowed adoption) |
| **SIV / GCM-SIV** | ✅ | ✅ | ✅ nonce-*misuse-resistant* AEAD |

**AEAD** (Authenticated Encryption with Associated Data) bundles confidentiality
+ integrity and is the modern baseline: prefer **AES-GCM** or
**ChaCha20-Poly1305** (RFC 8439). The repo's Recovery migration moved off
CryptoJS **CBC/MD5** onto **AES-GCM** for exactly this reason.

---

## 2. Asymmetric (public-key) cryptography

A public key and a private key. Solves key distribution and enables signatures.

| Scheme | Basis | Use | Status |
| --- | --- | --- | --- |
| **RSA** | Integer factorization | Encrypt (OAEP), sign (PSS) | ✅ but large keys (≥2048); never textbook RSA |
| **Diffie–Hellman (DH)** | Discrete log (finite field) | Key exchange | ✅ classic; use ≥2048-bit groups |
| **ECDH** | Elliptic-curve discrete log | Key exchange | ✅ modern, small keys (X25519) |
| **ECDSA** | ECDLP | Signatures | ✅ (Bitcoin/Ethereum, TLS); fragile to bad nonces |
| **Ed25519 (EdDSA)** | Edwards-curve ECDLP | Signatures | ✅ deterministic nonces, fast, modern default |
| **DSA** | Discrete log | Signatures | ⚠️ legacy, superseded by ECDSA/EdDSA |
| **ElGamal** | Discrete log | Encryption | ✅; **multiplicatively homomorphic** (see §6) |
| **Paillier** | Composite residuosity | Encryption | ✅; **additively homomorphic** (see §6) |

Padding matters: RSA encryption uses **OAEP**, signatures use **PSS** (or
EdDSA). Raw/“textbook” RSA and PKCS#1 v1.5 encryption have real attacks
(Bleichenbacher).

---

## 3. Hash functions, MACs, and password KDFs

### 3.1 Cryptographic hashes (one-way fingerprints)

| Hash | Output | Status | Notes |
| --- | --- | --- | --- |
| **MD5** | 128 | ❌ Broken | Collisions since 2004 (Wang). Checksums only, never security. |
| **SHA-1** | 160 | ❌ Broken | Practical collision: SHAttered (2017). Deprecated. |
| **SHA-2 (224/256/384/512)** | 224–512 | ✅ | The workhorse (SHA-256 is everywhere). |
| **SHA-3 (Keccak)** | 224–512 | ✅ | Sponge construction; different design from SHA-2. |
| **BLAKE2 / BLAKE3** | ≤256/… | ✅ | Fast, modern, keyed modes built in. |

### 3.2 MACs and password hashing

- **HMAC** (RFC 2104): keyed hash for message authentication — SHA-256 + key.
- **HKDF**: key *derivation* from existing key material (extract-and-expand).
- Password/secret storage needs a **memory-hard KDF**, not a fast hash:
  - **Argon2** (2015 Password Hashing Competition winner) — preferred.
  - **scrypt**, **bcrypt** — acceptable legacy.
  - **PBKDF2** — standards-compliant but not memory-hard (weak vs. GPUs).

---

## 4. Classical & historical ciphers (educational)

These are broken by modern analysis but foundational and are what the Kryptos
simulator and Cipher Suite actually demonstrate.

- **Caesar / shift** — monoalphabetic rotation; trivially brute-forced (25 keys).
- **Monoalphabetic substitution** — defeated by frequency analysis.
- **Vigenère (polyalphabetic)** — defeated by Kasiski examination / index of
  coincidence once the key length is found. (Famously the cipher family behind
  the Kryptos K1/K2 panels; see the Kryptos utility.)
- **Transposition** — letters kept, order permuted; broken by anagramming.
- **Playfair** — digraph substitution (1854); better than single letters, still
  hand-breakable with enough text.
- **Enigma** — WWII rotor machine; broken at Bletchley Park (Turing et al.) via
  known-plaintext "cribs" and the Bombe. Proof that "complex" ≠ "secure".
- **One-time pad** — the only provably unbreakable cipher, and only under its
  strict conditions (§1.2).

---

## 5. Encoding schemes (representation, **not** security)

| Encoding | Alphabet/efficiency | Where used | Status |
| --- | --- | --- | --- |
| **Hex (Base16)** | 4 bits/char, 50% | Digests, byte dumps | ✅ |
| **Base64** | 6 bits/char, ~75% | MIME/email, PEM, data URIs | ✅ (URL-safe variant `-_`) |
| **Base32** | 5 bits/char | TOTP secrets, DNS-safe | ✅ |
| **Base58 / Base58Check** | drops `0 O I l` | Bitcoin addresses | ✅ |
| **Base85 / Ascii85 / Z85** | ~80% | Git, PDFs, ZeroMQ | ✅ |
| **Bech32 / Bech32m** | BIP-173 / BIP-350 | SegWit addresses, LN invoices | ✅ (adds checksum) |
| **PEM** | Base64 + `-----BEGIN…` | X.509 certs, keys | ✅ |
| **DER / BER** | ASN.1 binary TLV | Certificates, keys | ✅ |
| **Percent-encoding** | `%HH` | URLs/URIs | ✅ |
| **Quoted-printable** | `=HH` | Email | ✅ |
| **uuencode / yEnc** | legacy | Usenet | ⚠️ legacy |
| **Punycode** | `xn--…` | Internationalized domain names | ✅ |

**Rule:** encoding ≠ confidentiality ≠ integrity. If a design "encrypts" by
Base64-ing a password, it is not encrypted.

---

## 6. Error-correcting, erasure, fountain & recovery codes

The "recovery code" / "Raptor" family: add redundancy so data survives
loss or corruption. Orthogonal to secrecy — these protect *availability*.

### 6.1 Erasure codes (correct known-position losses)

- **Reed–Solomon (RS)** — 1960, finite-field (e.g. GF(2⁸)) polynomial codes.
  An `(n, k)` RS code is **MDS** (maximum-distance separable): any `k` of `n`
  symbols reconstruct the data, tolerating exactly `n−k` erasures. Used in CDs,
  DVDs, QR codes, DSL, RAID-6, PAR2, deep-space links.
- **MDS vs. non-MDS** — MDS is optimal storage overhead but decode cost grows;
  large-scale systems trade optimality for speed/repair locality.
- **LDPC (low-density parity-check)** — Gallager 1963; sparse bipartite graphs,
  iterative belief-propagation decoding. Near-Shannon-limit; in 5G, DVB, 10GBASE-T.
- **Locally repairable/recoverable codes (LRC)** — repair a failed symbol by
  reading only a few others (cutting repair bandwidth); deployed in cloud object
  stores (e.g. Azure LRC, Facebook's XORing Elephants work). This is the closest
  standard match for the colloquial "**LBR**" the request mentioned — see the
  honesty note in §6.5.

### 6.2 Fountain (rateless) codes — the Raptor/Luby family

Generate a *limitless* stream of encoded symbols from `k` source symbols; a
receiver that collects any `~k(1+ε)` of them decodes the whole. Ideal for
broadcast/erasure channels where you don't know which packets arrive. This is
exactly what `apps/cryptofountain-bbs.html` implements for its microblog sync.

- **LT codes (Luby Transform)** — Luby 2002, the first practical fountain code.
  Each encoded symbol is the XOR of `d` randomly chosen source symbols, with `d`
  drawn from a **degree distribution**:
  - *Ideal soliton* — clean theory, too fragile in practice.
  - *Robust soliton* — adds a spike so decoding ripple never stalls.
  Decoding is belief propagation ("peeling": find a degree-1 symbol, XOR it out,
  repeat).
- **Raptor codes** — Shokrollahi 2006. Concatenate a fast **precode** (e.g.
  LDPC) with an LT code; this repairs the fraction the LT stage misses and gives
  *linear-time* encode/decode. 
  - **R10 (RFC 5053)** and **RaptorQ (RFC 6330)** are the standardized IETF
    Raptor codes — used in multimedia broadcast/multicast and file delivery.
- **Online codes** and **Tornado codes** — related rateless/LDPC ancestors.
- **Raptor vs. Reed–Solomon**: RS is optimal (MDS) but O(k²)-ish to decode and
  fixed-rate; Raptor is rateless and linear-time with a tiny overhead ε — better
  for very large data and unknown-loss channels.

### 6.3 Recovery codes in the *security* sense (backup secrets)

A different meaning of "recovery code" — regaining access, not repairing bytes:

- **2FA backup codes** — one-time static codes stored offline for when a TOTP/
  hardware key is unavailable.
- **Shamir's Secret Sharing (SSS)** — split a secret into `n` shares, any `k`
  reconstruct it (polynomial over a finite field); the basis of "social recovery."
- **BIP-39** — the 12/24-word seed mnemonic: entropy → words (wordlist) →
  PBKDF2 stretch → master seed (the repo has `bip39-standalone.html`).
- **SLIP-39** — Shamir-split BIP-39-style seeds into share groups.
- **BIP-32** — hierarchical deterministic (HD) key derivation from one seed
  (used throughout the repo's Recovery wallet work).

### 6.4 Erasure coding in storage (practical)

RAID-5/6 (parity / RS), ZFS RAID-Z, PAR2 archive recovery sets, and cloud
object stores all apply these codes so a disk/block loss doesn't lose data.

### 6.5 Honesty note on "LBR"

"**LBR**" is **not** a standardized cipher, encoding, or widely-used code in the
public literature, and it does not appear in `cryptofountain-bbs.html`. The most
plausible intended topic, given the surrounding "raptor recovery code" phrasing,
is the **fountain/erasure/recovery-code family** above — possibly
**LRC (locally repairable/recoverable codes)** or simply **LT (Luby)**. This
encyclopedia covers that whole family rather than inventing a fake "LBR
algorithm." If you meant a specific product/acronym named LBR, tell me and I'll
research it directly rather than guess.

---

## 7. Homomorphic encryption (HE) — compute on ciphertext

HE lets a third party evaluate functions on encrypted data *without* decrypting
it. `apps/cybervault-…html` references the concept; here is the real taxonomy.

### 7.1 The spectrum

| Level | Operations allowed | Examples |
| --- | --- | --- |
| **Partially HE (PHE)** | One op, unlimited | RSA & ElGamal (×), Paillier (+) |
| **Somewhat HE (SHE)** | Both + and ×, but only a *few* times (noise budget) | early lattice schemes |
| **Leveled FHE** | Both, up to a fixed circuit *depth* | BGV, BFV, CKKS (no bootstrap) |
| **Fully HE (FHE)** | Arbitrary circuits (unbounded) | + **bootstrapping** |

### 7.2 History and the breakthrough

- 1978: Rivest, Adleman, Dertouzos pose the "privacy homomorphism" problem.
- 2009: **Craig Gentry** gives the first plausible FHE scheme (ideal lattices)
  plus the key idea of **bootstrapping** — homomorphically evaluating the
  scheme's *own decryption* to refresh a noisy ciphertext, resetting the noise
  budget and enabling unlimited operations.

### 7.3 The modern scheme generations

| Generation | Scheme | Plaintext type | Notes |
| --- | --- | --- | --- |
| 2nd | **BGV**, **BFV** | exact integers mod *t* | Leveled, RLWE-based, modulus switching for noise |
| 3rd | **GSW**, **FHEW**, **TFHE** | bits / boolean gates | Fast **programmable bootstrapping**, gate-by-gate |
| — | **CKKS** (2017) | approximate real/complex | Best for ML/analytics; results are approximate |

### 7.4 Security basis and post-quantum relevance

BGV/BFV/CKKS/TFHE rest on **(Ring-)Learning-With-Errors (RLWE)** — a lattice
problem believed hard even for quantum computers, so FHE is naturally
**post-quantum** (unlike RSA/ECC, which Shor's algorithm breaks).

### 7.5 Practical reality

- **Noise management**: every homomorphic op grows noise; too much → decryption
  failure. Leveled schemes plan depth; FHE bootstraps to reset.
- **Ciphertext expansion**: ciphertexts are far larger than plaintexts.
- **Performance**: orders of magnitude slower than plaintext compute (though
  SIMD "packing"/batching amortizes many slots per ciphertext).
- **Libraries**: Microsoft **SEAL**, IBM **HElib**, **OpenFHE** (ex-PALISADE),
  Zama **TFHE-rs**/**Concrete**, **Lattigo** (Go).
- **Use cases**: encrypted cloud compute, private ML inference, private set
  intersection, secure voting, confidential queries.

**Bottom line:** FHE is real and standardized-effort territory, but it is a
specialized tool — not a drop-in "encrypt everything, compute anywhere" switch.

---

## 8. Adjacent frontier topics (one-liners, for orientation)

- **Post-quantum cryptography (PQC)** — NIST 2024 standards: **ML-KEM**
  (Kyber, FIPS 203) for key establishment, **ML-DSA** (Dilithium, FIPS 204) and
  **SLH-DSA** (SPHINCS+, FIPS 205) for signatures. Lattice/hash based.
- **Zero-knowledge proofs** — prove a statement without revealing the witness:
  zk-SNARKs (small, trusted setup), zk-STARKs (transparent, larger), Bulletproofs.
- **Secure multi-party computation (MPC)** — joint computation on private inputs.
- **Oblivious transfer / PIR** — fetch without revealing *what* was fetched.
- **Key encapsulation (KEM)** — the modern way to do public-key "encryption"
  (encapsulate a symmetric key), e.g. ML-KEM, HPKE (RFC 9180).
- **Commitment schemes** — commit now, reveal/open later (hash-based, Pedersen).

---

## 9. Practical selection guide (safe defaults)

| Need | Reach for | Avoid |
| --- | --- | --- |
| Encrypt data at rest / in transit | AES-256-GCM or ChaCha20-Poly1305 (AEAD) | ECB, CBC without MAC, RC4, DES |
| Key exchange / signatures | X25519 / Ed25519; RSA-OAEP/PSS ≥2048 legacy | textbook RSA, DSA |
| Hash (integrity) | SHA-256 / SHA-3 / BLAKE2 | MD5, SHA-1 |
| Store passwords | Argon2id | any fast hash, PBKDF2 (GPU-weak) |
| Survive packet/disk loss | Reed–Solomon (small/optimal), RaptorQ (large/rateless) | re-inventing XOR schemes |
| Recover account access | BIP-39/SLIP-39, Shamir, 2FA backup codes | storing the raw secret in one place |
| Compute on encrypted data | FHE: BFV/CKKS (SEAL, OpenFHE), TFHE for boolean | assuming HE is free/fast |

---

## 10. Where this maps to the repo backlog

| Topic | App / tool | Restoration status |
| --- | --- | --- |
| Classical + machine ciphers | `Cipher-Machines-and-Cryptology-Suite` | `cipher-suite` restored locally (release-blocked) |
| Fountain/Raptor/erasure | `cryptofountain-bbs.html` | not yet restored (P2P/on-chain deps need review) |
| Vigenère/Caesar/Playfair sim | `kryptos-vrml` runtime | restored locally (release-blocked) |
| Homomorphic + AES-GCM vault | `cybervault-…html` | researched; Android/native gates open |
| BIP-39 seeds | `bip39-standalone.html`, haiku workbench | under Recovery migration review |
| AES-GCM + BIP32/secp256k1 | `tools/recovery-review/` | migrated locally (release-blocked) |

> This document is a survey and pointer map. It confers **no** security
> certification, rights clearance, or release approval on any application named
> here; all of those remain open gates in `docs/backlog/queue.json`.
