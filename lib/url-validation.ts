import { URL } from "url";
import dns from "dns/promises";
import net from "net";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "[::1]",
  "metadata.google.internal",
  "metadata.google",
]);

function isPrivateIP(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true; // link-local / AWS metadata
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true; // carrier-grade NAT
    if (ip === "255.255.255.255") return true;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("fe80:")) return true; // link-local
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // unique-local
    if (normalized.startsWith("::ffff:")) {
      const v4 = normalized.slice(7);
      if (net.isIPv4(v4)) return isPrivateIP(v4);
    }
  }

  return false;
}

export async function validateExternalUrl(rawUrl: string): Promise<{ valid: boolean; error?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, error: "Invalid URL" };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: false, error: "Only HTTP/HTTPS URLs are allowed" };
  }

  const hostname = parsed.hostname.toLowerCase();

  if (BLOCKED_HOSTS.has(hostname)) {
    return { valid: false, error: "URL points to a blocked host" };
  }

  if (net.isIP(hostname)) {
    if (isPrivateIP(hostname)) {
      return { valid: false, error: "URL points to a private IP address" };
    }
    return { valid: true };
  }

  // DNS resolution check — ensure the hostname doesn't resolve to a private IP
  try {
    const addresses = await dns.resolve4(hostname).catch(() => [] as string[]);
    const addresses6 = await dns.resolve6(hostname).catch(() => [] as string[]);
    const all = [...addresses, ...addresses6];

    if (all.length === 0) {
      return { valid: false, error: "Could not resolve hostname" };
    }

    for (const ip of all) {
      if (isPrivateIP(ip)) {
        return { valid: false, error: "URL resolves to a private IP address" };
      }
    }
  } catch {
    return { valid: false, error: "Could not resolve hostname" };
  }

  return { valid: true };
}
