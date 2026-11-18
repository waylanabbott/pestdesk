"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { validatePassword, PASSWORD_RULES } from "@/lib/password-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type LinkState = "checking" | "ready" | "invalid";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [linkState, setLinkState] = useState<LinkState>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Two kinds of emailed link end here. The newer one goes through
  // /auth/confirm, whose button signs the user in on the server before
  // sending them on. The older one lands here with a one-time code that the Supabase
  // client trades for a session while it starts up; getSession waits for
  // that. Either way a session means the link was good, and an error in the
  // address means it was not, even if someone is already signed in.
  useEffect(() => {
    const linkFailed = new URLSearchParams(window.location.search).has("error");
    let cancelled = false;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!cancelled) setLinkState(data.session && !linkFailed ? "ready" : "invalid");
      })
      .catch(() => {
        if (!cancelled) setLinkState("invalid");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const check = validatePassword(password);
    if (!check.valid) {
      setError(check.error ?? "Password does not meet the requirements.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const { error: updateError } = await createClient().auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      router.push("/dashboard");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (linkState === "checking") {
    return (
      <Card className="w-full">
        <CardContent className="flex justify-center py-10">
          <div
            className="size-6 motion-safe:animate-spin rounded-full border-2 border-primary border-t-transparent"
            role="status"
            aria-label="Checking your reset link"
          />
        </CardContent>
      </Card>
    );
  }

  if (linkState === "invalid") {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="text-2xl font-semibold tracking-tight">This link can&apos;t be used</CardTitle>
          <CardDescription>
            Reset links work once and expire after a while. Send a new link and open the newest
            email.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Link
            href="/forgot-password"
            className="inline-flex h-9 items-center justify-center rounded-lg bg-ink px-4 text-sm font-medium text-on-ink hover:bg-ink-soft pointer-coarse:h-11"
          >
            Send a new link
          </Link>
          <Link
            href="/login"
            className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-2xl font-semibold tracking-tight">Set a new password</CardTitle>
        <CardDescription>{PASSWORD_RULES}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {error && (
            <div role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="new-password">New password</Label>
            <Input
              id="new-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm-password">Confirm new password</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              autoComplete="new-password"
            />
          </div>

          <Button type="submit" disabled={loading} className="mt-2 w-full bg-ink text-on-ink hover:bg-ink-soft">
            {loading ? "Saving..." : "Save new password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
