import http from "node:http";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("control.html", import.meta.url));

export function createControlServer(control, identity, onChange = () => {}) {
  const server = http.createServer(async (req, res) => {
    const host = `127.0.0.1:${server.address().port}`;
    const reply = (status, value) => {
      res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(JSON.stringify(value));
    };
    if (req.headers.host !== host)
      return reply(403, { error: "Invalid Host; open the printed 127.0.0.1 URL" });
    if (req.headers.origin && req.headers.origin !== `http://${host}`)
      return reply(403, { error: "Invalid Origin" });
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
      });
      return res.end(html);
    }
    if (req.method === "GET" && req.url === "/api/state")
      return reply(200, { ...control.snapshot(), ...identity });
    if (req.method !== "POST" || !["/api/state", "/api/reset"].includes(req.url))
      return reply(404, { error: "Not found" });
    if (req.headers.origin !== `http://${host}`)
      return reply(403, { error: "Same-origin request required" });
    if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json")
      return reply(415, { error: "application/json required" });
    let size = 0;
    const chunks = [];
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4096) {
          reply(413, { error: "Request too large" });
          return;
        }
        chunks.push(chunk);
      }
      const patch = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (req.url === "/api/reset") {
        if (
          !patch ||
          typeof patch !== "object" ||
          Array.isArray(patch) ||
          Object.keys(patch).length
        )
          throw new Error("Reset expects an empty object");
        control.reset();
      } else control.update(patch);
      onChange(req.url === "/api/reset");
      reply(200, { ...control.snapshot(), ...identity });
    } catch (error) {
      if (!res.headersSent) reply(400, { error: error.message });
    }
  });
  server.requestTimeout = 5000;
  server.headersTimeout = 5000;
  return server;
}
