// Bind address and URL helpers for HOST / PORT.
// Unset HOST keeps Node's default listen (all interfaces). IPv6 literals
// are accepted with or without brackets and are bracketed in URLs.

function normalizeHost(value) {
  if (typeof value !== "string") {
    return null;
  }

  let host = value.trim();

  if (!host) {
    return null;
  }

  if (host.startsWith("[") && host.endsWith("]") && host.length > 2) {
    host = host.slice(1, -1);
  }

  return host || null;
}

function isIpv6Literal(host) {
  return typeof host === "string" && host.includes(":");
}

function hostForUrl(host) {
  const normalized = normalizeHost(host);

  if (!normalized) {
    return "localhost";
  }

  return isIpv6Literal(normalized) ? `[${normalized}]` : normalized;
}

function listenUrl(host, port) {
  if (!normalizeHost(host)) {
    return `http://localhost:${port}`;
  }

  return `http://${hostForUrl(host)}:${port}`;
}

module.exports = {
  normalizeHost,
  isIpv6Literal,
  hostForUrl,
  listenUrl,
};
