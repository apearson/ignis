import { describe, it, expect } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const {
  normalizeHost,
  hostForUrl,
  listenUrl,
  probeHost,
  healthcheckHostHeader,
  healthcheckTargets,
} = require("./listen-address.js");

describe("normalizeHost", () => {
  it("treats unset and blank values as no host", () => {
    expect(normalizeHost(undefined)).toBe(null);
    expect(normalizeHost("")).toBe(null);
    expect(normalizeHost("   ")).toBe(null);
  });

  it("strips brackets from an IPv6 literal", () => {
    expect(normalizeHost("::1")).toBe("::1");
    expect(normalizeHost("[::1]")).toBe("::1");
    expect(normalizeHost(" :: ")).toBe("::");
  });
});

describe("listenUrl", () => {
  it("keeps the localhost URL when HOST is unset", () => {
    expect(listenUrl(null, 8080)).toBe("http://localhost:8080");
    expect(listenUrl("", 8080)).toBe("http://localhost:8080");
  });

  it("brackets IPv6 literals", () => {
    expect(hostForUrl("::1")).toBe("[::1]");
    expect(listenUrl("::1", 8080)).toBe("http://[::1]:8080");
    expect(listenUrl("[::1]", 8080)).toBe("http://[::1]:8080");
    expect(listenUrl("::", 8080)).toBe("http://[::]:8080");
  });

  it("leaves IPv4 addresses and names unbracketed", () => {
    expect(listenUrl("127.0.0.1", 8080)).toBe("http://127.0.0.1:8080");
    expect(listenUrl("localhost", 9000)).toBe("http://localhost:9000");
  });
});

describe("probeHost", () => {
  it("maps wildcard binds to the matching loopback", () => {
    expect(probeHost(null)).toBe("127.0.0.1");
    expect(probeHost("0.0.0.0")).toBe("127.0.0.1");
    expect(probeHost("::")).toBe("::1");
    expect(probeHost("[::]")).toBe("::1");
  });

  it("uses a specific bind address as-is", () => {
    expect(probeHost("::1")).toBe("::1");
    expect(probeHost("[::1]")).toBe("::1");
    expect(probeHost("127.0.0.1")).toBe("127.0.0.1");
  });
});

describe("healthcheckTargets", () => {
  it("tries IPv4 then IPv6 loopback when HOST is unset", () => {
    expect(healthcheckTargets(undefined)).toEqual(["127.0.0.1", "::1"]);
  });

  it("probes only the address HOST selects", () => {
    expect(healthcheckTargets("::1")).toEqual(["::1"]);
    expect(healthcheckTargets("::")).toEqual(["::1"]);
    expect(healthcheckTargets("0.0.0.0")).toEqual(["127.0.0.1"]);
  });
});

describe("healthcheckHostHeader", () => {
  it("sends the first ALLOWED_HOSTS entry", () => {
    expect(
      healthcheckHostHeader({
        allowedHosts: "notes.example.com, localhost",
        probeAddress: "::1",
        port: 8080,
      }),
    ).toBe("notes.example.com");
  });

  it("brackets a bare IPv6 allowlist entry", () => {
    expect(
      healthcheckHostHeader({
        allowedHosts: "::1",
        probeAddress: "::1",
        port: 8080,
      }),
    ).toBe("[::1]");
  });

  it("falls back to the probe address when ALLOWED_HOSTS is unset", () => {
    expect(
      healthcheckHostHeader({
        allowedHosts: undefined,
        probeAddress: "::1",
        port: 8080,
      }),
    ).toBe("[::1]:8080");
    expect(
      healthcheckHostHeader({
        allowedHosts: "",
        probeAddress: "127.0.0.1",
        port: 8080,
      }),
    ).toBe("127.0.0.1:8080");
  });
});
