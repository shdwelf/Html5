import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  type HaikuWalletItem,
  mineOne,
  validateMnemonic,
  itemFromMnemonic,
} from "../lib/wallet";
import {
  encryptVaultFile,
  encryptVaultFileV2,
  encryptVaultFileV3,
  VAULT_FILE_V3_MAGIC,
  VAULT_FILE_V3_PARITY_MAGIC,
  downloadStandaloneDecryptor,
  requireVaultPassword,
} from "../lib/vaultfile";
import { download, downloadBlob } from "../lib/fileDownload";
import {
  MAX_RECOVERY_FILE_BYTES,
  MAX_RECOVERY_ITEMS,
  MAX_RECOVERY_V3_ENVELOPE_BYTES,
  MAX_RECOVERY_V3_PARITY_TEXT_BYTES,
  mergeRecoveryItems,
  parseRecoveryPayload,
  readRecoveryFileContents,
  type RecoveryFileContents,
  recoveryPayload,
  recoveryPlainText,
} from "../lib/recoveryVault";
import { createKotoSampleWav } from "../lib/kotoSample";
import {
  type RecoveryAudioAttachment,
  type RecoveryAudioProvenance,
  MAX_RECOVERY_AUDIO_ATTACHMENTS,
  MAX_RECOVERY_AUDIO_BYTES,
  encodeRecoveryAudioFile,
  mergeRecoveryAudioAttachments,
  recoveryAudioBytes,
  verifyRecoveryAudioAttachments,
} from "../lib/recoveryAudio";
import {
  decryptLegacyVault,
  readLegacyBrowserBackup,
  LEGACY_WARNING,
  type LegacyKeyMode,
} from "../lib/legacyVault";
import { drawEnso, decodeEnsoId } from "../lib/enso";
import { PipeInButton, PipeOutButton } from "../pipe/PipeButtons";
import { usePipe, usePipeReceiver } from "../pipe/PipeProvider";
import Collapsible from "../shell/Collapsible";

interface Props {
  ensoId: string;
}
function EnsoThumb({ ensoId }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const settings = decodeEnsoId(ensoId);
    if (settings && ref.current) drawEnso(ref.current, settings);
  }, [ensoId]);
  return (
    <canvas
      ref={ref}
      width={120}
      height={120}
      className="h-20 w-20 rounded-lg"
    />
  );
}

export default function HaikuWallet({ ensoId }: Props) {
  const [items, setItems] = useState<HaikuWalletItem[]>([]),
    itemsRef = useRef<HaikuWalletItem[]>([]);
  const [audioAttachments, setAudioAttachments] = useState<RecoveryAudioAttachment[]>([]),
    audioAttachmentsRef = useRef<RecoveryAudioAttachment[]>([]);
  const [audioPlaybackUrls, setAudioPlaybackUrls] = useState<Map<string, string>>(() => new Map());
  useEffect(() => {
    const urls = new Map<string, string>();
    if (typeof URL.createObjectURL === "function") {
      for (const attachment of audioAttachments) {
        let bytes: Uint8Array | undefined;
        try {
          bytes = recoveryAudioBytes(attachment);
          urls.set(attachment.id, URL.createObjectURL(new Blob([bytes.buffer as ArrayBuffer], { type: attachment.mediaType })));
        } catch {
          // Rendering remains safe if an imported media item cannot be previewed.
        } finally {
          bytes?.fill(0);
        }
      }
    }
    setAudioPlaybackUrls(urls);
    return () => { for (const url of urls.values()) URL.revokeObjectURL?.(url); };
  }, [audioAttachments]);
  const ensoIdRef = useRef(ensoId),
    previousEnso = useRef(ensoId);
  ensoIdRef.current = ensoId;
  const mounted = useRef(true),
    generation = useRef(0),
    cancel = useRef(false);
  const frame = useRef<number | null>(null),
    finishMine = useRef<((value: HaikuWalletItem | null) => void) | null>(null);
  const [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState("");
  const [legacyPassword, setLegacyPassword] = useState(""),
    [legacyKeyMode, setLegacyKeyMode] = useState<LegacyKeyMode>("password");
  const [legacyConsent, setLegacyConsent] = useState(false),
    [plainConsent, setPlainConsent] = useState(false);
  const [mnemonicInput, setMnemonicInput] = useState("");
  const [audioCreator, setAudioCreator] = useState(""),
    [audioSourceUrl, setAudioSourceUrl] = useState(""),
    [audioLicense, setAudioLicense] = useState("");
  const [count, setCount] = useState(1),
    [requireGrammar, setRequireGrammar] = useState(true),
    [grammarThreshold, setGrammarThreshold] = useState(70);
  const [mining, setMining] = useState(false),
    [progress, setProgress] = useState(0),
    [forged, setForged] = useState(0);
  const [imported, setImported] = useState<string | null>(null),
    [vaultMsg, setVaultMsg] = useState<string | null>(null),
    [v2Busy, setV2Busy] = useState(false);
  const vaultFileInput = useRef<HTMLInputElement>(null),
    legacyFileInput = useRef<HTMLInputElement>(null),
    audioFileInput = useRef<HTMLInputElement>(null);
  const { clearPipes } = usePipe();

  // One generation covers ALL async sources, not just changes to the Ensō ID.
  // Clear/Stop/new work/input changes cannot be undone by a late completion.
  function invalidate(updateUI = true): number {
    generation.current++;
    cancel.current = true;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    const finish = finishMine.current;
    finishMine.current = null;
    finish?.(null);
    if (updateUI && mounted.current) {
      setMining(false);
      setV2Busy(false);
    }
    return generation.current;
  }
  const alive = (epoch: number) =>
    mounted.current && epoch === generation.current;
  function replace(next: HaikuWalletItem[]): void {
    itemsRef.current = next;
    setItems(next);
  }
  function replaceAudioAttachments(next: RecoveryAudioAttachment[]): void {
    audioAttachmentsRef.current = next;
    setAudioAttachments(next);
  }
  function clearSession(
    message = "Session and pipe queue cleared. Existing browser backups and downloads are unchanged.",
  ): void {
    invalidate();
    replace([]);
    replaceAudioAttachments([]);
    setPassword("");
    setConfirmation("");
    setLegacyPassword("");
    setLegacyKeyMode("password");
    setLegacyConsent(false);
    setPlainConsent(false);
    setMnemonicInput("");
    setAudioCreator("");
    setAudioSourceUrl("");
    setAudioLicense("");
    setImported(null);
    setProgress(0);
    setForged(0);
    clearPipes();
    if (vaultFileInput.current) vaultFileInput.current.value = "";
    if (legacyFileInput.current) legacyFileInput.current.value = "";
    if (audioFileInput.current) audioFileInput.current.value = "";
    setVaultMsg(message);
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      invalidate(false);
    };
  }, []);
  useEffect(() => {
    if (previousEnso.current !== ensoId) {
      previousEnso.current = ensoId;
      clearSession(
        "Art ID changed; session cleared and pending operations cancelled. Art IDs are not passwords.",
      );
    }
  }, [ensoId]);

  function addMnemonic(phrase: string): void {
    invalidate();
    try {
      if (phrase.length > 512)
        throw new Error("Phrase exceeds the input limit.");
      const item = itemFromMnemonic(phrase, ensoId);
      if (!item)
        throw new Error(
          "A complete checksum-valid BIP-39 test phrase is required.",
        );
      if (itemsRef.current.some((row) => row.mnemonic === item.mnemonic)) {
        setVaultMsg("Phrase is already present in memory.");
        return;
      }
      if (itemsRef.current.length >= MAX_RECOVERY_ITEMS)
        throw new Error("The collection is limited to 128 records.");
      if (itemsRef.current.some((row) => row.id === item.id))
        throw new Error(
          "Random record ID collision; no record added. Retry with working secure randomness.",
        );
      replace([...itemsRef.current, item]);
      setMnemonicInput("");
      setVaultMsg("Phrase added to memory only. Do not use it for real funds.");
    } catch (error) {
      setVaultMsg(error instanceof Error ? error.message : "Phrase refused.");
    }
  }
  usePipeReceiver("wallet", (delivery) => {
    const phrase = delivery.content
      .replace(/\n+/gu, " ")
      .replace(/\s+/gu, " ")
      .trim();
    addMnemonic(phrase);
    setImported("Explicit pipe delivery processed; no browser persistence.");
  });

  function acceptIncoming(incoming: RecoveryFileContents, legacy: boolean): void {
    const before = itemsRef.current,
      beforeAudio = audioAttachmentsRef.current,
      next = mergeRecoveryItems(before, incoming.items),
      nextAudio = mergeRecoveryAudioAttachments(beforeAudio, incoming.audioAttachments);
    // Validate both collections before mutating either one.
    replace(next);
    replaceAudioAttachments(nextAudio);
    const addedAudio = nextAudio.length - beforeAudio.length;
    setVaultMsg(
      `${legacy ? "UNAUTHENTICATED legacy data validated" : "Authenticated file validated"}: ${next.length - before.length} new records imported; ${addedAudio} new audio attachments imported into memory. ${legacy ? "Review it and explicitly export a new GCM file with an independent password." : "No browser backup was written."}`,
    );
  }
  async function importFile(
    event: ChangeEvent<HTMLInputElement>,
    legacy: boolean,
  ): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const epoch = invalidate(),
      artId = ensoId;
    const pass = legacy ? legacyPassword : password,
      options = { consent: legacyConsent, keyMode: legacyKeyMode };
    setV2Busy(true);
    setVaultMsg("Reading the selected file locally…");
    try {
      if (legacy && !options.consent)
        throw new Error("Explicit legacy migration consent is required.");
      const prefix = await file
        .slice(0, VAULT_FILE_V3_PARITY_MAGIC.length)
        .text();
      if (!alive(epoch) || artId !== ensoIdRef.current) return;
      const maxFileBytes = legacy
        ? MAX_RECOVERY_FILE_BYTES
        : prefix.startsWith(VAULT_FILE_V3_PARITY_MAGIC)
          ? MAX_RECOVERY_V3_PARITY_TEXT_BYTES
          : prefix.startsWith(VAULT_FILE_V3_MAGIC)
            ? MAX_RECOVERY_V3_ENVELOPE_BYTES
            : MAX_RECOVERY_FILE_BYTES;
      if (file.size > maxFileBytes)
        throw new Error(
          `Recovery file exceeds the ${Math.floor(maxFileBytes / (1024 * 1024))} MiB size limit.`,
        );
      const source = await file.text();
      if (!alive(epoch) || artId !== ensoIdRef.current) return;
      const incoming: RecoveryFileContents = legacy
        ? {
            items: parseRecoveryPayload(decryptLegacyVault(source, pass, options)),
            audioAttachments: [],
          }
        : await readRecoveryFileContents(source, pass);
      if (!alive(epoch) || artId !== ensoIdRef.current) return;
      acceptIncoming(incoming, legacy);
    } catch (error) {
      if (alive(epoch))
        setVaultMsg(
          "Import refused; session unchanged: " +
            (error instanceof Error
              ? error.message
              : "invalid file or password"),
        );
    } finally {
      if (alive(epoch)) setV2Busy(false);
    }
  }
  function importBrowserBackup(source: "localStorage" | "cookie"): void {
    invalidate();
    try {
      acceptIncoming(
        {
          items: parseRecoveryPayload(
            decryptLegacyVault(
              readLegacyBrowserBackup(source, legacyConsent),
              legacyPassword,
              { consent: legacyConsent, keyMode: legacyKeyMode },
            ),
          ),
          audioAttachments: [],
        },
        true,
      );
    } catch (error) {
      setVaultMsg(
        "Legacy read refused; session unchanged: " +
          (error instanceof Error ? error.message : "unavailable backup"),
      );
    }
  }
  async function addAudioFiles(files: File[], overrideProvenance?: RecoveryAudioProvenance): Promise<void> {
    const epoch = invalidate();
    try {
      if (!files.length) return;
      if (files.length + audioAttachmentsRef.current.length > MAX_RECOVERY_AUDIO_ATTACHMENTS)
        throw new Error(`The session is limited to ${MAX_RECOVERY_AUDIO_ATTACHMENTS} audio attachments.`);
      const incomingBytes = files.reduce((sum, file) => sum + file.size, 0);
      const currentBytes = audioAttachmentsRef.current.reduce((sum, file) => sum + file.sizeBytes, 0);
      if (incomingBytes + currentBytes > MAX_RECOVERY_AUDIO_BYTES)
        throw new Error("Audio attachment session limit is 4 MiB total.");
      const provenance: RecoveryAudioProvenance = overrideProvenance ?? {
        ...(audioCreator.trim() ? { creator: audioCreator.trim() } : {}),
        ...(audioSourceUrl.trim() ? { sourceUrl: audioSourceUrl.trim() } : {}),
        ...(audioLicense.trim() ? { license: audioLicense.trim() } : {}),
      };
      setV2Busy(true);
      setVaultMsg("Reading audio files locally; contents are not uploaded or persisted…");
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      if (!alive(epoch)) return;
      const attachments = await Promise.all(
        files.map((file) => encodeRecoveryAudioFile(file, provenance)),
      );
      if (!alive(epoch)) return;
      const next = mergeRecoveryAudioAttachments(audioAttachmentsRef.current, attachments);
      replaceAudioAttachments(next);
      setVaultMsg(`${attachments.length} audio file(s) validated and held in session memory. Export them only with authenticated v3.`);
    } catch (error) {
      if (alive(epoch))
        setVaultMsg("Audio attachment refused; session unchanged: " +
          (error instanceof Error ? error.message : "invalid audio file"));
    } finally {
      if (alive(epoch)) setV2Busy(false);
    }
  }
  function onAudioFiles(event: ChangeEvent<HTMLInputElement>): void {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    void addAudioFiles(files);
  }
  function addKotoDemo(): void {
    let source: Uint8Array | undefined, copy: Uint8Array | undefined;
    try {
      source = createKotoSampleWav();
      copy = new Uint8Array(source.length);
      copy.set(source);
      const file = new File([copy.buffer as ArrayBuffer], "koto-style-vault-demo.wav", { type: "audio/wav" });
      void addAudioFiles([file], {
        creator: "Original procedural synthesis by the Html5 project",
        license: "MIT (repository); synthetic audio, no third-party recording",
      });
    } catch (error) {
      setVaultMsg("Could not create the local koto-style demo: " + (error instanceof Error ? error.message : "unavailable"));
    } finally {
      source?.fill(0);
      copy?.fill(0);
    }
  }
  function removeAudioAttachment(id: string): void {
    invalidate();
    replaceAudioAttachments(audioAttachmentsRef.current.filter((item) => item.id !== id));
    setVaultMsg("Audio attachment removed from session memory.");
  }
  function playAudioAttachment(attachment: RecoveryAudioAttachment): void {
    const player = document.getElementById(`recovery-audio-player-${attachment.id}`) as HTMLAudioElement | null;
    if (!player) { setVaultMsg("Audio preview is unavailable in this browser."); return; }
    void player.play().then(() => setVaultMsg("Playing local audio; nothing is uploaded or persisted.")).catch(() =>
      setVaultMsg("This browser could not decode the attached audio format."),
    );
  }
  function downloadAudioAttachment(attachment: RecoveryAudioAttachment): void {
    invalidate();
    let bytes: Uint8Array | undefined;
    try {
      bytes = recoveryAudioBytes(attachment);
      const copy = bytes.slice();
      try {
        downloadBlob(new Blob([copy.buffer as ArrayBuffer], { type: attachment.mediaType }), attachment.name, 60_000);
      } finally {
        copy.fill(0);
      }
      setVaultMsg("Plaintext audio download requested. The saved copy is outside the encrypted vault.");
    } catch (error) {
      setVaultMsg("Audio extraction refused: " + (error instanceof Error ? error.message : "invalid attachment"));
    } finally {
      bytes?.fill(0);
    }
  }
  function exportPassword(format: "txt" | "v1" | "v2" | "v3"): string {
    requireVaultPassword(password, true);
    const minimumLength = format === "v3" ? 16 : 12;
    if (
      password.length < minimumLength ||
      password === ensoId ||
      password !== confirmation
    )
      throw new Error(
        `New ${format} exports require a matching independent password of at least ${minimumLength} characters, not the public art ID.`,
      );
    return password;
  }
  async function exportEncrypted(format: "txt" | "v1" | "v2" | "v3"): Promise<void> {
    const epoch = invalidate();
    try {
      const pass = exportPassword(format);
      const itemSnapshot = itemsRef.current,
        audioSnapshot = audioAttachmentsRef.current;
      if (!itemSnapshot.length && !audioSnapshot.length)
        throw new Error("There are no records or audio attachments to export.");
      if (audioSnapshot.length && format !== "v3")
        throw new Error("Audio attachments are supported only by the v3 authenticated envelope and LT sidecar.");
      setV2Busy(true);
      setVaultMsg("Validating and encrypting the explicitly selected in-memory snapshot…");
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      if (!alive(epoch)) return;
      if (audioSnapshot.length) await verifyRecoveryAudioAttachments(audioSnapshot);
      if (!alive(epoch)) return;
      const payload = recoveryPayload(itemSnapshot, audioSnapshot);
      if (format === "v3") {
        const bundle = await encryptVaultFileV3(payload, pass, {
          compression: "auto",
        });
        if (!alive(epoch)) return;
        download(bundle.envelope, "haiku-vault-v3.haikuvault", "text/plain", 60_000);
        download(
          bundle.paritySidecar,
          "haiku-vault-v3.haikuvault-parity",
          "text/plain",
          60_000,
        );
        setVaultMsg(
          "Authenticated v3 envelope and separate LT parity sidecar downloads requested. Keep both files together; verify both saved files. No browser backup was written.",
        );
        return;
      }
      const text =
        format === "v2"
          ? await encryptVaultFileV2(payload, pass, { compression: "auto" })
          : encryptVaultFile(payload, pass);
      if (!alive(epoch)) return;
      download(
        text,
        format === "txt"
          ? "haiku-vault-gcm.txt"
          : `haiku-vault-${format}.haikuvault`,
        "text/plain",
      );
      setVaultMsg(
        `Authenticated ${format} download requested. Check the actual saved file; no browser backup was written.`,
      );
    } catch (error) {
      if (alive(epoch))
        setVaultMsg(
          "Export refused: " +
            (error instanceof Error ? error.message : "encryption failed"),
        );
    } finally {
      if (alive(epoch)) setV2Busy(false);
    }
  }
  function exportPlain(): void {
    invalidate();
    try {
      if (audioAttachmentsRef.current.length)
        throw new Error("Plaintext text export does not include audio attachments; use authenticated v3.");
      if (!plainConsent)
        throw new Error("Explicit plaintext export consent is required.");
      download(
        recoveryPlainText(itemsRef.current),
        "haiku-wallets-PLAINTEXT.txt",
        "text/plain",
      );
      setVaultMsg(
        "PLAINTEXT download requested. It reveals mnemonics; existing downloads cannot be recalled.",
      );
    } catch (error) {
      setVaultMsg(
        "Export refused: " +
          (error instanceof Error ? error.message : "invalid records"),
      );
    }
  }

  function exportDecryptor(): void {
    invalidate();
    try {
      downloadStandaloneDecryptor();
      setVaultMsg(
        "Blank v1-only offline decryptor download requested; it contains no vault/session data or password.",
      );
    } catch (error) {
      setVaultMsg(
        "Decryptor export refused: " +
          (error instanceof Error ? error.message : "download unavailable"),
      );
    }
  }

  function mineAsync(
    opts: Parameters<typeof mineOne>[0],
    epoch: number,
    deadline: number,
  ): Promise<HaikuWalletItem | null> {
    return new Promise((resolve, reject) => {
      let tries = 0;
      finishMine.current = resolve;
      const cleanup = () => {
        if (finishMine.current === resolve) {
          frame.current = null;
          finishMine.current = null;
        }
      };
      const finish = (value: HaikuWalletItem | null) => {
        cleanup();
        resolve(value);
      };
      const step = () => {
        if (!alive(epoch) || cancel.current || performance.now() >= deadline)
          return finish(null);
        try {
          const attempts = Math.min(64, opts.maxAttempts - tries);
          if (attempts <= 0) return finish(null);
          const result = mineOne({ ...opts, maxAttempts: attempts });
          tries += attempts;
          if (result || tries >= opts.maxAttempts) return finish(result);
          frame.current = requestAnimationFrame(step);
        } catch (error) {
          cleanup();
          reject(error);
        }
      };
      frame.current = requestAnimationFrame(step);
    });
  }
  async function forge(): Promise<void> {
    const epoch = invalidate(),
      artId = ensoId,
      deadline = performance.now() + 5000;
    if (!globalThis.crypto?.getRandomValues) {
      setVaultMsg("Secure randomness is unavailable; generation refused.");
      return;
    }
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      setVaultMsg("Choose an integer from 1 through 20.");
      return;
    }
    cancel.current = false;
    setMining(true);
    setProgress(0);
    setForged(0);
    let found = 0;
    try {
      for (
        let index = 0;
        index < count &&
        alive(epoch) &&
        !cancel.current &&
        performance.now() < deadline;
        index++
      ) {
        if (itemsRef.current.length >= MAX_RECOVERY_ITEMS) break;
        const item = await mineAsync(
          {
            ensoId: artId,
            requireGrammar,
            grammarThreshold,
            maxAttempts: 60000,
          },
          epoch,
          deadline,
        );
        if (!alive(epoch) || artId !== ensoIdRef.current) return;
        if (
          item &&
          !itemsRef.current.some(
            (row) => row.mnemonic === item.mnemonic || row.id === item.id,
          )
        ) {
          replace([...itemsRef.current, item]);
          found++;
          setForged(found);
        }
        setProgress(((index + 1) / count) * 100);
      }
      if (alive(epoch))
        setVaultMsg(
          `Bounded educational batch ended: ${found} records in memory; 5-second cooperative budget / 128 records. Filtering lowers mnemonic unpredictability; not for real funds.`,
        );
    } catch (error) {
      if (alive(epoch))
        setVaultMsg(
          "Generation refused: " +
            (error instanceof Error
              ? error.message
              : "secure generation failed"),
        );
    } finally {
      if (alive(epoch)) setMining(false);
    }
  }
  const remove = (id: string) => {
    invalidate();
    replace(itemsRef.current.filter((row) => row.id !== id));
  };
  const clearAll = () => clearSession();
  const onVaultFile = (event: ChangeEvent<HTMLInputElement>) => {
    void importFile(event, false);
  };
  return (
    <div
      className="space-y-6"
      data-recovery-root
      data-recovery-busy={v2Busy ? "true" : "false"}
    >
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        {/* Forge panel */}
        <Collapsible
          storageKey="bhw.wallet.forge"
          title="Forge Haiku Wallet"
          icon="⚒"
          className="h-fit"
        >
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              Educational BIP-39 phrase filtering and BIP-44 address derivation
              only. No signing, custody or minting. Poetic filtering reduces
              unpredictability. The Ensō ID is a public art label; no secret is
              automatically saved.
            </p>

            <label className="block text-xs">
              Add a checksum-valid test phrase to memory
              <textarea
                aria-label="Add test mnemonic"
                maxLength={512}
                rows={3}
                value={mnemonicInput}
                onChange={(event) => {
                  invalidate();
                  setMnemonicInput(event.target.value);
                }}
                className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 p-2 font-mono"
              />
            </label>
            <button
              data-recovery-add-phrase
              onClick={() => addMnemonic(mnemonicInput)}
              className="rounded border border-cyan-800 p-2 text-xs"
            >
              Add phrase to memory
            </button>
            <label className="flex items-center justify-between text-sm">
              <span>Mine at once</span>
              <input
                type="number"
                min={1}
                max={20}
                value={count}
                onChange={(e) => {
                  invalidate();
                  setCount(
                    Math.max(1, Math.min(20, Number(e.target.value) || 1)),
                  );
                }}
                className="w-20 rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
              />
            </label>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                aria-label="Require grammar for mining"
                checked={requireGrammar}
                onChange={(e) => {
                  invalidate();
                  setRequireGrammar(e.target.checked);
                }}
                className="accent-cyan-400"
              />
              Spell/grammar gate (skip awkward haiku)
            </label>
            {requireGrammar && (
              <label className="block text-xs text-zinc-400">
                Min readability score: {grammarThreshold}
                <input
                  type="range"
                  min={40}
                  max={95}
                  value={grammarThreshold}
                  onChange={(e) => {
                    invalidate();
                    setGrammarThreshold(+e.target.value);
                  }}
                  className="w-full accent-cyan-400"
                />
              </label>
            )}

            {!mining ? (
              <button
                onClick={forge}
                className="w-full rounded-lg bg-cyan-500 py-2.5 font-semibold text-zinc-950 hover:bg-cyan-400"
              >
                Forge {count > 1 ? `${count} wallets` : "wallet"}
              </button>
            ) : (
              <button
                onClick={() => {
                  invalidate();
                  setVaultMsg(
                    "Stopped. Pending mining and file results are cancelled.",
                  );
                }}
                className="w-full rounded-lg bg-rose-600 py-2.5 font-semibold hover:bg-rose-500"
              >
                Stop
              </button>
            )}

            {/* Forging animation */}
            {mining && (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-cyan-900/40 bg-cyan-950/20 p-4">
                <div className="relative h-24 w-24">
                  <div className="absolute inset-0 animate-spin rounded-full border-4 border-cyan-500/30 border-t-cyan-400" />
                  <div className="absolute inset-0 flex items-center justify-center text-3xl">
                    ⭕
                  </div>
                </div>
                <div className="text-sm text-cyan-300">
                  Forging ensō &amp; haiku… {forged}/{count}
                </div>
                <div className="h-2 w-full overflow-hidden rounded bg-zinc-800">
                  <div
                    className="h-full bg-cyan-400 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            <section
              className="space-y-3 rounded border border-cyan-900 p-3"
              aria-label="Recovery file exchange"
            >
              <p className="text-xs text-amber-300">
                Research/test phrases only. Records/passwords clear when you
                leave this tool. Pipe copies last only in this mounted suite;
                Clear empties both, and reload loses them. Nothing secret is
                automatically saved. An Ensō art ID is public metadata, NOT an
                encryption password. Filtering BIP-39 phrases for poetry reduces
                unpredictability; do not use these for real funds.
              </p>
              <section className="space-y-2 rounded border border-violet-900/70 bg-violet-950/10 p-3" aria-label="Encrypted audio attachments">
                <h3 className="text-sm font-semibold text-violet-200">Optional audio attachments — v3 only</h3>
                <p className="text-xs text-zinc-300">
                  Attachments are validated as WAV, MP3, FLAC, or audio Ogg (Vorbis/Opus), held in session memory only, and included only in the authenticated v3 envelope. Limit: 8 files and 4 MiB combined. Playback uses explicit local browser controls; nothing autoplays, uploads, or persists in browser storage. Download after decrypt is plaintext. v1/v2 and plaintext exports are disabled while attachments are present.
                </p>
                <label className="block text-xs">
                  Creator / credit (optional)
                  <input aria-label="Audio creator credit" value={audioCreator} maxLength={512} onChange={(event) => setAudioCreator(event.target.value)} className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 p-2" />
                </label>
                <label className="block text-xs">
                  Source URL (optional; HTTPS only)
                  <input aria-label="Audio source URL" type="url" value={audioSourceUrl} maxLength={2048} onChange={(event) => setAudioSourceUrl(event.target.value)} className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 p-2" />
                </label>
                <label className="block text-xs">
                  License / rights note (optional)
                  <input aria-label="Audio license note" value={audioLicense} maxLength={120} onChange={(event) => setAudioLicense(event.target.value)} className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 p-2" />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => audioFileInput.current?.click()} disabled={v2Busy || audioAttachments.length >= MAX_RECOVERY_AUDIO_ATTACHMENTS} className="rounded border border-violet-800 p-2 text-xs disabled:opacity-40">
                    Add local audio file(s)
                  </button>
                  <button type="button" data-recovery-koto-sample onClick={addKotoDemo} disabled={v2Busy || audioAttachments.length >= MAX_RECOVERY_AUDIO_ATTACHMENTS} className="rounded border border-cyan-800 p-2 text-xs disabled:opacity-40">
                    Add built-in koto-style demo
                  </button>
                </div>
                <p className="text-xs text-zinc-400">Original procedural plucked-string synthesis, not an acoustic recording. Clicking adds a short WAV to this session only; it does not autoplay or go into book content.</p>
                <input ref={audioFileInput} aria-label="Select local audio attachments" data-recovery-audio-import type="file" multiple accept=".wav,.mp3,.ogg,.oga,.flac,audio/wav,audio/mpeg,audio/ogg,audio/flac" className="hidden" onChange={onAudioFiles} />
                {audioAttachments.length > 0 && (
                  <ul className="space-y-2" aria-label="Attached audio files">
                    {audioAttachments.map((attachment) => (
                      <li key={attachment.id} data-recovery-audio={attachment.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-800 p-2 text-xs">
                        <span className="min-w-0 break-all">
                          <span className="font-medium">{attachment.name}</span> · {attachment.mediaType} · {Math.ceil(attachment.sizeBytes / 1024)} KiB
                          {(attachment.creator || attachment.license) && <span className="block text-zinc-400">{[attachment.creator, attachment.license].filter(Boolean).join(" · ")}</span>}
                          {attachment.sourceUrl && <span className="block break-all text-zinc-500">{attachment.sourceUrl}</span>}
                          {audioPlaybackUrls.get(attachment.id) && <audio id={`recovery-audio-player-${attachment.id}`} controls preload="metadata" data-recovery-audio-player={attachment.id} aria-label={`Play ${attachment.name}`} src={audioPlaybackUrls.get(attachment.id)} className="mt-2 block w-full max-w-md">This browser cannot play this audio format.</audio>}
                        </span>
                        <span className="flex gap-2">
                          {audioPlaybackUrls.get(attachment.id) && <button type="button" data-recovery-audio-play={attachment.id} onClick={() => playAudioAttachment(attachment)} className="rounded border border-cyan-800 p-1.5">Play</button>}
                          <button type="button" onClick={() => downloadAudioAttachment(attachment)} className="rounded border border-zinc-700 p-1.5">Download plaintext</button>
                          <button type="button" onClick={() => removeAudioAttachment(attachment.id)} className="rounded border border-rose-800 p-1.5 text-rose-300">Remove</button>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <label className="block text-xs">
                Vault password (explicit for imports; v1/v2 exports need 12+
                characters, v3 needs 16+)
                <input
                  aria-label="Vault password"
                  type="password"
                  autoComplete="off"
                  maxLength={1024}
                  value={password}
                  onChange={(event) => {
                    invalidate();
                    setPassword(event.target.value);
                  }}
                  className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 p-2"
                />
              </label>
              <label className="block text-xs">
                Confirm independent password for NEW exports
                <input
                  aria-label="Confirm vault password"
                  type="password"
                  autoComplete="off"
                  maxLength={1024}
                  value={confirmation}
                  onChange={(event) => {
                    invalidate();
                    setConfirmation(event.target.value);
                  }}
                  className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 p-2"
                />
              </label>
              <p className="text-[11px] text-zinc-400">
                New TXT and v1 files use the same interoperable
                PBKDF2-SHA256/120,000 + AES-256-GCM envelope. v2 retains
                authenticated framing and optional local 7z/LZMA2. New v3
                envelopes use PBKDF2-SHA256/600,000 + AES-256-GCM and require
                at least 16 password characters. v3 is separately versioned,
                with a separate systematic-LT sidecar over its encrypted text;
                save both files.
                Importing a parity sidecar reconstructs the envelope, checks its
                SHA-256 binding, then still requires the v3 password/GCM tag.
                No format/library security certification is implied. Import
                validates the entire bounded collection and re-derives addresses
                before changing this session.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  data-recovery-export="txt"
                  onClick={() => {
                    void exportEncrypted("txt");
                  }}
                  disabled={!items.length || audioAttachments.length > 0 || v2Busy}
                  className="rounded border border-cyan-800 p-2 text-xs disabled:opacity-40"
                >
                  Export GCM .txt
                </button>
                <button
                  data-recovery-export="v1"
                  onClick={() => {
                    void exportEncrypted("v1");
                  }}
                  disabled={!items.length || audioAttachments.length > 0 || v2Busy}
                  className="rounded border border-cyan-800 p-2 text-xs disabled:opacity-40"
                >
                  Export v1 .haikuvault
                </button>
                <button
                  data-recovery-export="v2"
                  onClick={() => {
                    void exportEncrypted("v2");
                  }}
                  disabled={!items.length || audioAttachments.length > 0 || v2Busy}
                  className="rounded border border-emerald-800 p-2 text-xs disabled:opacity-40"
                >
                  Export v2 .haikuvault
                </button>
                <button
                  data-recovery-export="v3"
                  onClick={() => {
                    void exportEncrypted("v3");
                  }}
                  disabled={(!items.length && !audioAttachments.length) || v2Busy}
                  className="rounded border border-violet-800 p-2 text-xs disabled:opacity-40"
                >
                  Export v3 + LT sidecar
                </button>
                <button
                  data-recovery-decryptor
                  onClick={exportDecryptor}
                  className="rounded border border-cyan-800 p-2 text-xs"
                  title="Blank offline v1-only reader, no embedded vault or password"
                >
                  Standalone decryptor ⬇
                </button>
                <button
                  onClick={() => vaultFileInput.current?.click()}
                  className="rounded border border-zinc-700 p-2 text-xs"
                >
                  Import v1/v2/v3 or v3 parity sidecar
                </button>
                <input
                  ref={vaultFileInput}
                  aria-label="Import authenticated vault"
                  data-recovery-import
                  type="file"
                  accept=".haikuvault,.haikuvault-parity,.txt,text/plain"
                  className="hidden"
                  onChange={onVaultFile}
                />
                <button
                  data-recovery-clear
                  onClick={clearAll}
                  className="rounded border border-rose-700 p-2 text-xs text-rose-300"
                >
                  Clear session &amp; pipe queue
                </button>
              </div>
              <label className="flex gap-2 text-xs text-amber-300">
                <input
                  type="checkbox"
                  aria-label="Consent to plaintext export"
                  checked={plainConsent}
                  onChange={(event) => {
                    invalidate();
                    setPlainConsent(event.target.checked);
                  }}
                />
                I understand that a PLAINTEXT export reveals mnemonics.
              </label>
              <button
                data-recovery-plaintext
                onClick={exportPlain}
                disabled={!items.length || !plainConsent || audioAttachments.length > 0 || v2Busy}
                className="rounded border border-amber-800 p-2 text-xs disabled:opacity-40"
              >
                Export PLAINTEXT .txt
              </button>
            </section>
            <details
              className="space-y-3 rounded border border-amber-900 p-3"
              data-recovery-legacy
            >
              <summary className="cursor-pointer text-sm text-amber-300">
                Read-only legacy backup migration
              </summary>
              <p className="text-xs text-amber-300">{LEGACY_WARNING}</p>
              <label className="flex gap-2 text-xs">
                <input
                  aria-label="Consent to unauthenticated legacy migration"
                  type="checkbox"
                  checked={legacyConsent}
                  onChange={(event) => {
                    invalidate();
                    setLegacyConsent(event.target.checked);
                  }}
                />
                I explicitly consent to read an unauthenticated old backup.
                Schema validation does not prove its authenticity.
              </label>
              <label className="block text-xs">
                Historical key mode
                <select
                  aria-label="Legacy key mode"
                  value={legacyKeyMode}
                  onChange={(event) => {
                    invalidate();
                    setLegacyKeyMode(event.target.value as LegacyKeyMode);
                  }}
                  className="m-1 max-w-full rounded bg-zinc-900 p-2"
                >
                  <option value="password">
                    Enter the original password / old Ensō ID
                  </option>
                  <option value="default-key">
                    Explicitly use the known old default key (INSECURE)
                  </option>
                  <option value="empty-password">
                    Explicitly use an old EMPTY passphrase (INSECURE)
                  </option>
                </select>
              </label>
              <label className="block text-xs">
                Original legacy password (used only in Enter mode)
                <input
                  aria-label="Legacy password"
                  type="password"
                  autoComplete="off"
                  maxLength={1024}
                  value={legacyPassword}
                  onChange={(event) => {
                    invalidate();
                    setLegacyPassword(event.target.value);
                  }}
                  className="mt-1 w-full rounded border border-zinc-700 bg-zinc-900 p-2"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => legacyFileInput.current?.click()}
                  disabled={!legacyConsent}
                  className="rounded border border-amber-800 p-2 text-xs disabled:opacity-40"
                >
                  Import old CryptoJS / encrypted TXT file
                </button>
                <input
                  ref={legacyFileInput}
                  aria-label="Import legacy backup"
                  data-recovery-import-legacy
                  type="file"
                  accept=".txt,.haikuvault,text/plain"
                  className="hidden"
                  disabled={!legacyConsent}
                  onChange={(event) => {
                    void importFile(event, true);
                  }}
                />
                <button
                  data-recovery-read-legacy="localStorage"
                  onClick={() => importBrowserBackup("localStorage")}
                  disabled={!legacyConsent}
                  className="rounded border border-amber-800 p-2 text-xs disabled:opacity-40"
                >
                  Read old localStorage backup (explicit)
                </button>
                <button
                  data-recovery-read-legacy="cookie"
                  onClick={() => importBrowserBackup("cookie")}
                  disabled={!legacyConsent}
                  className="rounded border border-amber-800 p-2 text-xs disabled:opacity-40"
                >
                  Read old cookie backup (explicit)
                </button>
              </div>
              <p className="text-[11px] text-zinc-400">
                No automatic reads, fallback key trials, new cookies/storage,
                destructive cleanup or automatic migration export. Old
                cookie/storage and old persisted pipe backups remain untouched;
                they may still contain sensitive data. Keep originals privately
                and review/remove them separately after verifying your new saved
                file.
              </p>
            </details>
            {v2Busy && (
              <p role="status">
                Reading/encrypting locally… Clear or change an input to cancel
                the pending result.
              </p>
            )}
            {vaultMsg && (
              <p
                data-recovery-status
                role="status"
                aria-live="polite"
                className="rounded border border-cyan-500/30 p-2 text-xs text-cyan-300"
              >
                {vaultMsg}
              </p>
            )}
            <p className="text-[11px] text-zinc-500">
              At most 128 records. v1/v2 imports remain limited to 2 MiB; v3
              envelope and parity-sidecar imports are separately capped at 64
              MiB and 128 MiB. Passwords are not written to cookies, Web Storage
              or IndexedDB. Clearing cannot erase files,
              clipboard copies, old backups or guarantee JavaScript memory
              zeroization. v1 and its decryptor work as standalone files. v2/v3
              LZMA2 imports need same-origin local codec assets (HTTP(S)); raw
              file contexts may block the module. See{" "}
              <a
                className="underline"
                href="./licenses/7z-wasm/THIRD_PARTY_NOTICES.md"
                target="_blank"
                rel="noreferrer"
              >
                codec notices
              </a>
              .
            </p>
          </div>
        </Collapsible>

        {/* Collection */}
        <Collapsible
          storageKey="bhw.wallet.collection"
          title={`Collection (${items.length})`}
          icon="📦"
          className="h-fit"
          right={
            <PipeInButton
              accepts={["mnemonic", "text"]}
              onReceive={(content) => addMnemonic(content)}
            />
          }
        >
          <div className="space-y-3">
            {imported && (
              <p className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-[11px] text-cyan-300">
                {imported}
              </p>
            )}
            {items.length === 0 && (
              <div className="rounded-xl border border-dashed border-zinc-800 p-10 text-center text-zinc-600">
                No records in memory. Add a synthetic test phrase or explicitly
                import a file.
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {items.map((w) => {
                const valid = validateMnemonic(w.mnemonic);
                return (
                  <div
                    key={w.id}
                    data-recovery-record={w.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4"
                  >
                    <div className="flex gap-3">
                      <EnsoThumb ensoId={w.ensoId} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs text-cyan-400">
                            {w.id}
                          </span>
                          <button
                            onClick={() => remove(w.id)}
                            className="text-xs text-rose-400 hover:text-rose-300"
                          >
                            delete
                          </button>
                        </div>
                        <div className="mt-1 space-y-0.5 font-serif text-sm italic text-zinc-200">
                          {w.lines.map((l, i) => (
                            <div key={i}>
                              {l}{" "}
                              <span className="not-italic text-[10px] text-zinc-600">
                                ({w.counts[i]})
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1 border-t border-zinc-800 pt-2 text-[11px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-zinc-500">BTC {w.path}</span>
                        <span className="truncate font-mono text-zinc-300">
                          {w.address}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Checksum</span>
                        <span
                          className={
                            valid ? "text-emerald-400" : "text-rose-400"
                          }
                        >
                          {valid ? "✓ valid BIP-39" : "✗ invalid"}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-500">Readability</span>
                        <span className="text-zinc-300">
                          {w.grammarScore}/100
                        </span>
                      </div>
                      <details className="mt-1">
                        <summary className="cursor-pointer text-zinc-500">
                          reveal mnemonic
                        </summary>
                        <code className="mt-1 block break-all rounded bg-zinc-950 p-2 text-cyan-200">
                          {w.mnemonic}
                        </code>
                      </details>
                      <div className="flex flex-wrap gap-1.5 pt-1.5">
                        <PipeOutButton
                          compact
                          draft={{
                            content: w.mnemonic,
                            contentType: "mnemonic",
                            sourceId: "wallet",
                            sourceName: "Haiku Wallet",
                            label: `${w.id} mnemonic`,
                          }}
                        />
                        <PipeOutButton
                          compact
                          draft={{
                            content: w.lines.filter(Boolean).join("\n"),
                            contentType: "haiku",
                            sourceId: "wallet",
                            sourceName: "Haiku Wallet",
                            label: `${w.id} haiku`,
                          }}
                        />
                        <PipeOutButton
                          compact
                          draft={{
                            content: w.address,
                            contentType: "address",
                            sourceId: "wallet",
                            sourceName: "Haiku Wallet",
                            label: `${w.id} address`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Collapsible>
      </div>
    </div>
  );
}
