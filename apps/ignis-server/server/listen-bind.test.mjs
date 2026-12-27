import { describe, it, expect, afterEach } from "vitest";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const serverEntry = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "index.js",
);
const healthcheck = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "scripts",
  "healthcheck.js",
);

let child;
let tempRoot;

afterEach(async () => {
  if (child) {
    child.kill("SIGTERM");
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 3000);
      child.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });
    child = null;
  }

  if (tempRoot) {
    fs.rmSync(tempRoot, { recursive: true, force: true });
    tempRoot = null;
  }
});

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close((err) => (err ? reject(err) : resolve(port)));
    });
    s.on("error", reject);
  });
}

function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { headers }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    });
    req.on("error", reject);
  });
}

function waitForLog(proc, pattern, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    let buf = "";
    const timer = setTimeout(() => {
      reject(new Error(`timed out waiting for ${pattern}: ${buf}`));
    }, timeoutMs);

    const onData = (chunk) => {
      buf += chunk.toString();
      if (pattern.test(buf)) {
        clearTimeout(timer);
        proc.stdout.off("data", onData);
        proc.stderr.off("data", onData);
        resolve(buf);
      }
    };

    proc.stdout.on("data", onData);
    proc.stderr.on("data", onData);
    proc.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`server exited ${code}: ${buf}`));
    });
  });
}

function runHealthcheck(env) {
  return new Promise((resolve) => {
    const proc = spawn(process.execPath, [healthcheck], {
      env: { ...process.env, ...env },
      stdio: "ignore",
    });
    proc.on("exit", (code) => resolve(code));
  });
}

describe("HOST bind", () => {
  it("listens on [::1] and the healthcheck passes with ALLOWED_HOSTS", async () => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ignis-host-"));
    const vaultRoot = path.join(tempRoot, "vaults");
    const dataRoot = path.join(tempRoot, "data");
    const assets = path.join(tempRoot, "obsidian");
    fs.mkdirSync(vaultRoot);
    fs.mkdirSync(dataRoot);
    fs.mkdirSync(assets);

    const port = await freePort();

    child = spawn(process.execPath, [serverEntry], {
      env: {
        ...process.env,
        HOST: "::1",
        PORT: String(port),
        VAULT_ROOT: vaultRoot,
        DATA_ROOT: dataRoot,
        OBSIDIAN_ASSETS_PATH: assets,
        ALLOWED_HOSTS: "notes.example.com",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    const log = await waitForLog(child, /Server running on http:\/\/\[::1\]:/);

    expect(log).toContain(`http://[::1]:${port}`);
    expect(
      await get(`http://[::1]:${port}/api/version`, {
        Host: "notes.example.com",
      }),
    ).toBe(200);

    await expect(get(`http://127.0.0.1:${port}/api/version`)).rejects.toThrow();

    expect(
      await runHealthcheck({
        HOST: "::1",
        PORT: String(port),
        ALLOWED_HOSTS: "notes.example.com",
      }),
    ).toBe(0);
  });

  it("keeps the default listen on all interfaces when HOST is unset", async () => {
    tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ignis-host-default-"));
    const vaultRoot = path.join(tempRoot, "vaults");
    const dataRoot = path.join(tempRoot, "data");
    const assets = path.join(tempRoot, "obsidian");
    fs.mkdirSync(vaultRoot);
    fs.mkdirSync(dataRoot);
    fs.mkdirSync(assets);

    const port = await freePort();
    const env = { ...process.env };
    delete env.HOST;

    child = spawn(process.execPath, [serverEntry], {
      env: {
        ...env,
        PORT: String(port),
        VAULT_ROOT: vaultRoot,
        DATA_ROOT: dataRoot,
        OBSIDIAN_ASSETS_PATH: assets,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    const log = await waitForLog(
      child,
      /Server running on http:\/\/localhost:/,
    );

    expect(log).toContain(`http://localhost:${port}`);
    expect(await get(`http://127.0.0.1:${port}/api/version`)).toBe(200);
    expect(
      await runHealthcheck({
        HOST: "",
        PORT: String(port),
      }),
    ).toBe(0);
  });
});
