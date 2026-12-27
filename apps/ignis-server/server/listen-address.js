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

// Address a local client (healthcheck, logs) should connect to for this bind.
function probeHost(bindHost) {
  const host = normalizeHost(bindHost);

  if (!host) {
    return "127.0.0.1";
  }

  if (host === "0.0.0.0") {
    return "127.0.0.1";
  }

  if (host === "::") {
    return "::1";
  }

  return host;
}

function firstAllowedHost(allowedHosts) {
  if (typeof allowedHosts !== "string") {
    return null;
  }

  for (const entry of allowedHosts.split(",")) {
    const trimmed = entry.trim();

    if (trimmed) {
      return trimmed;
    }
  }

  return null;
}

function formatHostHeader(value) {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  const bare = normalizeHost(trimmed);

  if (bare && isIpv6Literal(bare) && !trimmed.startsWith("[")) {
    return `[${bare}]`;
  }

  return trimmed;
}

function healthcheckHostHeader({ allowedHosts, probeAddress, port }) {
  const allowed = formatHostHeader(firstAllowedHost(allowedHosts));

  if (allowed) {
    return allowed;
  }

  return `${hostForUrl(probeAddress)}:${port}`;
}

function healthcheckTargets(bindHost) {
  const host = normalizeHost(bindHost);

  if (!host) {
    return ["127.0.0.1", "::1"];
  }

  return [probeHost(host)];
}

module.exports = {
  normalizeHost,
  isIpv6Literal,
  hostForUrl,
  listenUrl,
  probeHost,
  firstAllowedHost,
  formatHostHeader,
  healthcheckHostHeader,
  healthcheckTargets,
};
