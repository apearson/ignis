import { describe, it, expect } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { normalizeHost, hostForUrl, listenUrl } = require("./listen-address.js");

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
