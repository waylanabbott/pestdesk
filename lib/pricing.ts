import { createServiceClient } from "./supabase/server";

interface Service {
  id: string;
  name: string;
  description: string | null;
  base_price: number;
  duration_minutes: number;
  price_modifier_json: Record<string, number> | null;
  active: boolean;
}

interface QuoteResult {
  service: {
    id: string;
    name: string;
    description: string | null;
    duration_minutes: number;
  };
  price: number;
  recurring_price: number | null;
  original_price: number;
  modifier_applied: string | null;
  service_category: string;
}

export async function getQuote(
  companyId: string,
  pestType: string,
  severity?: string
): Promise<QuoteResult | null> {
  const supabase = createServiceClient();

  const { data: services, error } = await supabase
    .from("services")
    .select(
      "id, name, description, base_price, recurring_price, duration_minutes, price_modifier_json, service_category, pests_covered"
    )
    .eq("company_id", companyId)
    .eq("active", true);

  if (error || !services || services.length === 0) {
    return null;
  }

  const needle = pestType.toLowerCase();
  const needleStem = needle.replace(/(?:es|s)$/, "");

  // 1. Direct name match
  let match = services.find((s: { name: string }) => {
    const name = s.name.toLowerCase();
    return (
      name.includes(needle) ||
      name.includes(needleStem) ||
      needle.includes(name.replace(/\s*(treatment|control|removal|service)s?/gi, "").trim())
    );
  });

  // 2. Check pests_covered arrays
  if (!match) {
    match = services.find((s: { pests_covered?: string[] }) => {
      if (!s.pests_covered?.length) return false;
      return s.pests_covered.some(
        (p) => p.toLowerCase().includes(needleStem) || needleStem.includes(p.toLowerCase())
      );
    });
  }

  // 3. Fall back to "General Pest Control" for common residential pests
  if (!match) {
    match = services.find((s: { name: string }) =>
      s.name.toLowerCase().includes("general")
    );
  }

  if (!match) {
    return null;
  }

  const originalPrice = match.base_price;
  let price = originalPrice;
  let modifierApplied: string | null = null;

  if (severity && match.price_modifier_json) {
    const modifiers = match.price_modifier_json as Record<string, number>;
    const key = `severity_${severity.toLowerCase()}`;
    const modifier = modifiers[key];
    if (modifier !== undefined) {
      price = Math.round(originalPrice * modifier * 100) / 100;
      modifierApplied = key;
    }
  }

  return {
    service: {
      id: match.id,
      name: match.name,
      description: match.description,
      duration_minutes: match.duration_minutes,
    },
    price,
    recurring_price: (match as Record<string, unknown>).recurring_price as number | null,
    original_price: originalPrice,
    modifier_applied: modifierApplied,
    service_category: ((match as Record<string, unknown>).service_category as string) ?? "specialty",
  };
}

export async function getServices(companyId: string): Promise<Service[]> {
  const supabase = createServiceClient();

  const { data: services, error } = await supabase
    .from("services")
    .select(
      "id, name, description, base_price, duration_minutes, price_modifier_json, active"
    )
    .eq("company_id", companyId)
    .eq("active", true)
    .order("name");

  if (error || !services) {
    return [];
  }

  return services as Service[];
}
