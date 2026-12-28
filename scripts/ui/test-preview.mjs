// Exercise the production build on an ephemeral loopback port, or point explicitly at a dev server.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { preview } from "vite";
import { unusedPort } from "../test/loopback.mjs";
const server = process.env.OPERATOR_URL
  ? undefined
  : await preview({
      preview: { host: "127.0.0.1", port: await unusedPort(), strictPort: true, open: false },
    });
try {
  const address = server?.httpServer.address();
  const url = process.env.OPERATOR_URL || "http://127.0.0.1:" + address.port;
  const entry = process.argv.includes("--screenshots")
    ? "scripts/ui/capture-operator.cjs"
    : "scripts/ui/smoke-operator.cjs";
  const child = spawn(process.execPath, [entry], {
    stdio: "inherit",
    windowsHide: true,
    env: { ...process.env, OPERATOR_URL: url },
  });
  const [status] = await once(child, "exit");
  process.exitCode = status ?? 1;
} finally {
  await server?.close();
}
