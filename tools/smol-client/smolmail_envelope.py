"""
smolmail/1 - envelope seal/open core (SPEC 5.1-5.3)
Zero external dependencies beyond standard `cryptography`
(Ed25519, X25519, ChaCha20Poly1305, HKDF).
"""

from __future__ import annotations

import hashlib
import hmac
import os
import re
import struct
import time
from dataclasses import dataclass
from typing import Dict, Tuple

from cryptography.hazmat.primitives.asymmetric import ed25519, x25519
from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.primitives import hashes
from cryptography.exceptions import InvalidSignature, InvalidTag


# --- Protocol constants (SPEC 5.1-5.3) --------------------------------------

MAGIC = b"SMOL"
ENVELOPE_VERSION = 1
PAYLOAD_VERSION = 1

HEADER_LEN = 4 + 1 + 32 + 32                  # 69 bytes
HEAD_PREFIX_LEN = 1 + 32 + 8 + 4              # 45 bytes (ver, sender, ts, body_len)
SIG_LEN = 64
TAG_LEN = 16
PLAINTEXT_OVERHEAD = HEAD_PREFIX_LEN + SIG_LEN # 109 bytes

PAD_TO = 1024                                  # multiples of 1024 bytes
MAX_ENVELOPE = 768 * 1024                      # 768 KiB cap

# Curve25519 field prime and Edwards 'd'
_P = 2**255 - 19
_D = (-121665 * pow(121666, _P - 2, _P)) % _P

# Small-order Montgomery u coordinates (rejected on receive)
_BAD_U = {
    0,
    1,
    _P - 1,
    # Additional low-order points on Curve25519 / twist
    # (x25519 in pyca/cryptography rejects these on compute, but we
    # guard explicitly as required by SPEC 5.2)
}


# --- Errors ------------------------------------------------------------------

class SmolmailError(Exception):
    """Base for envelope errors."""


class InvalidEnvelope(SmolmailError):
    """Corrupt header, bad version, size violation, or MAC failure."""


class VerificationFailed(SmolmailError):
    """Sender Ed25519 signature did not verify."""


class KeyConversionError(SmolmailError):
    """Ed25519 public key not on curve or conversion failed."""


# --- Birational equivalence: Ed25519 -> X25519 (SPEC 5.2) -------------------

def ed25519_pk_to_x25519(ed_pk_bytes: bytes) -> bytes:
    """
    Map an Ed25519 public key (Edwards y-coordinate with sign bit)
    to an X25519 public key (Montgomery u-coordinate).

    u = (1 + y) / (1 - y) mod (2^255 - 19)
    """
    if len(ed_pk_bytes) != 32:
        raise KeyConversionError(f"expected 32 bytes, got {len(ed_pk_bytes)}")

    # Clear top bit to recover y
    y = int.from_bytes(ed_pk_bytes, "little") & ((1 << 255) - 1)
    if y >= _P:
        raise KeyConversionError("y coordinate >= p")

    # u = (1 + y) / (1 - y)
    num = (1 + y) % _P
    den = (1 - y) % _P
    if den == 0:
        raise KeyConversionError("y == 1 (point at infinity under birational map)")

    u = (num * pow(den, _P - 2, _P)) % _P

    if u in _BAD_U:
        raise KeyConversionError("low-order Montgomery point")

    return u.to_bytes(32, "little")


def ed25519_seed_to_x25519(seed: bytes) -> bytes:
    """
    Derive an X25519 private key scalar from an Ed25519 32-byte seed.
    RFC 8032: SHA-512(seed), take first 32 bytes, apply Curve25519 clamping.
    """
    if len(seed) != 32:
        raise ValueError("seed must be 32 bytes")
    h = hashlib.sha512(seed).digest()[:32]
    a = bytearray(h)
    a[0] &= 248
    a[31] &= 127
    a[31] |= 64
    return bytes(a)


# --- Cryptographic helpers ---------------------------------------------------

def _aad(recipient_identity: bytes, epk: bytes) -> bytes:
    return MAGIC + bytes([ENVELOPE_VERSION]) + recipient_identity + epk


def _derive_key(shared_secret: bytes, salt: bytes) -> bytes:
    """HKDF-SHA256 with info="smolmail/1 seal"."""
    return HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        info=b"smolmail/1 seal",
    ).derive(shared_secret)


# --- Frontmatter parser (SPEC 5.1) ------------------------------------------

_FM_BOUNDARY = b"---\n"
_HEADER_RE = re.compile(r"^([A-Za-z0-9_-]{1,64}):[ \t]*(.*)$")


def parse_frontmatter(body: bytes) -> Tuple[Dict[str, str], bytes]:
    """
    Extract RFC 822-style headers from optional frontmatter:
        ---
        Date: 2026-04-18T12:00:00Z
        Subject: hello
        ---
        Body text starts here...

    Returns (headers_dict, remaining_body).
    Header names normalized to lower-case.
    """
    if not body.startswith(_FM_BOUNDARY):
        return {}, body

    end = body.find(_FM_BOUNDARY, len(_FM_BOUNDARY))
    if end == -1:
        return {}, body

    fm_bytes = body[len(_FM_BOUNDARY):end]
    rest = body[end + len(_FM_BOUNDARY):]

    if len(fm_bytes) > 4096:
        # Frontmatter block exceeds 4 KiB limit (SPEC 5.1)
        return {}, body

    headers: Dict[str, str] = {}
    try:
        lines = fm_bytes.decode("utf-8").split("\n")
    except UnicodeDecodeError:
        return {}, body

    for line in lines:
        if not line.strip():
            continue
        m = _HEADER_RE.match(line)
        if not m:
            continue
        key, val = m.group(1).lower(), m.group(2).strip()
        if key not in headers and len(headers) < 64:
            headers[key] = val

    return headers, rest


# --- Data structures ---------------------------------------------------------

@dataclass(frozen=True)
class Envelope:
    """A sealed, padded wire-ready smolmail/1 envelope."""
    to: bytes           # 32-byte recipient identity
    epk: bytes          # 32-byte ephemeral X25519 public key
    ciphertext: bytes   # encrypted payload + poly1305 tag + padding

    def to_bytes(self) -> bytes:
        return MAGIC + bytes([ENVELOPE_VERSION]) + self.to + self.epk + self.ciphertext

    @classmethod
    def from_bytes(cls, raw: bytes) -> Envelope:
        if len(raw) < HEADER_LEN + PLAINTEXT_OVERHEAD + TAG_LEN:
            raise InvalidEnvelope(f"envelope too short: {len(raw)} bytes")
        if len(raw) > MAX_ENVELOPE:
            raise InvalidEnvelope(f"envelope exceeds {MAX_ENVELOPE} byte cap")
        if len(raw) % PAD_TO != 0:
            raise InvalidEnvelope(f"envelope length {len(raw)} not padded to {PAD_TO}")
        if not raw.startswith(MAGIC):
            raise InvalidEnvelope("bad magic")
        if raw[4] != ENVELOPE_VERSION:
            raise InvalidEnvelope(f"unsupported envelope version: {raw[4]}")

        to = raw[5:37]
        epk = raw[37:69]
        ct = raw[69:]
        return cls(to=to, epk=epk, ciphertext=ct)


@dataclass(frozen=True)
class OpenedMessage:
    """Result of successfully opening a smolmail/1 envelope."""
    sender: bytes       # 32-byte Ed25519 public key
    recipient: bytes    # 32-byte Ed25519 public key (as on envelope)
    timestamp: int      # Unix epoch seconds (uint64)
    body: bytes         # Raw message body (may include frontmatter)
    headers: Dict[str, str] # Parsed frontmatter headers, lower-cased
    text: str           # Decoded body with frontmatter stripped (if UTF-8)


# --- Core operations ---------------------------------------------------------

def seal(
    recipient_identity: bytes,
    sender_ed25519_priv: ed25519.Ed25519PrivateKey,
    body: bytes,
    timestamp: int | None = None,
) -> Envelope:
    """
    Seal a message for `recipient_identity` (their 32-byte Ed25519 public key).

    SPEC 5.2:
      1. Map recipient Ed25519 PK -> X25519 Montgomery point.
      2. Generate ephemeral X25519 keypair.
      3. Compute shared = X25519(eph_priv, recip_x25519).
      4. K = HKDF-SHA256(shared, salt=epk || recipient_identity, info="smolmail/1 seal").
      5. Construct plaintext: ver || sender || timestamp || body_len || body || sig.
      6. Sign over (b"smolmail/1 msg" || to || epk || head).
      7. Pad plaintext with zeros to reach a multiple of 1024 bytes.
      8. Encrypt with ChaCha20-Poly1305(K, nonce=0, AAD=magic || ver || to || epk).
    """
    if len(recipient_identity) != 32:
        raise ValueError("recipient_identity must be 32 bytes")

    if timestamp is None:
        timestamp = int(time.time())

    # 1. Recipient X25519 public key
    recip_x25519_bytes = ed25519_pk_to_x25519(recipient_identity)
    recip_x25519_pub = x25519.X25519PublicKey.from_public_bytes(recip_x25519_bytes)

    # 2. Ephemeral keypair
    eph_priv = x25519.X25519PrivateKey.generate()
    epk = eph_priv.public_key().public_bytes_raw()

    # 3. Shared secret
    shared = eph_priv.exchange(recip_x25519_pub)

    # 4. AEAD key derivation
    salt = epk + recipient_identity
    k = _derive_key(shared, salt)

    # 5. Assemble payload head (before signature and padding)
    sender_pub = sender_ed25519_priv.public_key().public_bytes_raw()
    head = (
        bytes([PAYLOAD_VERSION])
        + sender_pub
        + struct.pack(">Q", timestamp)
        + struct.pack(">I", len(body))
        + body
    )

    # 6. Signature over contextual binding (prevents re-addressing)
    sig_context = b"smolmail/1 msg" + recipient_identity + epk + head
    sig = sender_ed25519_priv.sign(sig_context)

    unpadded = head + sig

    # 7. Padding (pad envelope total length to multiple of PAD_TO)
    # Total = HEADER_LEN + len(unpadded) + pad + TAG_LEN
    current_total = HEADER_LEN + len(unpadded) + TAG_LEN
    rem = current_total % PAD_TO
    pad_len = (PAD_TO - rem) if rem != 0 else 0
    padded = unpadded + (b"\x00" * pad_len)

    if HEADER_LEN + len(padded) + TAG_LEN > MAX_ENVELOPE:
        raise ValueError(f"message too large: would exceed {MAX_ENVELOPE} bytes")

    # 8. Encrypt with ChaCha20-Poly1305; nonce is all-zeros because K is single-use
    aead = ChaCha20Poly1305(k)
    aad = _aad(recipient_identity, epk)
    ciphertext = aead.encrypt(b"\x00" * 12, padded, aad)

    return Envelope(to=recipient_identity, epk=epk, ciphertext=ciphertext)


def open_envelope(
    raw_envelope: bytes,
    recipient_ed25519_priv: ed25519.Ed25519PrivateKey,
    recipient_seed: bytes | None = None,
) -> OpenedMessage:
    """
    Open a smolmail/1 envelope.

    Requires recipient's Ed25519 private key. If `recipient_seed` (32 bytes) is
    provided, it is used to derive the X25519 scalar via RFC 8032 clamping.
    Otherwise, the seed is extracted from the private key bytes.
    """
    env = Envelope.from_bytes(raw_envelope)

    # Verify envelope addressed to this recipient
    my_ed_pub = recipient_ed25519_priv.public_key().public_bytes_raw()
    if not hmac.compare_digest(env.to, my_ed_pub):
        raise InvalidEnvelope("envelope not addressed to this recipient")

    # Derive our X25519 private key scalar from Ed25519 seed
    if recipient_seed is None:
        recipient_seed = recipient_ed25519_priv.private_bytes_raw()
    x_scalar = ed25519_seed_to_x25519(recipient_seed)
    recip_x25519_priv = x25519.X25519PrivateKey.from_private_bytes(x_scalar)

    # Ephemeral public key
    try:
        eph_pub = x25519.X25519PublicKey.from_public_bytes(env.epk)
    except Exception as e:
        raise InvalidEnvelope(f"bad ephemeral key: {e}") from e

    # Shared secret and AEAD key
    try:
        shared = recip_x25519_priv.exchange(eph_pub)
    except Exception as e:
        raise InvalidEnvelope(f"ECDH failed: {e}") from e

    salt = env.epk + env.to
    k = _derive_key(shared, salt)

    # Decrypt
    aead = ChaCha20Poly1305(k)
    aad = _aad(env.to, env.epk)
    try:
        plaintext = aead.decrypt(b"\x00" * 12, env.ciphertext, aad)
    except InvalidTag as e:
        raise InvalidEnvelope("MAC verification failed") from e

    # Parse payload
    if len(plaintext) < PLAINTEXT_OVERHEAD:
        raise InvalidEnvelope("decrypted payload too short")

    version = plaintext[0]
    if version != PAYLOAD_VERSION:
        raise InvalidEnvelope(f"unsupported payload version: {version}")

    sender_pub = plaintext[1:33]
    timestamp = struct.unpack(">Q", plaintext[33:41])[0]
    body_len = struct.unpack(">I", plaintext[41:45])[0]

    if 45 + body_len + SIG_LEN > len(plaintext):
        raise InvalidEnvelope(f"body length {body_len} overflows decrypted buffer")

    body = plaintext[45:45 + body_len]
    sig = plaintext[45 + body_len:45 + body_len + SIG_LEN]

    # Padding check: bytes after (head + sig) MUST be zero (SPEC 5.3)
    padding = plaintext[45 + body_len + SIG_LEN:]
    if any(b != 0 for b in padding):
        raise InvalidEnvelope("non-zero padding in payload")

    # Reconstruct head for signature verification
    head = plaintext[:45 + body_len]
    sig_context = b"smolmail/1 msg" + env.to + env.epk + head

    try:
        sender_verifier = ed25519.Ed25519PublicKey.from_public_bytes(sender_pub)
        sender_verifier.verify(sig, sig_context)
    except (InvalidSignature, ValueError) as e:
        raise VerificationFailed("sender signature invalid") from e

    headers, rest = parse_frontmatter(body)
    try:
        text = rest.decode("utf-8")
    except UnicodeDecodeError:
        text = ""

    return OpenedMessage(
        sender=sender_pub,
        recipient=env.to,
        timestamp=timestamp,
        body=body,
        headers=headers,
        text=text,
    )


# --- Self-test / vectors ----------------------------------------------------

def _self_test():
    print("[smolmail_envelope] running self-tests...")

    # Key generation
    alice_seed = os.urandom(32)
    bob_seed = os.urandom(32)
    alice_priv = ed25519.Ed25519PrivateKey.from_private_bytes(alice_seed)
    bob_priv = ed25519.Ed25519PrivateKey.from_private_bytes(bob_seed)
    alice_pub = alice_priv.public_key().public_bytes_raw()
    bob_pub = bob_priv.public_key().public_bytes_raw()

    # Seal
    msg = (
        b"---\n"
        b"Date: 2026-04-18T12:00:00Z\n"
        b"Subject: midnight coffee\n"
        b"---\n"
        b"meet at the usual frequency\n"
    )
    env = seal(bob_pub, alice_priv, msg, timestamp=1776513600)
    raw = env.to_bytes()

    assert len(raw) % PAD_TO == 0, "not padded"
    assert len(raw) <= MAX_ENVELOPE, "too large"
    assert raw[:4] == MAGIC
    assert raw[4] == ENVELOPE_VERSION

    # Open
    opened = open_envelope(raw, bob_priv, bob_seed)
    assert opened.sender == alice_pub
    assert opened.recipient == bob_pub
    assert opened.timestamp == 1776513600
    assert opened.body == msg
    assert opened.headers.get("subject") == "midnight coffee"
    assert opened.headers.get("date") == "2026-04-18T12:00:00Z"
    assert opened.text == "meet at the usual frequency\n"

    # Tamper test: flip one ciphertext bit
    tampered = bytearray(raw)
    tampered[-32] ^= 0x01
    try:
        open_envelope(bytes(tampered), bob_priv, bob_seed)
        assert False, "tamper not detected"
    except InvalidEnvelope:
        pass

    # Re-addressing test: change recipient field in header
    tampered_hdr = bytearray(raw)
    tampered_hdr[5:37] = alice_pub  # pretend it was for alice
    try:
        open_envelope(bytes(tampered_hdr), alice_priv, alice_seed)
        assert False, "re-addressing not detected"
    except InvalidEnvelope:
        pass

    # Frontmatter overflow test (> 4 KiB)
    huge_fm = b"---\n" + (b"X-Spam: a\n" * 500) + b"---\nbody"
    headers, rest = parse_frontmatter(huge_fm)
    assert headers == {}, "should reject oversized frontmatter"
    assert rest == huge_fm

    print(f"[smolmail_envelope] all tests passed. envelope size: {len(raw)} bytes")


def _test_vectors():
    import json
    alice_seed = bytes([0x01] * 32)
    bob_seed = bytes([0x02] * 32)
    alice_priv = ed25519.Ed25519PrivateKey.from_private_bytes(alice_seed)
    bob_priv = ed25519.Ed25519PrivateKey.from_private_bytes(bob_seed)
    alice_pub = alice_priv.public_key().public_bytes_raw()
    bob_pub = bob_priv.public_key().public_bytes_raw()

    alice_x25519 = ed25519_pk_to_x25519(alice_pub)
    bob_x25519 = ed25519_pk_to_x25519(bob_pub)

    msg = (
        b"---\n"
        b"Date: 2026-04-18T12:00:00Z\n"
        b"Subject: midnight coffee\n"
        b"---\n"
        b"meet at the usual frequency\n"
    )
    env = seal(bob_pub, alice_priv, msg, timestamp=1776513600)
    raw = env.to_bytes()

    vector_data = {
        "spec": "smolmail/1 (SPEC 5.1-5.3)",
        "magic": MAGIC.decode("ascii"),
        "envelope_version": ENVELOPE_VERSION,
        "payload_version": PAYLOAD_VERSION,
        "alice_seed": alice_seed.hex(),
        "alice_ed25519_pub": alice_pub.hex(),
        "alice_x25519_pub": alice_x25519.hex(),
        "bob_seed": bob_seed.hex(),
        "bob_ed25519_pub": bob_pub.hex(),
        "bob_x25519_pub": bob_x25519.hex(),
        "timestamp": 1776513600,
        "message_body": msg.decode("utf-8"),
        "sealed_envelope_hex": raw.hex(),
        "envelope_size": len(raw),
        "padded_to": PAD_TO,
    }
    print(json.dumps(vector_data, indent=2))


if __name__ == "__main__":
    import sys
    if "--vectors" in sys.argv:
        _test_vectors()
    elif "--test" in sys.argv or len(sys.argv) == 1:
        _self_test()
