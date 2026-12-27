import { describe, it, expect, afterEach } from "vitest";
import { spawn } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const script = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "healthcheck.js",
);

let server;

afterEach(async () => {
  if (!server) {
    return;
  }

  await new Promise((resolve) => server.close(resolve));
  server = null;
});

function listen(host) {
  return new Promise((resolve, reject) => {
    const s = http.createServer((req, res) => {
      if (req.url === "/api/version") {
        const allowed = process.env.TEST_ALLOWED_HOST;
        const hostHeader = req.headers.host || "";
        const hostname = hostHeader.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");

        if (allowed && hostname !== allowed && hostHeader !== allowed) {
          res.writeHead(403);
          res.end();
          return;
        }

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end("{}");
        return;
      }

      res.writeHead(404);
      res.end();
    });

    s.once("error", reject);
    s.listen(0, host, () => resolve(s));
  });
}

function runHealthcheck(env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script], {
      env: { ...process.env, ...env },
      stdio: "ignore",
    });

    child.on("exit", (code) => resolve(code));
  });
}

describe("healthcheck.js", () => {
  it("passes against IPv6 loopback when HOST=::1", async () => {
    server = await listen("::1");
    const port = String(server.address().port);

    expect(await runHealthcheck({ HOST: "::1", PORT: port })).toBe(0);
  });

  it("sends the first ALLOWED_HOSTS name as Host", async () => {
    process.env.TEST_ALLOWED_HOST = "notes.example.com";
    server = await listen("::1");
    const port = String(server.address().port);

    expect(
      await runHealthcheck({
        HOST: "::1",
        PORT: port,
        ALLOWED_HOSTS: "notes.example.com",
      }),
    ).toBe(0);

    delete process.env.TEST_ALLOWED_HOST;
  });

  it("fails when the server is not listening on the probe address", async () => {
    server = await listen("::1");
    const port = String(server.address().port);

    expect(await runHealthcheck({ HOST: "127.0.0.1", PORT: port })).toBe(1);
  });
});
