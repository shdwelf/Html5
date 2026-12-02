import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// A project APK budget, not a GitHub/Dropbox service limit. Ciphertext and
// service-generated artifact archives may add overhead beyond the source APK.
export const APK_LIMIT_BYTES = 100_000_000;
// Retained for callers of the earlier, public/network-only backup verifier.
export const DROPBOX_APK_LIMIT_BYTES = APK_LIMIT_BYTES;
export const APK_PROFILES = Object.freeze(["public", "volume2", "network", "private"]);

async function sha256File(filePath) {
  const digest = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) digest.update(chunk);
  return digest.digest("hex");
}

export async function verifyApkBackup(
  apkPath,
  { maxBytes = APK_LIMIT_BYTES, checksumLabel = apkPath } = {},
) {
  // Tests/callers can tighten the cap, never disable or raise the project gate.
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > APK_LIMIT_BYTES) {
    throw new Error(`APK limit must be a positive integer no greater than ${APK_LIMIT_BYTES} bytes.`);
  }
  const info = await stat(apkPath);
  if (!info.isFile() || info.size === 0) {
    throw new Error(`APK backup must be a non-empty regular file: ${apkPath}`);
  }
  if (info.size > maxBytes) {
    throw new Error(`APK exceeds the ${maxBytes}-byte per-APK limit: ${apkPath} (${info.size} bytes)`);
  }

  const checksumPath = `${apkPath}.sha256`;
  const checksum = await readFile(checksumPath, "utf8");
  const expectedLine = `${await sha256File(apkPath)}  ${checksumLabel}\n`;
  if (checksum !== expectedLine) {
    throw new Error(`APK SHA-256 sidecar is missing, malformed, stale, or names a different path: ${checksumPath}`);
  }
  return { bytes: info.size, sha256: expectedLine.slice(0, 64) };
}

// No recipient/profile filter: normal builds and recipient builds must preflight
// ALL four source APKs before the first encryption, artifact or cloud upload.
export async function verifyApkProfiles(repoRoot) {
  const results = [];
  for (const profile of APK_PROFILES) {
    const apkPath = path.join(
      repoRoot,
      "apps", "html5-offline-launcher", "app", "build", "outputs", "apk",
      profile, "debug", `app-${profile}-debug.apk`,
    );
    const result = await verifyApkBackup(apkPath, {
      checksumLabel: path.relative(repoRoot, apkPath).split(path.sep).join("/"),
    });
    results.push({ profile, ...result });
  }
  return results;
}

async function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const results = await verifyApkProfiles(repoRoot);
  for (const { profile, bytes, sha256 } of results) {
    const receipt = `${profile}: ${bytes} bytes; SHA-256 ${sha256}; within ${APK_LIMIT_BYTES}-byte per-APK limit`;
    console.log(receipt);
    // Only measured public metadata, never APK bytes, owner inputs or secrets.
    // Checks API annotations retain this evidence when runner log downloads
    // are unavailable. Emitted only after ALL four real APK gates passed.
    if (process.env.GITHUB_ACTIONS === "true") console.log(`::notice title=APK-size-SHA256::${receipt}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
