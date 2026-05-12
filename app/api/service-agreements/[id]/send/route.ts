import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function getCompanyId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const { data } = await supabase
    .from("companies")
    .select("id")
    .eq("user_id", userId)
    .single();
  return data?.id ?? null;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const companyId = await getCompanyId(supabase, user.id);
    if (!companyId)
      return NextResponse.json({ error: "No company" }, { status: 403 });

    const { data: agreement } = await supabase
      .from("service_agreements")
      .select("*, customer:customers(first_name, last_name, email, phone)")
      .eq("id", id)
      .eq("company_id", companyId)
      .single();

    if (!agreement)
      return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (agreement.status !== "draft")
      return NextResponse.json(
        { error: "Can only send draft agreements" },
        { status: 400 }
      );

    const customer = Array.isArray(agreement.customer)
      ? agreement.customer[0]
      : agreement.customer;

    if (!customer?.email)
      return NextResponse.json(
        { error: "Customer has no email address" },
        { status: 400 }
      );

    const { data: company } = await supabase
      .from("companies")
      .select("name")
      .eq("id", companyId)
      .single();

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000";
    const signingUrl = `${baseUrl}/sign/${agreement.signing_token}`;

    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "PestDesk <noreply@getpestdesk.com>",
        to: customer.email,
        subject: `Service Agreement from ${company?.name || "your pest control company"}`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>Service Agreement</h2>
            <p>Hi ${customer.first_name},</p>
            <p>${company?.name || "Your pest control company"} has sent you a service agreement to review and sign.</p>
            <p style="margin: 24px 0;">
              <a href="${signingUrl}" style="background-color: #16a34a; color: white; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: 600;">
                Review &amp; Sign Agreement
              </a>
            </p>
            <p style="color: #6b7280; font-size: 14px;">
              If the button doesn't work, copy and paste this link: ${signingUrl}
            </p>
          </div>
        `,
      }),
    });

    if (!emailRes.ok) {
      const errBody = await emailRes.text();
      console.error("[send-agreement] Email failed:", errBody);
      return NextResponse.json(
        { error: "Failed to send email" },
        { status: 500 }
      );
    }

    await supabase
      .from("service_agreements")
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    return NextResponse.json({ sent: true, signingUrl });
  } catch {
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
