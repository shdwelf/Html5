import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { godseyeRelayPlugin } from "./tools/godseye-relay.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Serve directory index files under /apps/.
 * Vite's SPA fallback would otherwise answer "/apps/cyberchef/" with the React
 * app instead of the static page in public/apps/cyberchef/index.html.
 */
function appsDirectoryIndex(): Plugin {
  return {
    name: "apps-directory-index",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/apps\/([^?#]*\/)?(\?|#|$)/.test(req.url)) {
          const [path, rest] = req.url.split(/(?=[?#])/);
          req.url = `${path}index.html${rest ?? ""}`;
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile(), godseyeRelayPlugin(), appsDirectoryIndex()],
  server: {
    host: "0.0.0.0", port: 5173, allowedHosts: true,
    // Generated Android bundles, research toolchains and caches can contain
    // tens of thousands of files. They need no HMR and exhaust inotify here.
    watch: { ignored: ["**/.cache/**", "**/build/**", "**/dist/**", "**/target/**", "**/artifacts/**"] },
  },
  build: {
    rollupOptions: {
      // In the merged Html5 repository the root index.html is the SITE-K app.
      // Build the workbench's Vite entry instead; scripts/build-xdc.mjs
      // packages it as the Webxdc's index.html root.
      input: path.resolve(__dirname, "bip39-haiku-workbench.html"),
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
