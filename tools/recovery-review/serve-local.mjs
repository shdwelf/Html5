#!/usr/bin/env node
/** Serve only the five built local-review files; never the repository/cache root. */
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROUTE, readReviewFile } from "./files.mjs";

export function createRecoveryServer() {
  const files = new Map([
    ["/bip39-haiku-workbench.html", "text/html; charset=utf-8"],
    ["/vendor/7z-wasm/7zz.es6.js", "text/javascript; charset=utf-8"],
    ["/vendor/7z-wasm/7zz.wasm", "application/wasm"],
    ["/licenses/7z-wasm/THIRD_PARTY_NOTICES.md", "text/plain; charset=utf-8"],
    ["/provenance.json", "application/json"],
  ]);
  return createServer(async (req, res) => {
    res.setHeader("cache-control", "no-store");
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("referrer-policy", "no-referrer");
    if (!["GET", "HEAD"].includes(req.method ?? "")) {
      res.writeHead(405).end();
      return;
    }
    let path;
    try {
      path = new URL(req.url, "http://review.invalid").pathname;
    } catch {
      res.writeHead(404).end();
      return;
    }
    if (path === "/") {
      res.writeHead(302, { location: ROUTE }).end();
      return;
    }
    const type = files.get(path);
    if (!type) {
      res.writeHead(404, { "content-type": "text/plain" }).end("Not found\n");
      return;
    }
    try {
      const bytes = await readReviewFile(path.slice(1));
      res.writeHead(200, { "content-type": type });
      res.end(req.method === "HEAD" ? undefined : bytes);
    } catch {
      res
        .writeHead(404, { "content-type": "text/plain" })
        .end("Build the local Recovery review first.\n");
    }
  });
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const port = Number(process.env.PORT ?? 4186);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  const server = createRecoveryServer();
  server.listen(port, "0.0.0.0", () =>
    console.log(
      `Local typed Recovery review listening on 0.0.0.0:${port}${ROUTE}`,
    ),
  );
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => server.close(() => process.exit(0)));
}
