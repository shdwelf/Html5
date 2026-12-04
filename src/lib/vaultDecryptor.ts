/** Native-WebCrypto runtime serialized into the generated v1-only recovery page. */
export function vaultDecryptorRuntime(config: {
  magic: string;
  iterations: number;
  maxBody: number;
  embedded: string | null;
}): void {
  const byId = (id: string) => document.getElementById(id)!;
  const fileInput = byId("file") as HTMLInputElement;
  const password = byId("pass") as HTMLInputElement;
  const out = byId("out") as HTMLTextAreaElement;
  const go = byId("go") as HTMLButtonElement;
  const save = byId("save") as HTMLButtonElement;
  let generation = 0,
    blob = config.embedded,
    plaintext: string | null = null;
  const status = (message: string, bad = false) => {
    byId("status").textContent = message;
    byId("status").className = bad ? "bad" : "ok";
  };
  function invalidate(): number {
    generation++;
    plaintext = null;
    out.value = "";
    save.hidden = true;
    go.disabled = false;
    return generation;
  }
  function packedFile(value: string): Uint8Array {
    if (value.length > config.maxBody + config.magic.length + 2)
      throw new Error("File exceeds the v1 size limit.");
    const text = value.trim();
    if (!text.startsWith(config.magic))
      throw new Error(
        "This offline page supports prefixed v1 files only, not v2/LZMA2 or old CryptoJS/CBC files.",
      );
    const body = text.slice(config.magic.length);
    if (
      body.length > config.maxBody ||
      !body.length ||
      body.length % 4 ||
      !/^[A-Za-z0-9+/]*={0,2}$/u.test(body)
    )
      throw new Error("Invalid canonical v1 Base64.");
    const binary = atob(body);
    if (btoa(binary) !== body) throw new Error("Noncanonical v1 Base64.");
    const packed = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    if (packed.length < 46 || packed[0] !== 1)
      throw new Error("Not a v1 vault file.");
    return packed;
  }
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    const epoch = invalidate();
    blob = null;
    try {
      if (!file || file.size > config.maxBody + config.magic.length + 2)
        throw new Error("Select a bounded v1 vault file.");
      const text = await file.text();
      if (epoch !== generation) return;
      packedFile(text);
      blob = text;
      status("File loaded into memory. Enter its original explicit password.");
    } catch (error) {
      if (epoch === generation)
        status(error instanceof Error ? error.message : "File refused.", true);
    }
  });
  password.addEventListener("input", () => {
    invalidate();
    status("Password changed; decrypt again. No default-key fallback.");
  });
  byId("clear").addEventListener("click", () => {
    invalidate();
    blob = null;
    password.value = "";
    fileInput.value = "";
    status("Session cleared. Existing files/downloads are unchanged.");
  });
  window.addEventListener("pagehide", () => {
    invalidate();
    blob = null;
    password.value = "";
  });
  go.addEventListener("click", async () => {
    const epoch = invalidate(),
      pass = password.value,
      selectedBlob = blob;
    go.disabled = true;
    try {
      if (!selectedBlob) throw new Error("Load a v1 vault file first.");
      if (!pass.trim() || pass.length > 1024)
        throw new Error(
          "Enter the original explicit password (1…1024 characters); there is no default fallback.",
        );
      if (!globalThis.crypto?.subtle)
        throw new Error(
          "Native WebCrypto is unavailable in this browser/context.",
        );
      const packed = packedFile(selectedBlob);
      status("Deriving key (120,000 PBKDF2-SHA256 iterations)…");
      const passBytes = new TextEncoder().encode(pass);
      let base: CryptoKey;
      try {
        base = await crypto.subtle.importKey(
          "raw",
          passBytes,
          "PBKDF2",
          false,
          ["deriveKey"],
        );
      } finally {
        passBytes.fill(0);
      }
      if (epoch !== generation) return;
      const key = await crypto.subtle.deriveKey(
        {
          name: "PBKDF2",
          salt: packed.slice(1, 17),
          iterations: config.iterations,
          hash: "SHA-256",
        },
        base,
        { name: "AES-GCM", length: 256 },
        false,
        ["decrypt"],
      );
      if (epoch !== generation) return;
      const bytes = new Uint8Array(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: packed.slice(17, 29) },
          key,
          packed.slice(29),
        ),
      );
      try {
        if (epoch !== generation) return;
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        JSON.parse(text); // authenticate AND decode a complete valid JSON document
        if (epoch !== generation) return;
        plaintext = text;
        out.value = text;
        save.hidden = false;
        status(
          "Authenticated v1 JSON decrypted locally. Payload semantics are not independently certified.",
        );
      } finally {
        bytes.fill(0);
      }
    } catch (error) {
      if (epoch === generation)
        status(
          "Decryption refused: " +
            (error instanceof Error
              ? error.message
              : "wrong password or damaged file"),
          true,
        );
    } finally {
      if (epoch === generation) go.disabled = false;
    }
  });
  save.addEventListener("click", () => {
    if (plaintext === null) return;
    const url = URL.createObjectURL(
      new Blob([plaintext], { type: "application/json" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "haiku-vault-plain.json";
    document.body.append(anchor);
    try {
      anchor.click();
    } finally {
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    status("PLAINTEXT JSON download requested. It reveals the vault contents.");
  });
}
