import { once } from "node:events";
import net from "node:net";

// On Windows a user-defined ephemeral range can include ports blocked by Fetch.
// Keep the real network tests on loopback, away from the desktop test services.
// https://fetch.spec.whatwg.org/#port-blocking
const excluded = new Set([
  1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669,
  6679, 6697, 10080, 1883, 3333, 9223, 13333, 14333, 17333, 18080, 18081, 18480, 18712,
]);

export async function listenForTest(server, avoid) {
  for (let attempt = 0; attempt < 32; attempt++) {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const port = server.address().port;
    const used = avoid instanceof Set ? avoid.has(port) : port === avoid;
    if (port >= 1024 && !used && !excluded.has(port)) return port;
    await new Promise((resolve) => server.close(resolve));
  }
  throw new Error("No available loopback test port compatible with Fetch");
}

export async function unusedPort(avoid) {
  const server = net.createServer();
  const port = await listenForTest(server, avoid);
  await new Promise((resolve) => server.close(resolve));
  return port;
}
