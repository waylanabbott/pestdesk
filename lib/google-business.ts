import { google } from "googleapis";
import { decryptJson, encryptJson } from "./crypto";
import { createServiceClient } from "./supabase/server";

interface GBPToken {
  access_token: string;
  refresh_token: string;
  expiry_date: number;
}

interface BusinessHours {
  day: string;
  open: string;
  close: string;
}

export interface BusinessProfile {
  name: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
  description: string | null;
  hours: BusinessHours[];
  service_area: string[];
  categories: string[];
}

function createOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GBP_REDIRECT_URI ?? `${process.env.NEXT_PUBLIC_APP_URL}/api/gbp/callback`
  );
}

export function getGBPAuthUrl(state: string) {
  const oauth2 = createOAuth2Client();
  return oauth2.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/business.manage",
    ],
    state,
  });
}

export async function exchangeGBPCode(code: string) {
  const oauth2 = createOAuth2Client();
  const { tokens } = await oauth2.getToken(code);
  return tokens;
}

async function getAuthenticatedClient(token: GBPToken) {
  const oauth2 = createOAuth2Client();
  oauth2.setCredentials({
    access_token: token.access_token,
    refresh_token: token.refresh_token,
    expiry_date: token.expiry_date,
  });

  if (token.expiry_date < Date.now() + 5 * 60 * 1000) {
    const { credentials } = await oauth2.refreshAccessToken();
    oauth2.setCredentials(credentials);
    return {
      oauth2,
      newToken: {
        access_token: credentials.access_token ?? token.access_token,
        refresh_token: credentials.refresh_token ?? token.refresh_token,
        expiry_date: credentials.expiry_date ?? token.expiry_date,
      },
    };
  }

  return { oauth2, newToken: null };
}

export async function fetchBusinessProfile(
  companyId: string
): Promise<BusinessProfile | null> {
  const supabase = createServiceClient();

  const { data: company } = await supabase
    .from("companies")
    .select("gbp_token")
    .eq("id", companyId)
    .single();

  if (!company?.gbp_token) return null;

  const token = decryptJson<GBPToken>(company.gbp_token)!;
  const { oauth2, newToken } = await getAuthenticatedClient(token);

  if (newToken) {
    await supabase
      .from("companies")
      .update({ gbp_token: encryptJson(newToken) })
      .eq("id", companyId);
  }

  // List accounts
  const accountsRes = await fetch(
    "https://mybusinessaccountmanagement.googleapis.com/v1/accounts",
    { headers: { Authorization: `Bearer ${oauth2.credentials.access_token}` } }
  );
  const accountsData = await accountsRes.json();
  const accounts = accountsData.accounts ?? [];
  if (accounts.length === 0) return null;

  const accountName = accounts[0].name;

  // List locations
  const locationsRes = await fetch(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations?readMask=name,title,phoneNumbers,storefrontAddress,websiteUri,regularHours,serviceArea,categories,profile`,
    { headers: { Authorization: `Bearer ${oauth2.credentials.access_token}` } }
  );
  const locationsData = await locationsRes.json();
  const locations = locationsData.locations ?? [];
  if (locations.length === 0) return null;

  const loc = locations[0];

  const hours: BusinessHours[] = [];
  if (loc.regularHours?.periods) {
    const dayMap: Record<string, string> = {
      MONDAY: "Monday",
      TUESDAY: "Tuesday",
      WEDNESDAY: "Wednesday",
      THURSDAY: "Thursday",
      FRIDAY: "Friday",
      SATURDAY: "Saturday",
      SUNDAY: "Sunday",
    };
    for (const period of loc.regularHours.periods) {
      const day = dayMap[period.openDay] ?? period.openDay;
      const open = `${String(period.openTime?.hours ?? 0).padStart(2, "0")}:${String(period.openTime?.minutes ?? 0).padStart(2, "0")}`;
      const close = `${String(period.closeTime?.hours ?? 0).padStart(2, "0")}:${String(period.closeTime?.minutes ?? 0).padStart(2, "0")}`;
      hours.push({ day, open, close });
    }
  }

  const serviceArea: string[] = [];
  if (loc.serviceArea?.places?.placeInfos) {
    for (const place of loc.serviceArea.places.placeInfos) {
      if (place.placeName) serviceArea.push(place.placeName);
    }
  }

  const categories: string[] = [];
  if (loc.categories?.primaryCategory?.displayName) {
    categories.push(loc.categories.primaryCategory.displayName);
  }
  if (loc.categories?.additionalCategories) {
    for (const cat of loc.categories.additionalCategories) {
      if (cat.displayName) categories.push(cat.displayName);
    }
  }

  const address = loc.storefrontAddress
    ? [
        loc.storefrontAddress.addressLines?.join(", "),
        loc.storefrontAddress.locality,
        loc.storefrontAddress.administrativeArea,
        loc.storefrontAddress.postalCode,
      ]
        .filter(Boolean)
        .join(", ")
    : null;

  return {
    name: loc.title ?? null,
    phone: loc.phoneNumbers?.primaryPhone ?? null,
    address,
    website: loc.websiteUri ?? null,
    description: loc.profile?.description ?? null,
    hours,
    service_area: serviceArea,
    categories,
  };
}
