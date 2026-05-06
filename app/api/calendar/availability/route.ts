import { NextRequest } from "next/server";
import { getAvailableSlots } from "@/lib/google-calendar";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const companyId = searchParams.get("company_id");
  const date = searchParams.get("date"); // YYYY-MM-DD

  if (!companyId || !date) {
    return Response.json(
      { error: "company_id and date query parameters are required" },
      { status: 400 }
    );
  }

  // Basic date format validation
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return Response.json(
      { error: "date must be in YYYY-MM-DD format" },
      { status: 400 }
    );
  }

  try {
    const slots = await getAvailableSlots(companyId, date);
    return Response.json({ slots });
  } catch (err) {
    console.error("Availability fetch error:", err);
    return Response.json(
      { error: "Unable to fetch availability" },
      { status: 500 }
    );
  }
}
