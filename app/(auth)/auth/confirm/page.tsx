import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// The address holds the reset token, so it is never sent on as a referrer.
export const metadata: Metadata = {
  title: "Reset your password",
  referrer: "no-referrer",
};

// The link in the password reset email lands here:
//   /auth/confirm?token_hash=...&type=recovery
// Opening it uses nothing up. The token is only checked when the button is
// pressed, so a mail scanner that opens every link cannot spend it first.
export default async function ConfirmResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string | string[]; type?: string | string[] }>;
}) {
  const { token_hash: tokenHash, type } = await searchParams;

  // Only password recovery is accepted.
  if (typeof tokenHash !== "string" || !tokenHash || type !== "recovery") {
    redirect("/reset-password?error=invalid_link");
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-2xl font-semibold tracking-tight">Reset your password</CardTitle>
        <CardDescription>
          Continue to choose a new password. This link works once.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form method="post" action="/auth/confirm/verify">
          <input type="hidden" name="token_hash" value={tokenHash} />
          <Button type="submit" className="w-full bg-ink text-on-ink hover:bg-ink-soft">
            Set my new password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
