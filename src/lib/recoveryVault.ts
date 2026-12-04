import {
  deriveAddresses,
  validateMnemonic,
  type HaikuWalletItem,
} from "./wallet";
import {
  decryptVaultFile,
  decryptVaultFileV2,
  VAULT_FILE_MAGIC,
  VAULT_FILE_V2_MAGIC,
} from "./vaultfile";

export const RECOVERY_SCHEMA = "typed-recovery-vault/1";
export const MAX_RECOVERY_ITEMS = 128;
export const MAX_RECOVERY_FILE_BYTES = 2 * 1024 * 1024;
export interface RecoveryPayload {
  schema: typeof RECOVERY_SCHEMA;
  items: HaikuWalletItem[];
}
const FIELDS =
  "address,counts,createdAt,ensoId,grammarScore,id,lines,mnemonic,path";

/** Strict, bounded and all-or-nothing. Imported addresses are independently re-derived. */
export function validateRecoveryItems(value: unknown): HaikuWalletItem[] {
  if (!Array.isArray(value) || value.length > MAX_RECOVERY_ITEMS)
    throw new Error("Expected an array of at most 128 Recovery records.");
  const ids = new Set<string>(),
    phrases = new Set<string>();
  const rows = value.map((entry: unknown, index) => {
    const bad = () =>
      new Error(
        `Invalid Recovery record ${index + 1}; no records were imported.`,
      );
    if (
      !entry ||
      typeof entry !== "object" ||
      Array.isArray(entry) ||
      Object.keys(entry).sort().join(",") !== FIELDS
    )
      throw bad();
    const row = entry as Record<string, unknown>;
    if (
      typeof row.id !== "string" ||
      !/^HK[A-Z0-9-]{0,64}$/u.test(row.id) ||
      ids.has(row.id)
    )
      throw bad();
    if (
      typeof row.mnemonic !== "string" ||
      row.mnemonic.length > 512 ||
      row.mnemonic !==
        row.mnemonic.trim().toLowerCase().replace(/\s+/gu, " ") ||
      !validateMnemonic(row.mnemonic) ||
      phrases.has(row.mnemonic)
    )
      throw bad();
    if (
      !Array.isArray(row.lines) ||
      row.lines.length !== 3 ||
      row.lines.some((line) => typeof line !== "string" || line.length > 512) ||
      row.lines.join(" ").trim().replace(/\s+/gu, " ") !== row.mnemonic
    )
      throw bad();
    // Syllable counts are historical heuristic annotations, not certified readings.
    if (
      !Array.isArray(row.counts) ||
      row.counts.length !== 3 ||
      row.counts.some((n) => !Number.isSafeInteger(n) || n < 0 || n > 256)
    )
      throw bad();
    if (
      typeof row.path !== "string" ||
      !/^m\/44'\/0'\/\d{1,5}'\/[01]\/\d{1,6}$/u.test(row.path)
    )
      throw bad();
    if (
      typeof row.address !== "string" ||
      !/^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/u.test(row.address)
    )
      throw bad();
    if (
      typeof row.ensoId !== "string" ||
      row.ensoId.length > 128 ||
      /[\u0000-\u001f\u007f]/u.test(row.ensoId)
    )
      throw bad();
    if (
      !Number.isSafeInteger(row.grammarScore) ||
      Number(row.grammarScore) < 0 ||
      Number(row.grammarScore) > 100 ||
      !Number.isSafeInteger(row.createdAt) ||
      Number(row.createdAt) < 0
    )
      throw bad();
    ids.add(row.id);
    phrases.add(row.mnemonic);
    return {
      id: row.id,
      mnemonic: row.mnemonic,
      lines: [...row.lines] as string[],
      counts: [...row.counts] as number[],
      address: row.address,
      path: row.path,
      ensoId: row.ensoId,
      grammarScore: Number(row.grammarScore),
      createdAt: Number(row.createdAt),
    };
  });
  // Do inexpensive complete-shape checks first; at most 128 BIP-32 derivations.
  for (let index = 0; index < rows.length; index++) {
    if (
      deriveAddresses(rows[index].mnemonic, { path: rows[index].path })
        .btcLegacy !== rows[index].address
    )
      throw new Error(
        `Address/path mismatch in Recovery record ${index + 1}; no records were imported.`,
      );
  }
  return rows;
}

/** Existing authenticated v1/v2 ARRAY payloads stay readable; no partial filter/merge. */
export function parseRecoveryPayload(value: unknown): HaikuWalletItem[] {
  if (Array.isArray(value)) return validateRecoveryItems(value);
  if (
    !value ||
    typeof value !== "object" ||
    Object.keys(value).sort().join(",") !== "items,schema" ||
    (value as RecoveryPayload).schema !== RECOVERY_SCHEMA
  )
    throw new Error(
      "Expected typed-recovery-vault/1 or a complete historical Recovery array.",
    );
  return validateRecoveryItems((value as RecoveryPayload).items);
}

export function recoveryPayload(items: HaikuWalletItem[]): RecoveryPayload {
  return { schema: RECOVERY_SCHEMA, items: validateRecoveryItems(items) };
}

export async function readRecoveryFile(
  source: string,
  password: string,
): Promise<HaikuWalletItem[]> {
  if (typeof source !== "string" || source.length > MAX_RECOVERY_FILE_BYTES)
    throw new Error("Recovery file exceeds the 2 MiB size limit.");
  const text = source.trim();
  const value = text.startsWith(VAULT_FILE_V2_MAGIC)
    ? await decryptVaultFileV2(text, password)
    : text.startsWith(VAULT_FILE_MAGIC)
      ? decryptVaultFile(text, password)
      : (() => {
          throw new Error(
            "Expected an authenticated v1/v2 vault. Old CryptoJS/TXT backups require the separate consented legacy importer.",
          );
        })();
  return parseRecoveryPayload(value);
}

export function mergeRecoveryItems(
  current: HaikuWalletItem[],
  incoming: HaikuWalletItem[],
): HaikuWalletItem[] {
  const before = validateRecoveryItems(current),
    next = validateRecoveryItems(incoming),
    phrases = new Set(before.map((row) => row.mnemonic)),
    ids = new Set(before.map((row) => row.id));
  const fresh: HaikuWalletItem[] = [];
  for (const row of next) {
    if (phrases.has(row.mnemonic)) continue;
    if (ids.has(row.id))
      throw new Error(
        "An imported ID conflicts with another phrase; session unchanged.",
      );
    ids.add(row.id);
    phrases.add(row.mnemonic);
    fresh.push(row);
  }
  if (before.length + fresh.length > MAX_RECOVERY_ITEMS)
    throw new Error(
      "Merged collection exceeds 128 records; session unchanged.",
    );
  return [...fresh, ...before];
}

export function recoveryPlainText(items: HaikuWalletItem[]): string {
  return (
    "# PLAINTEXT Recovery export — contains mnemonics. Never upload or share.\n\n" +
    validateRecoveryItems(items)
      .map(
        (row, index) =>
          `#${index + 1} id:${row.id} art-id:${row.ensoId}\n${row.lines.join("\n")}\n[${row.counts.join("-")}]\nmnemonic: ${row.mnemonic}\naddress (${row.path}): ${row.address}\n`,
      )
      .join("\n----------------------------------------\n")
  );
}
