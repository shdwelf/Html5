#!/usr/bin/env node
/**
 * Stage every public/apps/<name>/index.html app for the offline Android
 * launcher. Assets are copied only into Gradle's ignored build directory;
 * the repository keeps one canonical copy under public/apps/.
 *
 *   node scripts/build-html5-offline-launcher-assets.mjs --check --profile public
 *   node scripts/build-html5-offline-launcher-assets.mjs --check --profile private
 *   node scripts/build-html5-offline-launcher-assets.mjs --check --profile network
 *   node scripts/build-html5-offline-launcher-assets.mjs --profile public --out-dir \
 *     apps/html5-offline-launcher/app/build/generated/html5-assets/public
 */

import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { validateOfflineVolumes } from "./lib/html5-offline-volumes.mjs";
import { sync4dwmWindowAssets } from "./build-4dwm-window-assets.mjs";
import { deduplicateNetworkIcons } from "./lib/html5-network-icons.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC_APPS = join(ROOT, "public", "apps");
const reviewedInventory = JSON.parse(readFileSync(join(ROOT, 'config/public-app-inventory.json'), 'utf8'));
if (reviewedInventory.schema !== 1 || !Array.isArray(reviewedInventory.slugs) || !reviewedInventory.slugs.length || reviewedInventory.slugs.some((slug) => typeof slug !== 'string') || new Set(reviewedInventory.slugs).size !== reviewedInventory.slugs.length) throw new Error('Invalid exact reviewed public inventory.');
export const REVIEWED_PUBLIC_APP_SLUGS = Object.freeze(reviewedInventory.slugs);
export const PUBLIC_APP_COMPATIBILITY_ALIASES = Object.freeze(reviewedInventory.compatibilityAliases ?? []);
if (PUBLIC_APP_COMPATIBILITY_ALIASES.some((alias) => !/^[a-z0-9-]+$/.test(alias.slug) || !REVIEWED_PUBLIC_APP_SLUGS.includes(alias.canonicalSlug) || REVIEWED_PUBLIC_APP_SLUGS.includes(alias.slug) || alias.disposition !== 'compatibility-alias-not-unique-app') || new Set(PUBLIC_APP_COMPATIBILITY_ALIASES.map((alias) => alias.slug)).size !== PUBLIC_APP_COMPATIBILITY_ALIASES.length) throw new Error('Invalid reviewed app compatibility aliases.');
export function verifyReviewedPublicAliases() {
  for (const alias of PUBLIC_APP_COMPATIBILITY_ALIASES) {
    const directory = join(PUBLIC_APPS, alias.slug), receipt = JSON.parse(readFileSync(join(directory, 'provenance.json'), 'utf8'));
    if (!existsSync(join(directory, 'index.html')) || receipt.disposition !== alias.disposition || receipt.canonicalSlug !== alias.canonicalSlug) throw new Error('Unreviewed compatibility alias: ' + alias.slug);
    for (const [name, info] of Object.entries(receipt.outputs)) {
      if (!/^[A-Za-z0-9.-]+$/.test(name)) throw new Error('Invalid compatibility alias output path.');
      const content = readFileSync(join(directory, name));
      if (content.length !== info.bytes || createHash('sha256').update(content).digest('hex') !== info.sha256) throw new Error('Stale compatibility alias output: ' + alias.slug + '/' + name);
    }
  }
  return PUBLIC_APP_COMPATIBILITY_ALIASES;
}
const EXPECTED_ENTRYPOINTS = REVIEWED_PUBLIC_APP_SLUGS.length;
export function verifyReviewedPublicApps(apps) {
  const actual = apps.map((app) => app.slug).sort(), expected = [...REVIEWED_PUBLIC_APP_SLUGS].sort();
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error('Public app identities differ from config/public-app-inventory.json; review additions/removals before packaging.');
  return apps;
}
export const OFFLINE_VOLUMES = validateOfflineVolumes(
  JSON.parse(readFileSync(join(ROOT, "config/html5-offline-volumes.json"), "utf8")), REVIEWED_PUBLIC_APP_SLUGS,
);
export const PRIVATE_APP_SLUGS = Object.freeze(["helios-observatory", "prime-viewer"]);
export const NETWORK_APP_SOURCES = Object.freeze([
  {
    slug: "sdr-workbench",
    sourcePath: join(ROOT, "public/network-apps/sdr-workbench"),
    name: "Signal Lab · SDR Workbench",
    description: "Receive-only synthetic/local I/Q replay, FFT/waterfall and encrypted capture exports. Authorized KiwiSDR input requires a configured same-origin backend; no USB/firmware emulation or RF transmit.",
  },
  {
    slug: "ads-b-radar-scope",
    sourcePath: join(ROOT, "apps", "ads-b-radar-scope"),
    name: "ADS-B Radar Scope",
    description: "Opt-in live aircraft radar from public ADS-B data providers.",
  },
  {
    slug: "news-globe",
    sourcePath: join(ROOT, "public/network-apps/news-globe"),
    name: "News Globe · GodEye Earth",
    description: "Shared local GodEye Earth with opt-in RSS snapshots via rss2json (Free: six-hour cache, 20 feeds). Approximate text-inferred locations, not sensor observations.",
  },
  {
    slug: "godseye",
    sourcePath: join(ROOT, "public/network-apps/godseye"),
    name: "God’s Eye View · Public Feeds",
    description: "Local vector Earth with separate per-session feed/imagery opt-in. CelesTrak GP/SGP4 predictions, adsb.lol and USGS; optional server-side live AIS. No simulated contacts; relay needs a backend.",
  },
]);
const EXPECTED_PRIVATE_ENTRYPOINTS = PRIVATE_APP_SLUGS.length;
const EXPECTED_NETWORK_ENTRYPOINTS = EXPECTED_ENTRYPOINTS + NETWORK_APP_SOURCES.length;
const APP_SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const HOST_LABEL_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EXTERNAL_RESOURCE_PATTERN = /<(?:script|link|img|iframe|video|audio|source|object)\b[^>]*?\b(?:src|href)\s*=\s*(["'])https?:\/\//is;

function readOptional(filePath) {
  try {
    return readFileSync(filePath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return "";
    throw error;
  }
}

function unquoteTomlBasicString(value) {
  return value
    .replace(/\\(["\\])/g, "$1")
    .replace(/\\n/g, " ")
    .replace(/\\r/g, " ")
    .replace(/\\t/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tomlString(text, key) {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = text.match(
    new RegExp(`^\\s*${escapedKey}\\s*=\\s*"((?:[^"\\\\]|\\\\.)*)"`, "m"),
  );
  return match ? unquoteTomlBasicString(match[1]) : "";
}

function htmlTitle(text) {
  const match = text.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  if (!match) return "";
  return match[1]
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function titleFromSlug(slug) {
  return slug
    .replace(/[._-]+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function hostToken(slug) {
  return slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
}

function shortHash(value) {
  return createHash("sha256").update(value, "utf8").digest("hex").slice(0, 8);
}

function checkAppSlug(slug) {
  if (!APP_SLUG_PATTERN.test(slug)) {
    throw new Error(`Unsupported app directory name: ${JSON.stringify(slug)}`);
  }
}

export function discoverApps() {
  if (!existsSync(PUBLIC_APPS)) {
    throw new Error(`Apps directory not found: ${PUBLIC_APPS}`);
  }

  const aliases = new Set(verifyReviewedPublicAliases().map((alias) => alias.slug));
  const apps = readdirSync(PUBLIC_APPS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !aliases.has(entry.name) && existsSync(join(PUBLIC_APPS, entry.name, "index.html")))
    .map((entry) => {
      checkAppSlug(entry.name);
      const directory = join(PUBLIC_APPS, entry.name);
      const indexPath = join(directory, "index.html");
      const index = readFileSync(indexPath, "utf8");
      const manifest = readOptional(join(directory, "manifest.toml"));
      const name = tomlString(manifest, "name") || htmlTitle(index) || titleFromSlug(entry.name);
      const description =
        tomlString(manifest, "description") ||
        (index.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i)?.[1] ?? "")
          .replace(/\s+/g, " ")
          .trim();

      return {
        slug: entry.name,
        sourceType: "directory",
        directory,
        name,
        description: description.slice(0, 280),
        hasRemoteResources: EXTERNAL_RESOURCE_PATTERN.test(index),
      };
    });

  const seen = new Set();
  for (const app of apps) {
    if (seen.has(app.slug)) throw new Error(`Duplicate offline launcher app slug: ${app.slug}`);
    seen.add(app.slug);
  }
  return apps.sort((left, right) => left.slug.localeCompare(right.slug, "en"));
}

export function appsForProfile(profile = "public") {
  const apps = verifyReviewedPublicApps(discoverApps());
  if (profile === "public") return apps;
  const volume = OFFLINE_VOLUMES.find((item) => item.profile === profile);
  if (volume) {
    const selected = new Set(volume.slugs);
    return apps.filter((app) => selected.has(app.slug));
  }
  if (profile === "network") {
    const seen = new Set(apps.map((app) => app.slug));
    const extras = NETWORK_APP_SOURCES.map((source) => {
      checkAppSlug(source.slug);
      if (seen.has(source.slug)) throw new Error(`Duplicate network app slug: ${source.slug}`);
      seen.add(source.slug);
      if (!existsSync(source.sourcePath)) throw new Error(`Network app source not found: ${source.sourcePath}`);
      const isDirectory = statSync(source.sourcePath).isDirectory();
      const indexPath = isDirectory ? join(source.sourcePath, "index.html") : source.sourcePath;
      const index = readFileSync(indexPath, "utf8");
      return {
        slug: source.slug,
        sourceType: isDirectory ? "directory" : "file",
        directory: source.sourcePath,
        indexPath,
        name: source.name || htmlTitle(index) || titleFromSlug(source.slug),
        description: source.description || "",
        hasRemoteResources: EXTERNAL_RESOURCE_PATTERN.test(index),
      };
    });
    return [...apps, ...extras].sort((left, right) => left.slug.localeCompare(right.slug, "en"));
  }
  if (profile !== "private") {
    throw new Error(`Unknown Android app profile: ${JSON.stringify(profile)}`);
  }

  const bySlug = new Map(apps.map((app) => [app.slug, app]));
  const missing = PRIVATE_APP_SLUGS.filter((slug) => !bySlug.has(slug));
  if (missing.length) {
    throw new Error(`Private Android app allowlist is incomplete: ${missing.join(", ")}`);
  }
  return PRIVATE_APP_SLUGS.map((slug) => bySlug.get(slug));
}

export function assignAppHosts(apps) {
  const groups = new Map();
  for (const app of apps) {
    const base = hostToken(app.slug);
    if (!base) throw new Error(`Cannot create a local host for app ${app.slug}`);
    const group = groups.get(base) ?? [];
    group.push(app.slug);
    groups.set(base, group);
  }

  const hostBySlug = new Map();
  const usedHosts = new Set(["catalog.invalid"]);
  for (const [base, slugs] of groups) {
    for (const slug of slugs) {
      const collisionSuffix = slugs.length > 1 ? `-${shortHash(slug)}` : "";
      const label = `app-${base}${collisionSuffix}`;
      if (!HOST_LABEL_PATTERN.test(label)) {
        throw new Error(`Invalid local hostname label for ${slug}: ${label}`);
      }
      const host = `${label}.invalid`;
      if (usedHosts.has(host)) throw new Error(`Duplicate local app host: ${host}`);
      usedHosts.add(host);
      hostBySlug.set(slug, host);
    }
  }
  return hostBySlug;
}

function catalogFromApps(apps) {
  const hosts = assignAppHosts(apps);
  return apps
    .map(({ slug, name, description, hasRemoteResources }) => ({
      slug,
      host: hosts.get(slug),
      name,
      description,
      hasRemoteResources,
    }))
    .sort(
      (left, right) =>
        left.name.localeCompare(right.name, "en", { sensitivity: "base" }) ||
        left.slug.localeCompare(right.slug, "en"),
    );
}

export function buildCatalog(profile = "public") {
  const volume = OFFLINE_VOLUMES.find((item) => item.profile === profile);
  if (volume) {
    // Allocate hosts from the FULL catalog before filtering. Case-only slug
    // collisions must not change origins just because a volume omits a peer.
    const selected = new Set(volume.slugs);
    return catalogFromApps(appsForProfile("public")).filter((app) => selected.has(app.slug));
  }
  return catalogFromApps(appsForProfile(profile));
}

export function catalogDocument(profile = "public") {
  const volume = OFFLINE_VOLUMES.find((item) => item.profile === profile);
  return {
    version: 1, profile, networkEnabled: profile === "network",
    title: volume?.title ?? (profile === "network" ? "HTML5 Network Library" : profile === "private" ? "HTML5 Offline Library (Private)" : "HTML5 Offline Library"),
    ...(volume ? { volume: { number: volume.number, total: 2, summary: volume.summary, applicationId: volume.applicationId } } : {}),
    apps: buildCatalog(profile),
  };
}

function expectedCount(profile) {
  const volume = OFFLINE_VOLUMES.find((item) => item.profile === profile);
  if (volume) return volume.slugs.length;
  if (profile === "public") return EXPECTED_ENTRYPOINTS;
  if (profile === "private") return EXPECTED_PRIVATE_ENTRYPOINTS;
  if (profile === "network") return EXPECTED_NETWORK_ENTRYPOINTS;
  throw new Error(`Unknown Android app profile: ${JSON.stringify(profile)}`);
}

function checkInventory(profile = "public") {
  sync4dwmWindowAssets({ checkOnly: true });
  const catalog = buildCatalog(profile);
  const expected = expectedCount(profile);
  if (catalog.length !== expected) {
    throw new Error(
      `Expected ${expected} ${profile} HTML app entrypoints; found ${catalog.length}. ` +
        "Review the launcher inventory and update its acceptance test if the corpus changed.",
    );
  }
  if (catalog.some((app) => !app.host || !app.name || !app.slug)) {
    throw new Error("Catalog contains an incomplete app record.");
  }
  console.log(`Validated ${catalog.length} ${profile} local HTML entrypoints.`);
  const remoteApps = catalog.filter((app) => app.hasRemoteResources).map((app) => app.slug);
  console.log(
    remoteApps.length
      ? `Static external-resource markers in index.html: ${remoteApps.join(", ")}`
      : "No static external-resource markers found in index.html.",
  );
}

function stageAppSource(app, destination) {
  if (app.sourceType === "file") {
    mkdirSync(destination, { recursive: true });
    cpSync(app.indexPath, join(destination, "index.html"), { dereference: true, force: true });
    return;
  }
  cpSync(app.directory, destination, { recursive: true, dereference: true, force: true });
}

function writeStagedAssets(outDir, profile = "public") {
  const output = resolve(outDir);
  const allowedRoot = resolve(ROOT, "apps", "html5-offline-launcher", "app", "build") + sep;
  if (!output.startsWith(allowedRoot)) {
    throw new Error(`Refusing to write outside the launcher Gradle build directory: ${output}`);
  }

  sync4dwmWindowAssets();
  const sourceApps = appsForProfile(profile);
  const catalog = buildCatalog(profile);
  const expected = expectedCount(profile);
  if (catalog.length !== expected) {
    throw new Error(`Expected ${expected} ${profile} HTML app entrypoints; found ${catalog.length}.`);
  }

  rmSync(output, { recursive: true, force: true });
  mkdirSync(join(output, "apps"), { recursive: true });
  mkdirSync(join(output, "launcher"), { recursive: true });

  for (const app of sourceApps) {
    const destination = join(output, "apps", app.slug);
    stageAppSource(app, destination);
  }

  writeFileSync(
    join(output, "launcher", "catalog.json"),
    `${JSON.stringify(catalogDocument(profile), null, 2)}\n`,
    "utf8",
  );
  const fileCount = catalog.reduce((count, app) => {
    const walk = (directory) =>
      readdirSync(directory, { withFileTypes: true }).reduce(
        (sum, entry) => sum + (entry.isDirectory() ? walk(join(directory, entry.name)) : 1),
        0,
      );
    return count + walk(join(output, "apps", app.slug));
  }, 0);
  const rawBytes = catalog.reduce((total, app) => {
    const walk = (directory) =>
      readdirSync(directory, { withFileTypes: true }).reduce((sum, entry) => {
        const path = join(directory, entry.name);
        return sum + (entry.isDirectory() ? walk(path) : statSync(path).size);
      }, 0);
    return total + walk(join(output, "apps", app.slug));
  }, 0);
  console.log(
    `Staged ${profile} profile: ${catalog.length} apps / ${fileCount.toLocaleString("en-US")} logical files ` +
      `(${rawBytes.toLocaleString("en-US")} bytes uncompressed) at ${output}`,
  );
  if (profile === "network") {
    const icons = deduplicateNetworkIcons(output);
    console.log(`Stored ${icons.aliases} identical network icons as internal byte-preserving aliases; saved ${icons.savedBytes} raw bytes. App URLs and origins are unchanged.`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const profileIndex = args.indexOf("--profile");
  const inlineProfile = args.find((argument) => argument.startsWith("--profile="));
  const profile = profileIndex >= 0 ? args[profileIndex + 1] : inlineProfile?.slice("--profile=".length) ?? "public";
  if (!["public", "private", "network", "volume1", "volume2"].includes(profile)) {
    console.error(`Unknown profile ${JSON.stringify(profile)}. Use --profile public, private, network, volume1, or volume2.`);
    process.exitCode = 2;
  } else if (args.includes("--check")) {
    checkInventory(profile);
  } else {
    const outIndex = args.indexOf("--out-dir");
    const inlineOut = args.find((argument) => argument.startsWith("--out-dir="));
    const outDir = outIndex >= 0 ? args[outIndex + 1] : inlineOut?.slice("--out-dir=".length);
    if (!outDir || outDir.startsWith("--")) {
      console.error("Usage: build-html5-offline-launcher-assets.mjs [--profile public|private|network|volume1|volume2] --check | --out-dir <Gradle build path>");
      process.exitCode = 2;
    } else {
      writeStagedAssets(outDir, profile);
    }
  }
}
