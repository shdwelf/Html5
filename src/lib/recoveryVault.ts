import {
  deriveAddresses,
  validateMnemonic,
  type HaikuWalletItem,
} from "./wallet";
import {
  decryptVaultFile,
  decryptVaultFileV2,
  decryptVaultFileV3,
  repairVaultFileV3Parity,
  VAULT_FILE_MAGIC,
  VAULT_FILE_V2_MAGIC,
  VAULT_FILE_V3_MAGIC,
  VAULT_FILE_V3_PARITY_MAGIC,
} from "./vaultfile";
import {
  type RecoveryAudioAttachment,
  validateRecoveryAudioAttachments,
  verifyRecoveryAudioAttachments,
} from "./recoveryAudio";

export const RECOVERY_SCHEMA = "typed-recovery-vault/1";
export const RECOVERY_AUDIO_SCHEMA = "typed-recovery-vault/2";
export const MAX_RECOVERY_ITEMS = 128;
export const MAX_RECOVERY_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_RECOVERY_V3_ENVELOPE_BYTES = 64 * 1024 * 1024;
export const MAX_RECOVERY_V3_PARITY_TEXT_BYTES = 128 * 1024 * 1024;
export interface RecoveryPayload {
  schema: typeof RECOVERY_SCHEMA;
  items: HaikuWalletItem[];
}
export interface RecoveryAudioPayload {
  schema: typeof RECOVERY_AUDIO_SCHEMA;
  items: HaikuWalletItem[];
  audioAttachments: RecoveryAudioAttachment[];
}
export interface RecoveryFileContents {
  items: HaikuWalletItem[];
  audioAttachments: RecoveryAudioAttachment[];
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

/** Authenticated v1/v2/v3 payloads stay readable; no partial filter/merge. */
export function parseRecoveryFileContents(value: unknown): RecoveryFileContents {
  if (Array.isArray(value))
    return { items: validateRecoveryItems(value), audioAttachments: [] };
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(
      "Expected typed-recovery-vault/1 or /2, or a complete historical Recovery array.",
    );
  const row = value as Record<string, unknown>;
  const keys = Object.keys(row).sort().join(",");
  if (row.schema === RECOVERY_SCHEMA && keys === "items,schema")
    return { items: validateRecoveryItems(row.items), audioAttachments: [] };
  if (row.schema === RECOVERY_AUDIO_SCHEMA && keys === "audioAttachments,items,schema") {
    const items = validateRecoveryItems(row.items);
    const audioAttachments = validateRecoveryAudioAttachments(row.audioAttachments);
    return { items, audioAttachments };
  }
  throw new Error(
    "Expected typed-recovery-vault/1 or /2, or a complete historical Recovery array.",
  );
}

/** Item-only migration callers reject audio instead of silently dropping files. */
export function parseRecoveryPayload(value: unknown): HaikuWalletItem[] {
  const contents = parseRecoveryFileContents(value);
  if (contents.audioAttachments.length)
    throw new Error("This import path cannot discard audio attachments; use the v3 audio-aware importer.");
  return contents.items;
}

export function recoveryPayload(
  items: HaikuWalletItem[],
  audioAttachments: RecoveryAudioAttachment[] = [],
): RecoveryPayload | RecoveryAudioPayload {
  const validItems = validateRecoveryItems(items);
  const validAudio = validateRecoveryAudioAttachments(audioAttachments);
  if (validAudio.length)
    return { schema: RECOVERY_AUDIO_SCHEMA, items: validItems, audioAttachments: validAudio };
  return { schema: RECOVERY_SCHEMA, items: validItems };
}

export async function readRecoveryFileContents(
  source: string,
  password: string,
): Promise<RecoveryFileContents> {
  if (typeof source !== "string") throw new Error("Recovery file must be text.");
  const text = source.trim();
  let value: unknown;
  let version: 1 | 2 | 3;
  if (text.startsWith(VAULT_FILE_V3_PARITY_MAGIC)) {
    version = 3;
    if (text.length > MAX_RECOVERY_V3_PARITY_TEXT_BYTES)
      throw new Error("Vault v3 parity sidecar exceeds the 128 MiB import limit.");
    const envelope = repairVaultFileV3Parity(text);
    value = await decryptVaultFileV3(envelope, password);
  } else if (text.startsWith(VAULT_FILE_V3_MAGIC)) {
    version = 3;
    if (text.length > MAX_RECOVERY_V3_ENVELOPE_BYTES)
      throw new Error("Vault v3 envelope exceeds the 64 MiB import limit.");
    value = await decryptVaultFileV3(text, password);
  } else {
    if (text.length > MAX_RECOVERY_FILE_BYTES)
      throw new Error("Recovery file exceeds the 2 MiB size limit.");
    if (text.startsWith(VAULT_FILE_V2_MAGIC)) {
      version = 2;
      value = await decryptVaultFileV2(text, password);
    } else if (text.startsWith(VAULT_FILE_MAGIC)) {
      version = 1;
      value = decryptVaultFile(text, password);
    } else {
      throw new Error(
        "Expected an authenticated v1/v2/v3 vault or v3 parity sidecar. Old CryptoJS/TXT backups require the separate consented legacy importer.",
      );
    }
  }
  const contents = parseRecoveryFileContents(value);
  if (contents.audioAttachments.length && version !== 3)
    throw new Error("Audio attachments require the authenticated v3 envelope and parity sidecar.");
  if (contents.audioAttachments.length)
    await verifyRecoveryAudioAttachments(contents.audioAttachments);
  return contents;
}

/** Compatibility item-only API refuses attachment payloads rather than losing them. */
export async function readRecoveryFile(
  source: string,
  password: string,
): Promise<HaikuWalletItem[]> {
  const contents = await readRecoveryFileContents(source, password);
  if (contents.audioAttachments.length)
    throw new Error("This import path cannot discard audio attachments; use readRecoveryFileContents.");
  return contents.items;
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
