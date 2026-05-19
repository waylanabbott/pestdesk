import { createServiceClient } from "@/lib/supabase/server";
import { SafeHtml } from "@/components/safe-html";
import { SigningForm } from "./signing-form";

export default async function SignPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = createServiceClient();

  const { data: agreement } = await supabase
    .from("service_agreements")
    .select(
      "id, title, body_html, status, signing_token, signed_at, signed_by_name, company:companies(name, logo_url)"
    )
    .eq("signing_token", token)
    .single();

  if (!agreement) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40">
        <div className="text-center">
          <h1 className="text-2xl font-semibold">Agreement Not Found</h1>
          <p className="mt-2 text-muted-foreground">
            This signing link is invalid or has expired.
          </p>
        </div>
      </div>
    );
  }

  const company = Array.isArray(agreement.company)
    ? agreement.company[0]
    : agreement.company;

  if (agreement.status === "signed") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/40">
        <div className="mx-auto max-w-lg rounded-xl bg-card p-8 shadow-sm text-center">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-primary/10">
            <svg
              className="size-8 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-semibold">Agreement Signed</h1>
          <p className="mt-2 text-muted-foreground">
            This agreement was signed by {agreement.signed_by_name} on{" "}
            {new Date(agreement.signed_at!).toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
            .
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/40 py-8">
      <div className="mx-auto max-w-3xl px-4">
        <div className="mb-6 text-center">
          {company?.logo_url ? (
            <img
              src={company.logo_url}
              alt={company.name}
              className="mx-auto mb-3 size-12 rounded-full bg-white object-contain p-1 ring-1 ring-border"
            />
          ) : company?.name ? (
            <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-primary/10">
              <span className="text-lg font-bold text-primary">
                {company.name.charAt(0).toUpperCase()}
              </span>
            </div>
          ) : null}
          {company?.name && (
            <h2 className="text-lg font-medium text-muted-foreground">
              {company.name}
            </h2>
          )}
          <h1 className="text-2xl font-semibold">{agreement.title}</h1>
        </div>

        <div className="rounded-xl bg-card p-6 shadow-sm sm:p-8">
          <SafeHtml
            html={agreement.body_html}
            className="prose prose-sm max-w-none whitespace-pre-wrap"
          />
        </div>

        <div className="mt-6">
          <SigningForm
            agreementId={agreement.id}
            signingToken={agreement.signing_token}
          />
        </div>
      </div>
    </div>
  );
}
