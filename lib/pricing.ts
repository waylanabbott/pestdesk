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
  original_price: number;
  modifier_applied: string | null;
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
      "id, name, description, base_price, duration_minutes, price_modifier_json"
    )
    .eq("company_id", companyId)
    .eq("active", true);

  if (error || !services || services.length === 0) {
    return null;
  }

  // Case-insensitive partial match on service name (handles plurals)
  const needle = pestType.toLowerCase();
  const needleStem = needle.replace(/(?:es|s)$/, "");
  const match = services.find((s: { name: string }) => {
    const name = s.name.toLowerCase();
    return (
      name.includes(needle) ||
      name.includes(needleStem) ||
      needle.includes(name.replace(/\s*(treatment|control|removal|service)s?/gi, "").trim())
    );
  });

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
    original_price: originalPrice,
    modifier_applied: modifierApplied,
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
