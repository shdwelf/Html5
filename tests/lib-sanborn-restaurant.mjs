// Synthetic renamed-edition fixture. Copies only this public viewer's sources;
// original geometry and canonical filenames are never modified by the tests.
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizeSanbornScenePath } from "../js/sanborn-restaurant-manifest.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export async function restaurantFixture({ scenePath = "./scenes/Renamed Room.wrl" } = {}) {
  scenePath = normalizeSanbornScenePath(scenePath);
  await mkdir(path.join(ROOT, ".cache"), { recursive: true });
  const root = await mkdtemp(path.join(ROOT, ".cache/sanborn-restaurant-fixture-"));
  const dispose = () => rm(root, { recursive: true, force: true });
  try {
    for (const name of ["js/sanborn-restaurant-manifest.js", "public/apps/_shared/4dwm-window-manager.js", "vendor/three.module.min.js", "vendor/OrbitControls.js", "research/jim-sanborn-source-check.md"]) {
      await mkdir(path.dirname(path.join(root, name)), { recursive: true });
      await copyFile(path.join(ROOT, name), path.join(root, name));
    }
    const html = (await readFile(path.join(ROOT, "sanborn-restaurant-4dwm.html"), "utf8"))
      .replace('content="./sanborn-restaurant.wrl"', `content="${scenePath}"`)
      .replace(/<title>[^<]*<\/title>/u, "<title>Renamed restaurant edition</title>");
    await writeFile(path.join(root, "sanborn-restaurant-4dwm.html"), html);
    const scene = (await readFile(path.join(ROOT, "sanborn-restaurant.wrl"), "utf8"))
      .replace('title "Sanborn Restaurant Study — Blueprint / Wiremesh / Livelight"', 'title "Renamed Restaurant WorldInfo"');
    await mkdir(path.dirname(path.join(root, scenePath)), { recursive: true });
    await writeFile(path.join(root, scenePath), scene);
    return { root, scenePath, dispose };
  } catch (error) {
    await dispose(); throw error;
  }
}
