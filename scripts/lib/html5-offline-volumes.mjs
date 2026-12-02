/** Exact, reviewed offline Android partition; never balance/drop apps at build time. */
export function validateOfflineVolumes(manifest, reviewedSlugs) {
  if (manifest?.schema !== 1 || !Array.isArray(manifest.volumes) || manifest.volumes.length !== 2 ||
      !Array.isArray(reviewedSlugs) || new Set(reviewedSlugs).size !== reviewedSlugs.length) {
    throw new Error("Expected exactly two reviewed offline catalog volumes.");
  }
  const expected = new Set(reviewedSlugs), seen = new Set();
  const volumes = manifest.volumes.map((volume, index) => {
    const number = index + 1;
    if (volume.number !== number || volume.profile !== `volume${number}` ||
        volume.androidFlavor !== (number === 1 ? "public" : "volume2") ||
        volume.applicationId !== `org.arena.html5launcher${number === 1 ? "" : ".volume2"}` ||
        volume.title !== `HTML5 Offline Library · Volume ${number}` ||
        typeof volume.summary !== "string" || !volume.summary.trim() || volume.summary.length > 120 ||
        !Array.isArray(volume.slugs) || !volume.slugs.length) {
      throw new Error("Invalid offline volume identity, label or empty membership.");
    }
    for (const slug of volume.slugs) {
      if (!expected.has(slug) || seen.has(slug)) throw new Error("Offline volume contains an unknown or duplicate app identity.");
      seen.add(slug);
    }
    return Object.freeze({ ...volume, slugs: Object.freeze([...volume.slugs]) });
  });
  if (seen.size !== expected.size) throw new Error("Offline volumes must cover every reviewed public app exactly once.");
  return Object.freeze(volumes);
}
