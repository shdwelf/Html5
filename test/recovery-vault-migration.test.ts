import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import fixture from "../tests/fixtures/recovery-legacy.json";
import {
  referenceAddress,
  referenceLegacyEncrypt,
  referenceV1Decrypt,
  referenceV1Encrypt,
  referenceV2Encrypt,
  referenceV2EncryptFrame,
} from "../tests/lib-recovery-reference.mjs";
import {
  decryptLegacyVault,
  LEGACY_MAX_FILE_BYTES,
  LEGACY_VAULT_STORE_KEY,
  readLegacyBrowserBackup,
  type LegacyKeyMode,
} from "../src/lib/legacyVault";
import {
  MAX_RECOVERY_FILE_BYTES,
  MAX_RECOVERY_ITEMS,
  mergeRecoveryItems,
  parseRecoveryPayload,
  readRecoveryFile,
  recoveryPayload,
  recoveryPlainText,
  validateRecoveryItems,
} from "../src/lib/recoveryVault";
import {
  decryptVaultFile,
  decryptVaultFileV2,
  encryptVaultFile,
  encryptVaultFileV2,
  encryptVaultFileV3,
  MAX_VAULT_JSON_BYTES,
  requireVaultPassword,
  standaloneDecryptorHtml,
  VAULT_FILE_MAGIC,
} from "../src/lib/vaultfile";
import {
  itemFromMnemonic,
  newMnemonic,
  validateMnemonic,
} from "../src/lib/wallet";
import { randomBytes } from "../src/lib/rngBytes";

const rows = fixture.payload;
const pass = fixture.gcm.password;
const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const options = (mode: string) => ({
  consent: true,
  keyMode: mode as LegacyKeyMode,
});
const oldHeader =
  "# Haiku Wallet vault — AES-256 encrypted. Decrypt with your Ensō ID / password.\n";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("read-only CryptoJS migration controls (unmodified 4.2.0 producer, independent Node consumer)", () => {
  for (const vector of fixture.legacy) {
    it(`decodes the complete ${vector.name} raw and original TXT backups without CryptoJS runtime`, () => {
      expect(referenceLegacyEncrypt(rows, vector.password)).toBe(
        vector.ciphertext,
      );
      expect(
        decryptLegacyVault(
          vector.ciphertext,
          vector.password,
          options(vector.keyMode),
        ),
      ).toEqual(rows);
      expect(
        parseRecoveryPayload(
          decryptLegacyVault(
            oldHeader.replace(/\n/gu, "\r\n") + vector.ciphertext,
            vector.password,
            options(vector.keyMode),
          ),
        ),
      ).toEqual(rows);
    });
  }

  it("requires consent and a single explicit key mode; never guesses a fallback", () => {
    const vector = fixture.legacy[2];
    expect(() =>
      decryptLegacyVault(vector.ciphertext, vector.password, {
        consent: false,
      }),
    ).toThrow(/consent/);
    expect(() =>
      decryptLegacyVault(vector.ciphertext, "", { consent: true }),
    ).toThrow(/explicitly select/);
    expect(() =>
      decryptLegacyVault(vector.ciphertext, "wrong password", {
        consent: true,
      }),
    ).toThrow(/could not be decoded/);
    expect(() =>
      decryptLegacyVault(vector.ciphertext, "", {
        consent: true,
        keyMode: "guess" as LegacyKeyMode,
      }),
    ).toThrow(/Unknown legacy key mode/);
    expect(() =>
      decryptLegacyVault(
        vector.ciphertext,
        "x".repeat(1025),
        options("default-key"),
      ),
    ).toThrow(/password length/);
  });

  it("refuses malformed/truncated/unsalted/noncanonical and oversized legacy inputs", () => {
    const raw = fixture.legacy[0].ciphertext;
    for (const input of [
      "",
      "Salted__",
      "YWJj",
      raw.slice(0, -4),
      raw.slice(0, -1) + "!",
      "# unknown header\n" + raw,
      Buffer.from("not an OpenSSL marker".repeat(3)).toString("base64"),
    ]) {
      expect(() =>
        decryptLegacyVault(
          input,
          fixture.legacy[0].password,
          options("password"),
        ),
      ).toThrow();
    }
    expect(() =>
      decryptLegacyVault(
        "A".repeat(LEGACY_MAX_FILE_BYTES + 1),
        "pw",
        options("password"),
      ),
    ).toThrow(/size limit/);
  });

  it("reads exactly the selected browser backup only with consent and never writes/deletes it", () => {
    const local = fixture.legacy[0].ciphertext,
      cookie = fixture.legacy[1].ciphertext;
    localStorage.setItem(LEGACY_VAULT_STORE_KEY, local);
    document.cookie = `${LEGACY_VAULT_STORE_KEY}=${encodeURIComponent(cookie)}; path=/`;
    const get = vi.spyOn(Storage.prototype, "getItem"),
      set = vi.spyOn(Storage.prototype, "setItem"),
      remove = vi.spyOn(Storage.prototype, "removeItem");
    const cookieGet = vi.spyOn(document, "cookie", "get"),
      cookieSet = vi.spyOn(document, "cookie", "set");
    expect(() => readLegacyBrowserBackup("localStorage", false)).toThrow(
      /consent/,
    );
    expect(() => readLegacyBrowserBackup("cookie", false)).toThrow(/consent/);
    expect(get).not.toHaveBeenCalled();
    expect(cookieGet).not.toHaveBeenCalled();
    expect(readLegacyBrowserBackup("localStorage", true)).toBe(local);
    expect(get).toHaveBeenCalledExactlyOnceWith(LEGACY_VAULT_STORE_KEY);
    expect(cookieGet).not.toHaveBeenCalled();
    get.mockClear();
    expect(readLegacyBrowserBackup("cookie", true)).toBe(cookie);
    expect(cookieGet).toHaveBeenCalledTimes(1);
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(cookieSet).not.toHaveBeenCalled();
  });

  it("refuses unavailable/missing/truncated selected stores, without trying another source", () => {
    localStorage.removeItem(LEGACY_VAULT_STORE_KEY);
    document.cookie = `${LEGACY_VAULT_STORE_KEY}=valid-looking-other-source; path=/`;
    const cookie = vi.spyOn(document, "cookie", "get");
    expect(() => readLegacyBrowserBackup("localStorage", true)).toThrow(
      /No backup/,
    );
    expect(cookie).not.toHaveBeenCalled();
    cookie.mockRestore();
    document.cookie = `${LEGACY_VAULT_STORE_KEY}=%E0%A4%A; path=/`;
    expect(() => readLegacyBrowserBackup("cookie", true)).toThrow(
      /malformed or truncated/,
    );
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("synthetic denied");
    });
    expect(() => readLegacyBrowserBackup("localStorage", true)).toThrow(
      /synthetic denied/,
    );
  });
});

describe("complete typed Recovery validation and atomic merge", () => {
  it("retains complete old arrays and new envelopes; independently re-derives both BTC controls", () => {
    expect(referenceAddress(rows[0].mnemonic)).toBe(
      "1LqBGSKuX5yYUonjxT5qGfpUsXKYYWeabA",
    );
    for (const row of rows)
      expect(referenceAddress(row.mnemonic, row.path)).toBe(row.address);
    expect(validateRecoveryItems(rows)).toEqual(rows);
    expect(parseRecoveryPayload(recoveryPayload(rows))).toEqual(rows);
    expect(parseRecoveryPayload(rows)).toEqual(rows);
    expect(validateRecoveryItems([])).toEqual([]);
    // The old Math.random().toString(36).slice(2, 8) can yield no suffix at 0.
    expect(validateRecoveryItems([{ ...rows[0], id: "HK" }])[0].id).toBe("HK");
  });

  it("does not mutate/partially filter the input or accept a forged address/path", () => {
    const source = copy(rows),
      before = copy(source);
    source[1].address = source[0].address;
    const corrupt = copy(source);
    expect(() => validateRecoveryItems(source)).toThrow(
      /Address\/path mismatch/,
    );
    expect(source).toEqual(corrupt);
    expect(validateRecoveryItems(before)).toEqual(rows);
    const moved = copy(rows);
    moved[1].path = "m/44'/0'/1'/0/0";
    expect(() => validateRecoveryItems(moved)).toThrow(
      /Address\/path mismatch/,
    );
  });

  it("rejects the entire collection for any malformed shape, field, bound, duplicate or mnemonic", () => {
    const mutations: Array<(row: Record<string, unknown>) => void> = [
      (row) => {
        delete row.ensoId;
      },
      (row) => {
        row.extra = true;
      },
      (row) => {
        row.id = "<img>";
      },
      (row) => {
        row.mnemonic = "abandon ability able";
      },
      (row) => {
        row.mnemonic = String(row.mnemonic).toUpperCase();
      },
      (row) => {
        row.mnemonic = "x".repeat(513);
      },
      (row) => {
        row.lines = [rows[0].mnemonic];
      },
      (row) => {
        row.lines = ["wrong", "", ""];
      },
      (row) => {
        row.counts = [5, 7];
      },
      (row) => {
        row.counts = [5, 7, -1];
      },
      (row) => {
        row.counts = [5, 7, 257];
      },
      (row) => {
        row.counts = [5.5, 7, 5];
      },
      (row) => {
        row.path = "m/44'/0'/0'/0/0/1";
      },
      (row) => {
        row.path = "m/44'/0'/999999'/0/0";
      },
      (row) => {
        row.ensoId = "x".repeat(129);
      },
      (row) => {
        row.ensoId = "bad\u0000art";
      },
      (row) => {
        row.address = "not an address";
      },
      (row) => {
        row.grammarScore = 101;
      },
      (row) => {
        row.grammarScore = 1.5;
      },
      (row) => {
        row.createdAt = -1;
      },
      (row) => {
        row.createdAt = Infinity;
      },
    ];
    for (const mutate of mutations) {
      const candidate = copy(rows);
      mutate(candidate[1] as Record<string, unknown>);
      expect(() => validateRecoveryItems(candidate)).toThrow(
        /Invalid Recovery record 2/,
      );
    }
    for (const value of [
      null,
      {},
      "array",
      [null],
      [rows[0], rows[0]],
      Array(MAX_RECOVERY_ITEMS + 1).fill(rows[0]),
    ]) {
      expect(() => validateRecoveryItems(value)).toThrow();
    }
    for (const value of [
      { items: rows },
      { schema: "typed-recovery-vault/2", items: rows },
      { schema: "typed-recovery-vault/1", items: rows, extra: true },
    ]) {
      expect(() => parseRecoveryPayload(value)).toThrow(/Expected typed/);
    }
  });

  it("merges validated unique phrases idempotently, refusing conflicts atomically", () => {
    const before = [copy(rows[0])],
      incoming = [copy(rows[1])];
    expect(mergeRecoveryItems(before, incoming)).toEqual([rows[1], rows[0]]);
    expect(mergeRecoveryItems(rows, rows)).toEqual(rows);
    incoming[0].id = rows[0].id;
    expect(() => mergeRecoveryItems(before, incoming)).toThrow(/conflicts/);
    expect(before).toEqual([rows[0]]);
    incoming[0].id = rows[1].id;
    incoming[0].address = "bad";
    expect(() => mergeRecoveryItems(before, incoming)).toThrow(
      /Invalid Recovery record/,
    );
    expect(before).toEqual([rows[0]]);
  });

  it("uses authenticated prefixed files only; legacy data is a separate explicit path", async () => {
    expect(referenceV1Encrypt(recoveryPayload(rows), pass)).toBe(
      fixture.gcm.v1,
    );
    expect(referenceV2Encrypt(recoveryPayload(rows), pass)).toBe(
      fixture.gcm.v2Raw,
    );
    expect(await readRecoveryFile(fixture.gcm.v1, pass)).toEqual(rows);
    expect(await readRecoveryFile(fixture.gcm.v2Raw, pass)).toEqual(rows);
    const v3 = await encryptVaultFileV3(recoveryPayload(rows), pass, {
      compression: "none",
      paritySeed: 20261117,
    });
    expect(await readRecoveryFile(v3.envelope, pass)).toEqual(rows);
    expect(await readRecoveryFile(v3.paritySidecar, pass)).toEqual(rows);
    expect(
      await readRecoveryFile(referenceV1Encrypt(rows, pass), pass),
    ).toEqual(rows);
    expect(
      await readRecoveryFile(referenceV2Encrypt(rows, pass), pass),
    ).toEqual(rows);
    for (const text of [
      fixture.legacy[0].ciphertext,
      fixture.gcm.v1.slice(VAULT_FILE_MAGIC.length),
      "[]",
      "",
    ]) {
      await expect(readRecoveryFile(text, pass)).rejects.toThrow(
        /authenticated v1\/v2/,
      );
    }
    await expect(
      readRecoveryFile("x".repeat(MAX_RECOVERY_FILE_BYTES + 1), pass),
    ).rejects.toThrow(/size limit/);
  }, 15_000);

  it("provides an explicitly labelled plaintext export without changing any records", () => {
    const text = recoveryPlainText(rows);
    expect(text).toMatch(/^# PLAINTEXT Recovery export — contains mnemonics/);
    for (const row of rows) {
      expect(text).toContain(row.mnemonic);
      expect(text).toContain(row.address);
    }
    expect(rows).toEqual(fixture.payload);
  });
});

describe("preserved v1/v2 authentication, canonical bytes and explicit-password policy", () => {
  it("reads independent Node v1 controls and independently decodes newly generated random v1 files", () => {
    expect(decryptVaultFile(fixture.gcm.v1, pass)).toEqual(
      recoveryPayload(rows),
    );
    expect(
      decryptVaultFile(fixture.gcm.v1.slice(VAULT_FILE_MAGIC.length), pass),
    ).toEqual(recoveryPayload(rows));
    const first = encryptVaultFile(rows, pass),
      second = encryptVaultFile(rows, pass);
    expect(first).not.toBe(second);
    expect(referenceV1Decrypt(first, pass)).toEqual(rows);
    expect(referenceV1Decrypt(second, pass)).toEqual(rows);
  });

  it("requires explicit bounded passwords and forbids the known old default for NEW encryption", async () => {
    for (const value of ["", " \t\n", "x".repeat(1025)]) {
      expect(() => requireVaultPassword(value)).toThrow(/explicit nonempty/);
      expect(() => encryptVaultFile({}, value)).toThrow(/explicit nonempty/);
      expect(() => decryptVaultFile(fixture.gcm.v1, value)).toThrow(
        /explicit nonempty/,
      );
      await expect(
        encryptVaultFileV2({}, value, { compression: "none" }),
      ).rejects.toThrow(/explicit nonempty/);
    }
    for (const value of ["default-vault-key", " DEFAULT-VAULT-KEY "]) {
      expect(() => encryptVaultFile({}, value)).toThrow(
        /known historical default/,
      );
      await expect(encryptVaultFileV2({}, value)).rejects.toThrow(
        /known historical default/,
      );
    }
    // Import compatibility is explicit, never a hidden fallback trial.
    expect(
      decryptVaultFile(
        referenceV1Encrypt(rows, "default-vault-key"),
        "default-vault-key",
      ),
    ).toEqual(rows);
    const exact = "  explicit password é 🌱  ";
    const blob = encryptVaultFile(rows, exact);
    expect(referenceV1Decrypt(blob, exact)).toEqual(rows);
    expect(() => decryptVaultFile(blob, exact.trim())).toThrow();
  });

  it("rejects noncanonical Base64, authenticated invalid UTF-8/JSON and oversized JSON/files", async () => {
    const body = fixture.gcm.v1.slice(VAULT_FILE_MAGIC.length);
    for (const text of [
      VAULT_FILE_MAGIC + body.slice(0, -1),
      VAULT_FILE_MAGIC + body.slice(0, 10) + "\n" + body.slice(10),
      VAULT_FILE_MAGIC + "AQ==",
    ]) {
      expect(() => decryptVaultFile(text, pass)).toThrow();
    }
    for (const bytes of [
      Buffer.from([0xff, 0xfe]),
      Buffer.from('{"broken":'),
    ]) {
      expect(() =>
        decryptVaultFile(referenceV1Encrypt(null, pass, bytes), pass),
      ).toThrow();
    }
    expect(() =>
      encryptVaultFile("x".repeat(MAX_VAULT_JSON_BYTES), pass),
    ).toThrow(/size limit/);
    expect(() => encryptVaultFile(undefined, pass)).toThrow(
      /JSON-serialisable/,
    );
    const oversized = "A".repeat(
      Math.ceil((29 + 16 + MAX_VAULT_JSON_BYTES) / 3) * 4 + 1,
    );
    expect(() => decryptVaultFile(VAULT_FILE_MAGIC + oversized, pass)).toThrow(
      /size limit/,
    );
    await expect(
      decryptVaultFileV2("haiku-vault-v2.AQ==", pass),
    ).rejects.toThrow(/too short/);
  });

  it("authenticates v2 before ever loading/instantiating a codec and bounds its authenticated frame", async () => {
    const instantiate = vi.spyOn(WebAssembly, "instantiate"),
      streaming = vi.spyOn(WebAssembly, "instantiateStreaming");
    await expect(
      decryptVaultFileV2(fixture.gcm.v2Raw, "incorrect password"),
    ).rejects.toThrow(/authentication failed/);
    const frame = Buffer.alloc(10);
    frame.set([0x48, 0x56, 0x32, 0]);
    frame.writeUInt32BE(1, 5);
    frame[9] = 48;
    for (const [codec, length, message] of [
      [255, 1, /Unsupported v2/],
      [0, 2, /length does not match/],
      [1, MAX_VAULT_JSON_BYTES + 1, /size limit/],
    ] as const) {
      frame[4] = codec;
      frame.writeUInt32BE(length, 5);
      await expect(
        decryptVaultFileV2(referenceV2EncryptFrame(frame, pass), pass),
      ).rejects.toThrow(message);
    }
    expect(instantiate).not.toHaveBeenCalled();
    expect(streaming).not.toHaveBeenCalled();
  });
});

describe("mandatory cryptographic randomness and standalone-page boundaries", () => {
  it("uses the supplied secure getRandomValues path with no Math.random fallback", () => {
    const secure = vi.fn((buffer: Uint8Array) => {
      buffer.fill(0);
      return buffer;
    });
    vi.stubGlobal("crypto", { getRandomValues: secure });
    const weak = vi.spyOn(Math, "random");
    expect(randomBytes(16)).toEqual(new Uint8Array(16));
    expect(newMnemonic(128)).toBe(rows[0].mnemonic);
    const item = itemFromMnemonic(rows[0].mnemonic, "PUBLIC-ART-ONLY")!;
    expect(item.id).toBe("HK0000000000000000");
    expect(validateMnemonic(item.mnemonic)).toBe(true);
    expect(secure).toHaveBeenCalled();
    expect(weak).not.toHaveBeenCalled();
  });

  it("fails closed when secure randomness is missing/throws, including record generation and encryption", async () => {
    vi.stubGlobal("crypto", undefined);
    expect(() => randomBytes(16)).toThrow(/Secure randomness/);
    expect(() => newMnemonic(128)).toThrow();
    // scure's derivation blinding can refuse before our record-ID RNG is reached.
    expect(() => itemFromMnemonic(rows[0].mnemonic, "PUBLIC-ART-ONLY")).toThrow(
      /Secure randomness|crypto\.getRandomValues/,
    );
    expect(() => encryptVaultFile(rows, pass)).toThrow(/Secure randomness/);
    await expect(
      encryptVaultFileV2(rows, pass, { compression: "none" }),
    ).rejects.toThrow(/Secure randomness/);
    vi.stubGlobal("crypto", {
      getRandomValues: () => {
        throw new Error("synthetic RNG refusal");
      },
    });
    expect(() => randomBytes(16)).toThrow(/synthetic RNG refusal/);
    for (const count of [0, -1, 1.5, NaN, Infinity, 65537])
      expect(() => randomBytes(count)).toThrow(RangeError);
  });

  it("hash-pins the exact self-contained serialized runtime and embeds ciphertext only", () => {
    const html = standaloneDecryptorHtml(fixture.gcm.v1),
      script = html.match(/<script>([\s\S]*?)<\/script>/u)![1];
    const digest = createHash("sha256").update(script).digest("base64");
    expect(html).toContain(`script-src 'sha256-${digest}'`);
    expect(html).toContain("connect-src 'none'");
    expect(html).toContain(fixture.gcm.v1);
    expect(html).not.toContain(rows[0].mnemonic);
    expect(html).not.toContain(pass);
    expect(script).not.toMatch(
      /default-vault-key|localStorage|sessionStorage|indexedDB|document\.cookie|outerHTML|innerHTML|fetch\s*\(/u,
    );
    for (const input of [
      "<script>alert(1)</script>",
      fixture.gcm.v2Raw,
      fixture.legacy[0].ciphertext,
      VAULT_FILE_MAGIC + "AQ==",
    ]) {
      expect(() => standaloneDecryptorHtml(input)).toThrow();
    }
  });
});
