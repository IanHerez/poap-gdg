import { resolve } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { handleRelay } from "./api/_relay.js";

/** En desarrollo, sirve /api/send con la misma lógica que la función de Vercel. */
function devRelay(env: Record<string, string>): Plugin {
  return {
    name: "dev-relay",
    configureServer(server) {
      server.middlewares.use("/api/send", async (req, res) => {
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const headers = new Headers();
        for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
        const request = new Request(`http://${req.headers.host}/api/send`, {
          method: req.method,
          headers,
          body: req.method === "POST" ? Buffer.concat(chunks) : undefined,
        });
        const response = await handleRelay(request, env);
        res.statusCode = response.status;
        res.setHeader("Content-Type", "application/json");
        res.end(await response.text());
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [devRelay(loadEnv(mode, process.cwd(), ""))],
  build: {
    target: "es2022",
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, "index.html"),
        charla: resolve(import.meta.dirname, "charla/index.html"),
      },
    },
  },
  worker: { format: "es" },
}));
