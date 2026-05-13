import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatPhone(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  const d = digits.startsWith("1") && digits.length === 11 ? digits.slice(1) : digits;
  if (d.length === 10) return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
  return raw;
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("1") && digits.length === 11) return digits.slice(1);
  return digits;
}

export function formatAddress(parts: {
  address_line1: string;
  address_city: string;
  address_state: string;
  address_zip: string;
}): string {
  const line1 = parts.address_line1;
  const cityState = [parts.address_city, parts.address_state].filter(Boolean).join(", ");
  const zip = parts.address_zip;
  const second = [cityState, zip].filter(Boolean).join(" ");
  return second ? `${line1}, ${second}` : line1;
}
