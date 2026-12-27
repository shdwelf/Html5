import { StrictMode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "../tests/fixtures/recovery-legacy.json";
import {
  referenceLegacyEncrypt,
  referenceV1Decrypt,
  referenceV1Encrypt,
  referenceV2Encrypt,
} from "../tests/lib-recovery-reference.mjs";
import HaikuWallet from "../src/components/HaikuWallet";
import { PipeProvider, usePipe } from "../src/pipe/PipeProvider";
import { download, downloadBlob } from "../src/lib/fileDownload";
import * as vault from "../src/lib/vaultfile";
import * as wallet from "../src/lib/wallet";

// Only the download boundary is captured here; actual files/browser boot are
// mandatory in tests/recovery-wallet-browser.mjs. Cryptography is not mocked,
// except the separately labelled deferred-result race controls below.
vi.mock("../src/lib/fileDownload", () => ({ download: vi.fn(), downloadBlob: vi.fn() }));
const art = "PUBLIC-ART-ONLY",
  pass = fixture.gcm.password;
const rows = fixture.payload;
const status = () =>
  document.querySelector("[data-recovery-status]")?.textContent ?? "";
const records = () => document.querySelectorAll("[data-recovery-record]");
const field = (name: string) => screen.getByLabelText(name) as HTMLInputElement;
const encrypted = (version: "v1" | "v2", value: unknown) =>
  version === "v1"
    ? referenceV1Encrypt(value, pass)
    : referenceV2Encrypt(value, pass);
function input(name: string, value: string) {
  fireEvent.change(field(name), { target: { value } });
}
function add(index = 0) {
  input("Add test mnemonic", rows[index].mnemonic);
  fireEvent.click(screen.getByText("Add phrase to memory"));
}
function passwords(value = pass, confirm = value) {
  input("Vault password", value);
  input("Confirm vault password", confirm);
}
function fileInput(legacy = false) {
  return document.querySelector(
    legacy ? "[data-recovery-import-legacy]" : "[data-recovery-import]",
  ) as HTMLInputElement;
}
function fakeFile(text: string | Promise<string>, size?: number): File {
  const file = new File(
    [typeof text === "string" ? text : "pending synthetic"],
    "synthetic.txt",
    { type: "text/plain" },
  );
  Object.defineProperty(file, "text", { value: () => Promise.resolve(text) });
  if (size !== undefined) Object.defineProperty(file, "size", { value: size });
  return file;
}
function upload(file: File, legacy = false) {
  fireEvent.change(fileInput(legacy), { target: { files: [file] } });
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function harness(strict = false) {
  let api!: ReturnType<typeof usePipe>;
  function Probe() {
    api = usePipe();
    return null;
  }
  const tree = (show = true, ensoId = art) => (
    <PipeProvider initialTab="wallet">
      <Probe />
      {show && <HaikuWallet ensoId={ensoId} />}
    </PipeProvider>
  );
  const h = render(strict ? <StrictMode>{tree()}</StrictMode> : tree());
  return {
    ...h,
    get api() {
      return api;
    },
    show(show: boolean, ensoId = art) {
      h.rerender(
        strict ? (
          <StrictMode>{tree(show, ensoId)}</StrictMode>
        ) : (
          tree(show, ensoId)
        ),
      );
    },
  };
}

beforeEach(() => {
  localStorage.clear();
  vi.mocked(download).mockClear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("live typed Recovery component (not the archived default Gen2)", () => {
  it("does not restore or persist records/passwords/pipes and keeps historical backups intact", () => {
    localStorage.setItem("haiku_vault_v1", fixture.legacy[0].ciphertext);
    localStorage.setItem("bhw.pipes.v1", "synthetic old inbox");
    localStorage.setItem("bhw.pipeQueue.v1", "synthetic old queue");
    const read = vi.spyOn(Storage.prototype, "getItem"),
      write = vi.spyOn(Storage.prototype, "setItem"),
      remove = vi.spyOn(Storage.prototype, "removeItem"),
      clear = vi.spyOn(Storage.prototype, "clear");
    const cookie = vi.spyOn(document, "cookie", "get"),
      cookieWrite = vi.spyOn(document, "cookie", "set");
    const h = harness(true);
    expect(records()).toHaveLength(0);
    add();
    passwords();
    expect(records()).toHaveLength(1);
    expect(read.mock.calls.map(([key]) => key)).toEqual(
      expect.arrayContaining(["bhw.wallet.forge", "bhw.wallet.collection"]),
    );
    expect(
      read.mock.calls.every(
        ([key]) =>
          key === "bhw.wallet.forge" || key === "bhw.wallet.collection",
      ),
    ).toBe(true);
    expect(
      write.mock.calls.every(
        ([key, value]) =>
          (key === "bhw.wallet.forge" || key === "bhw.wallet.collection") &&
          value === "true",
      ),
    ).toBe(true);
    expect(cookie).not.toHaveBeenCalled();
    expect(cookieWrite).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    h.show(false);
    h.show(true);
    expect(records()).toHaveLength(0);
    expect(field("Vault password").value).toBe("");
    read.mockRestore();
    expect(localStorage.getItem("haiku_vault_v1")).toBe(
      fixture.legacy[0].ciphertext,
    );
    expect(localStorage.getItem("bhw.pipes.v1")).toBe("synthetic old inbox");
    expect(localStorage.getItem("bhw.pipeQueue.v1")).toBe(
      "synthetic old queue",
    );
  });

  it("accepts same-session pipe delivery exactly once in StrictMode and Clear also empties queued secrets", () => {
    const h = harness(true);
    act(() =>
      h.api.sendToTool("wallet", {
        content: rows[0].mnemonic,
        contentType: "mnemonic",
        sourceId: "synthetic",
        sourceName: "Synthetic",
        label: "test only",
      }),
    );
    expect(records()).toHaveLength(1);
    expect(h.api.queue).toHaveLength(0);
    expect(h.api.pipes).toHaveLength(1);
    act(() =>
      h.api.sendToTool("not-mounted", {
        content: rows[1].mnemonic,
        contentType: "mnemonic",
        sourceId: "synthetic",
        sourceName: "Synthetic",
        label: "queued test",
      }),
    );
    passwords();
    input("Legacy password", "synthetic old password");
    fireEvent.click(field("Consent to unauthenticated legacy migration"));
    fireEvent.click(field("Consent to plaintext export"));
    fireEvent.click(screen.getByText("Clear session & pipe queue"));
    expect(records()).toHaveLength(0);
    expect(h.api.queue).toHaveLength(0);
    expect(h.api.pipes).toHaveLength(0);
    for (const name of [
      "Vault password",
      "Confirm vault password",
      "Legacy password",
      "Add test mnemonic",
    ])
      expect(field(name).value).toBe("");
    expect(field("Consent to unauthenticated legacy migration").checked).toBe(
      false,
    );
    expect(field("Consent to plaintext export").checked).toBe(false);
  });

  it("requires matching independent export passwords and explicit plaintext consent", async () => {
    harness();
    add();
    for (const [value, confirmation] of [
      ["", ""],
      ["short", "short"],
      ["default-vault-key", "default-vault-key"],
      [art, art],
      [pass, "different password"],
    ]) {
      passwords(value, confirmation);
      fireEvent.click(screen.getByText("Export GCM .txt"));
      expect(status()).toMatch(/Export refused/);
      expect(download).not.toHaveBeenCalled();
    }
    const plain = screen.getByText(
      "Export PLAINTEXT .txt",
    ) as HTMLButtonElement;
    expect(plain.disabled).toBe(true);
    fireEvent.click(field("Consent to plaintext export"));
    fireEvent.click(plain);
    expect(download).toHaveBeenCalledTimes(1);
    expect(vi.mocked(download).mock.calls[0][0]).toContain("PLAINTEXT");
    expect(vi.mocked(download).mock.calls[0][0]).toContain(rows[0].mnemonic);
    vi.mocked(download).mockClear();
    passwords();
    fireEvent.click(screen.getByText("Export GCM .txt"));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    const [text, name] = vi.mocked(download).mock.calls[0];
    expect(name).toBe("haiku-vault-gcm.txt");
    const payload = referenceV1Decrypt(text, pass);
    expect(payload.schema).toBe("typed-recovery-vault/1");
    expect(payload.items[0].mnemonic).toBe(rows[0].mnemonic);
    expect(payload.items[0].address).toBe(rows[0].address);
  });

  it("exports a distinct v3 envelope plus LT sidecar and can import from the sidecar", async () => {
    harness();
    add();
    passwords("short-pass-12");
    fireEvent.click(screen.getByText("Export v3 + LT sidecar"));
    await waitFor(() => expect(status()).toMatch(/at least 16 characters/u));
    expect(download).not.toHaveBeenCalled();
    passwords();
    fireEvent.click(screen.getByText("Export v3 + LT sidecar"));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(2));
    const [envelope, envelopeName] = vi.mocked(download).mock.calls[0];
    const [sidecar, sidecarName] = vi.mocked(download).mock.calls[1];
    expect(envelope).toMatch(/^haiku-vault-v3\./);
    expect(envelopeName).toBe("haiku-vault-v3.haikuvault");
    expect(sidecar).toMatch(/^haiku-vault-v3-parity\./);
    expect(sidecarName).toBe("haiku-vault-v3.haikuvault-parity");
    expect(vi.mocked(download).mock.calls[0][3]).toBe(60_000);
    expect(vi.mocked(download).mock.calls[1][3]).toBe(60_000);

    fireEvent.click(screen.getByText("Clear session & pipe queue"));
    passwords();
    upload(fakeFile(sidecar));
    await waitFor(() => expect(records()).toHaveLength(1));
    expect(status()).toMatch(/records imported/);
  });

  it("adds the original koto-style WAV as a playable memory-only attachment with honest synthetic provenance", async () => {
    const NativeURL = globalThis.URL;
    vi.stubGlobal("URL", class extends NativeURL {
      static createObjectURL = vi.fn(() => "blob:koto-test");
      static revokeObjectURL = vi.fn();
    });
    harness();
    fireEvent.click(screen.getByRole("button", { name: "Add built-in koto-style demo" }));
    await waitFor(() => expect(document.querySelectorAll("[data-recovery-audio]")).toHaveLength(1));
    await waitFor(() => expect(document.querySelector("audio[data-recovery-audio-player]")).not.toBeNull());
    expect(document.querySelector("[data-recovery-audio]")?.textContent).toContain("koto-style-vault-demo.wav");
    expect(document.querySelector("[data-recovery-audio]")?.textContent).toContain("Original procedural synthesis");
    expect(document.querySelector("[data-recovery-audio]")?.textContent).toContain("synthetic audio, no third-party recording");
    const player = document.querySelector("audio[data-recovery-audio-player]") as HTMLAudioElement | null;
    expect(player).not.toBeNull();
    expect(player?.controls).toBe(true);
    expect(player?.autoplay).toBe(false);
    expect(player?.src).toContain("blob:koto-test");
    expect(document.querySelector("[data-recovery-audio-play]")).not.toBeNull();
    expect((document.querySelector('[data-recovery-export="v1"]') as HTMLButtonElement).disabled).toBe(true);
    expect((document.querySelector('[data-recovery-export="v2"]') as HTMLButtonElement).disabled).toBe(true);
  });

  it("attaches local audio to v3 only, round-trips it through the parity import, and exposes explicit plaintext extraction", async () => {
    harness();
    input("Audio creator credit", "Torsodog");
    input("Audio source URL", "https://commons.wikimedia.org/wiki/File:Koto_performance.ogg");
    input("Audio license note", "CC BY 3.0");
    const bytes = new Uint8Array(96);
    bytes.set(new TextEncoder().encode("OggS"), 0);
    bytes.set(new TextEncoder().encode("OpusHead"), 28);
    bytes.set(new TextEncoder().encode("synthetic UI test bytes"), 48);
    const file = new File([bytes], "koto-test.ogg", { type: "audio/ogg" });
    fireEvent.change(screen.getByLabelText("Select local audio attachments"), {
      target: { files: [file] },
    });
    await waitFor(() => expect(document.querySelectorAll("[data-recovery-audio]")).toHaveLength(1));
    expect(status()).toMatch(/held in session memory/);
    for (const version of ["txt", "v1", "v2"] as const)
      expect((document.querySelector(`[data-recovery-export="${version}"]`) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByText("Export v3 + LT sidecar") as HTMLButtonElement).disabled).toBe(false);
    passwords();
    fireEvent.click(screen.getByText("Export v3 + LT sidecar"));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(2));
    const envelope = vi.mocked(download).mock.calls[0][0];
    const clearPayload = await vault.decryptVaultFileV3(envelope, pass) as {
      schema: string;
      items: unknown[];
      audioAttachments: Array<{ name: string; creator?: string; sourceUrl?: string; license?: string; dataBase64: string }>;
    };
    expect(clearPayload.schema).toBe("typed-recovery-vault/2");
    expect(clearPayload.items).toEqual([]);
    expect(clearPayload.audioAttachments[0]).toMatchObject({
      name: "koto-test.ogg",
      creator: "Torsodog",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Koto_performance.ogg",
      license: "CC BY 3.0",
    });
    expect(Buffer.from(clearPayload.audioAttachments[0].dataBase64, "base64")).toEqual(Buffer.from(bytes));
    const parity = vi.mocked(download).mock.calls[1][0];

    fireEvent.click(screen.getByText("Clear session & pipe queue"));
    expect(document.querySelectorAll("[data-recovery-audio]")).toHaveLength(0);
    passwords();
    upload(fakeFile(parity));
    await waitFor(() => expect(document.querySelectorAll("[data-recovery-audio]")).toHaveLength(1));
    expect(records()).toHaveLength(0);
    expect(status()).toMatch(/1 new audio attachments imported into memory/);
    fireEvent.click(screen.getByText("Download plaintext"));
    expect(downloadBlob).toHaveBeenCalledTimes(1);
    const [extracted, filename] = vi.mocked(downloadBlob).mock.calls[0];
    expect(filename).toBe("koto-test.ogg");
    expect(await extracted.arrayBuffer()).toEqual(bytes.buffer);
  });

  for (const version of ["v1", "v2"] as const) {
    it(`validates and merges historical-array ${version} imports, preserving state on all invalid inputs`, async () => {
      harness();
      add();
      passwords();
      upload(fakeFile(encrypted(version, [rows[1]])));
      await waitFor(() => expect(status()).toMatch(/1 new records imported/));
      expect(records()).toHaveLength(2);
      const original = [...records()].map((node) =>
        node.getAttribute("data-recovery-record"),
      );
      const corrupted = JSON.parse(JSON.stringify(rows));
      corrupted[1].address = rows[0].address;
      const cases = [
        fakeFile(encrypted(version, [rows[1]]) + "!"),
        fakeFile(encrypted(version, corrupted)),
        fakeFile(encrypted(version, { schema: "wrong", items: rows })),
        fakeFile("x", 2 * 1024 * 1024 + 1),
        fakeFile(
          version === "v1"
            ? referenceV1Encrypt(rows, "wrong password")
            : referenceV2Encrypt(rows, "wrong password"),
        ),
      ];
      for (const file of cases) {
        upload(file);
        await waitFor(() =>
          expect(status()).toMatch(/Import refused; session unchanged/),
        );
        expect(
          [...records()].map((node) =>
            node.getAttribute("data-recovery-record"),
          ),
        ).toEqual(original);
      }
      expect(download).not.toHaveBeenCalled();
    });
  }

  it("keeps legacy migration separate/consented, reads only the chosen old source and never auto-exports", async () => {
    localStorage.setItem("haiku_vault_v1", fixture.legacy[2].ciphertext);
    harness();
    add();
    const read = vi.spyOn(Storage.prototype, "getItem");
    expect(
      (
        screen.getByText(
          "Read old localStorage backup (explicit)",
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    passwords();
    upload(fakeFile(fixture.legacy[2].ciphertext));
    await waitFor(() =>
      expect(status()).toMatch(/separate consented legacy importer/),
    );
    expect(records()).toHaveLength(1);
    expect(read).not.toHaveBeenCalled();
    fireEvent.click(field("Consent to unauthenticated legacy migration"));
    input("Legacy key mode", "default-key");
    fireEvent.click(
      screen.getByText("Read old localStorage backup (explicit)"),
    );
    expect(status()).toMatch(
      /UNAUTHENTICATED legacy data validated: 1 new records/,
    );
    expect(records()).toHaveLength(2);
    expect(read).toHaveBeenCalledExactlyOnceWith("haiku_vault_v1");
    expect(download).not.toHaveBeenCalled();
    read.mockRestore();
    expect(localStorage.getItem("haiku_vault_v1")).toBe(
      fixture.legacy[2].ciphertext,
    );
  });

  it("rejects an entirely invalid legacy collection atomically and a wrong legacy password without fallback", async () => {
    harness();
    add();
    fireEvent.click(field("Consent to unauthenticated legacy migration"));
    input("Legacy password", "wrong original password");
    upload(fakeFile(fixture.legacy[0].ciphertext), true);
    await waitFor(() => expect(status()).toMatch(/could not be decoded/));
    expect(records()).toHaveLength(1);
    // A file can be decryptable CBC without being a valid Recovery collection.
    input("Legacy password", fixture.legacy[0].password);
    const invalid = JSON.parse(JSON.stringify(rows));
    invalid[1].address = rows[0].address;
    upload(
      fakeFile(referenceLegacyEncrypt(invalid, fixture.legacy[0].password)),
      true,
    );
    await waitFor(() => expect(status()).toMatch(/Address\/path mismatch/));
    expect(records()).toHaveLength(1);
    upload(fakeFile(fixture.legacy[0].ciphertext), true);
    await waitFor(() => expect(status()).toMatch(/UNAUTHENTICATED/));
    expect(records()).toHaveLength(2);
  });

  it("reports a standalone download failure without crashing or changing the collection", () => {
    harness();
    add();
    vi.mocked(download).mockImplementationOnce(() => {
      throw new Error("synthetic download unavailable");
    });
    fireEvent.click(screen.getByText("Standalone decryptor ⬇"));
    expect(status()).toMatch(
      /Decryptor export refused: synthetic download unavailable/,
    );
    expect(records()).toHaveLength(1);
  });

  it("downloads a blank v1-only decryptor, never rendered session HTML, ciphertext or password", () => {
    harness();
    add();
    passwords();
    fireEvent.click(screen.getByText("Standalone decryptor ⬇"));
    expect(download).toHaveBeenCalledTimes(1);
    const [html, name] = vi.mocked(download).mock.calls[0];
    expect(name).toBe("haiku-vault-decryptor.html");
    expect(html).toContain("v1 only");
    expect(html).not.toContain(rows[0].mnemonic);
    expect(html).not.toContain(pass);
    expect(html).not.toContain(art);
    expect(html).not.toContain("data-recovery-record");
  });
});

describe("generation/mounted guards at asynchronous UI boundaries", () => {
  for (const mode of [
    "clear",
    "unmount",
    "password",
    "art-change",
    "new-import",
    "restart-generation",
  ] as const) {
    it(`a late File.text completion cannot commit after ${mode}`, async () => {
      const h = harness();
      passwords();
      const pending = deferred<string>();
      upload(fakeFile(pending.promise));
      if (mode === "clear")
        fireEvent.click(screen.getByText("Clear session & pipe queue"));
      if (mode === "unmount") {
        h.show(false);
        h.show(true);
      }
      if (mode === "password")
        input("Vault password", "different explicit password");
      if (mode === "art-change") h.show(true, "DIFFERENT-PUBLIC-ART");
      if (mode === "new-import") {
        upload(fakeFile(referenceV1Encrypt([rows[1]], pass)));
        await waitFor(() => expect(records()).toHaveLength(1));
      }
      if (mode === "restart-generation") {
        // Scheduling boundary only: no fake key derivation or successful mining result.
        vi.spyOn(window, "requestAnimationFrame").mockReturnValue(777);
        fireEvent.click(screen.getByRole("button", { name: "Forge wallet" }));
      }
      await act(async () => {
        pending.resolve(referenceV1Encrypt([rows[0]], pass));
        await pending.promise;
      });
      expect(records()).toHaveLength(mode === "new-import" ? 1 : 0);
      if (mode === "new-import")
        expect(records()[0].textContent).toContain(rows[1].address);
      if (mode === "restart-generation")
        fireEvent.click(screen.getByText("Stop"));
      expect(download).not.toHaveBeenCalled();
    });
  }

  for (const mode of [
    "clear",
    "unmount",
    "password",
    "new-import",
    "restart-generation",
  ] as const) {
    it(`a deferred v2 encryption result cannot download after ${mode}`, async () => {
      const h = harness();
      add();
      passwords();
      const pending = deferred<string>(),
        encrypt = vi
          .spyOn(vault, "encryptVaultFileV2")
          .mockReturnValue(pending.promise);
      fireEvent.click(screen.getByText("Export v2 .haikuvault"));
      await waitFor(() => expect(encrypt).toHaveBeenCalledTimes(1));
      if (mode === "clear")
        fireEvent.click(screen.getByText("Clear session & pipe queue"));
      if (mode === "unmount") {
        h.show(false);
        h.show(true);
      }
      if (mode === "password") input("Vault password", "different password");
      if (mode === "new-import") {
        upload(fakeFile(referenceV1Encrypt([rows[1]], pass)));
        await waitFor(() => expect(records()).toHaveLength(2));
      }
      if (mode === "restart-generation") {
        vi.spyOn(window, "requestAnimationFrame").mockReturnValue(778);
        fireEvent.click(screen.getByRole("button", { name: "Forge wallet" }));
      }
      await act(async () => {
        pending.resolve("NEVER DOWNLOAD THIS STALE SYNTHETIC RESULT");
        await pending.promise;
      });
      expect(download).not.toHaveBeenCalled();
      if (mode === "restart-generation")
        fireEvent.click(screen.getByText("Stop"));
    });
  }

  it("does not let a stale/cleared animation frame repopulate state or disturb a restarted batch", async () => {
    harness();
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const mine = vi.spyOn(wallet, "mineOne").mockReturnValue({ ...rows[0] });
    fireEvent.click(screen.getByRole("button", { name: "Forge wallet" }));
    fireEvent.click(screen.getByText("Stop"));
    fireEvent.click(screen.getByRole("button", { name: "Forge wallet" }));
    await act(async () => {
      callbacks[0](0);
    });
    expect(records()).toHaveLength(0);
    expect(mine).not.toHaveBeenCalled();
    await act(async () => {
      callbacks[1](0);
    });
    expect(records()).toHaveLength(1);
    expect(mine).toHaveBeenCalledTimes(1);
    expect(mine.mock.calls[0][0].maxAttempts).toBe(64);
  });

  it("refuses generation with unavailable/throwing CSPRNG rather than reporting successful mining", async () => {
    harness();
    vi.stubGlobal("crypto", undefined);
    fireEvent.click(screen.getByRole("button", { name: "Forge wallet" }));
    expect(status()).toMatch(/Secure randomness is unavailable/);
    expect(records()).toHaveLength(0);
    vi.stubGlobal("crypto", {
      getRandomValues: () => {
        throw new Error("synthetic RNG denied");
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Forge wallet" }));
    await waitFor(() =>
      expect(status()).toMatch(/Generation refused: synthetic RNG denied/),
    );
    expect(records()).toHaveLength(0);
  });
});
