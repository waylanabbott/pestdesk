import { URL } from "url";
import dns from "dns/promises";
import { lookup as dnsLookup, type LookupAddress } from "dns";
import http from "http";
import https from "https";
import net from "net";

const BLOCKED_HOSTS = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata.google",
]);

// BlockList also matches IPv4-mapped IPv6 forms such as ::ffff:7f00:1.
const privateRanges = new net.BlockList();
for (const [ip, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // link-local, cloud metadata
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
] as const) {
  privateRanges.addSubnet(ip, prefix, "ipv4");
}
for (const [ip, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96], // NAT64 can reach IPv4 private ranges
  ["2002::", 16], // 6to4 embeds an IPv4 address
  ["fc00::", 7], // unique-local
  ["fe80::", 10], // link-local
  ["ff00::", 8], // multicast
] as const) {
  privateRanges.addSubnet(ip, prefix, "ipv6");
}

function isPrivateIP(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 0) return true;
  return privateRanges.check(ip, family === 4 ? "ipv4" : "ipv6");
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

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (BLOCKED_HOSTS.has(hostname)) {
    return { valid: false, error: "URL points to a blocked host" };
  }

  if (net.isIP(hostname)) {
    if (isPrivateIP(hostname)) {
      return { valid: false, error: "URL points to a private IP address" };
    }
    return { valid: true };
  }

  // Early, friendly check. The connection itself is checked again in
  // fetchExternalText, because DNS can answer differently the second time.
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

// Used as the socket's DNS lookup, so the address actually connected to is the
// one that was checked. This closes DNS rebinding between check and connect.
function publicOnlyLookup(
  hostname: string,
  options: { all?: boolean; family?: number },
  callback: (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void
) {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, []);
    const blocked = addresses.find((a) => isPrivateIP(a.address));
    if (blocked || addresses.length === 0) {
      return callback(Object.assign(new Error("Blocked private address"), { code: "EBLOCKED" }), []);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}

export class ExternalFetchError extends Error {}

type ExternalResponse = { status: number; text: string; finalUrl: string };

function requestOnce(url: URL, timeoutMs: number, maxBytes: number): Promise<ExternalResponse & { location?: string }> {
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.get(
      url,
      {
        lookup: publicOnlyLookup as unknown as net.LookupFunction,
        headers: { "User-Agent": "Mozilla/5.0 (compatible; PestDeskBot/1.0; +https://pestdesk.ai)" },
        // A total deadline: a socket timeout alone resets on every byte, so a
        // slow-drip server could hold the function open.
        signal: AbortSignal.timeout(timeoutMs),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          return resolve({ status, text: "", finalUrl: url.href, location: res.headers.location });
        }
        let size = 0;
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) {
            req.destroy(new ExternalFetchError("Website page is too large"));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ status, text: Buffer.concat(chunks).toString("utf8"), finalUrl: url.href }));
        res.on("error", reject);
      }
    );
    req.on("error", (err: NodeJS.ErrnoException) => {
      if (err.name === "AbortError" || err.name === "TimeoutError")
        return reject(new ExternalFetchError("Website took too long to respond"));
      if (err.code === "EBLOCKED") return reject(new ExternalFetchError("URL resolves to a private IP address"));
      reject(err);
    });
  });
}

// Fetches a public web page. Every redirect hop is validated again, and every
// connection is checked against private, loopback and link-local ranges.
export async function fetchExternalText(
  rawUrl: string,
  { timeoutMs = 15000, maxBytes = 2_000_000, maxRedirects = 3 } = {}
): Promise<ExternalResponse> {
  let current = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const check = await validateExternalUrl(current);
    if (!check.valid) throw new ExternalFetchError(check.error ?? "Invalid URL");

    const res = await requestOnce(new URL(current), timeoutMs, maxBytes);
    if (!res.location) return res;
    current = new URL(res.location, current).href;
  }
  throw new ExternalFetchError("Website redirected too many times");
}
