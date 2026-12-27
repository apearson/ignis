#!/usr/bin/env node
// Docker HEALTHCHECK: GET /api/version on the address HOST binds.
// Sends a Host header from ALLOWED_HOSTS when that allowlist is set.

const http = require("http");
const {
  healthcheckHostHeader,
  healthcheckTargets,
} = require("../server/listen-address");

const TIMEOUT_MS = 4000;

function requestVersion(address, port, hostHeader) {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: address,
        port,
        path: "/api/version",
        headers: { Host: hostHeader },
        timeout: TIMEOUT_MS,
      },
      (res) => {
        res.resume();
        resolve(res.statusCode === 200);
      },
    );

    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.on("error", () => resolve(false));
  });
}

async function main() {
  const port = process.env.PORT || 8080;
  const targets = healthcheckTargets(process.env.HOST);

  for (const address of targets) {
    const hostHeader = healthcheckHostHeader({
      allowedHosts: process.env.ALLOWED_HOSTS,
      probeAddress: address,
      port,
    });

    if (await requestVersion(address, port, hostHeader)) {
      process.exit(0);
    }
  }

  process.exit(1);
}

main();
