import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { signing_token, signed_by_name } = body;

    if (!signing_token || !signed_by_name?.trim())
      return NextResponse.json(
        { error: "signing_token and signed_by_name required" },
        { status: 400 }
      );

    const supabase = createServiceClient();

    const { data: agreement } = await supabase
      .from("service_agreements")
      .select("id, status, signing_token")
      .eq("id", id)
      .single();

    if (!agreement)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (agreement.signing_token !== signing_token)
      return NextResponse.json({ error: "Invalid token" }, { status: 403 });

    if (agreement.status === "signed")
      return NextResponse.json({ error: "Already signed" }, { status: 400 });

    if (agreement.status !== "sent" && agreement.status !== "draft")
      return NextResponse.json(
        { error: "Agreement cannot be signed in current state" },
        { status: 400 }
      );

    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const userAgent = request.headers.get("user-agent") || "unknown";

    const { data, error } = await supabase
      .from("service_agreements")
      .update({
        status: "signed",
        signed_at: new Date().toISOString(),
        signed_by_name: signed_by_name.trim(),
        signed_by_ip: clientIp,
        signed_by_user_agent: userAgent,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error)
      return NextResponse.json({ error: "Sign failed" }, { status: 500 });

    return NextResponse.json({ signed: true, agreement: data });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
