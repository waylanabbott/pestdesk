"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

interface SetupNavProps {
  backHref?: string;
  backLabel?: string;
  nextHref?: string;
  nextLabel?: string;
  skipHref?: string;
  editing?: boolean;
}

export function SetupBackButton() {
  return (
    <Link
      href="/setup"
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      Back to Setup
    </Link>
  );
}

export function SetupBottomNav({
  backHref,
  backLabel,
  nextHref,
  nextLabel,
  skipHref,
  editing,
}: SetupNavProps) {
  if (editing) {
    return (
      <div className="flex justify-end pt-6">
        <Link href="/setup">
          <Button variant="outline">
            <ArrowLeft className="mr-2 size-4" />
            Back to Setup
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between pt-6">
      <div>
        {backHref && (
          <Link href={backHref}>
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-1.5 size-4" />
              {backLabel ?? "Back"}
            </Button>
          </Link>
        )}
      </div>
      <div className="flex items-center gap-3">
        {skipHref && (
          <Link href={skipHref}>
            <Button variant="ghost" size="sm">
              Skip
            </Button>
          </Link>
        )}
        {nextHref && (
          <Link href={nextHref}>
            <Button>{nextLabel ?? "Continue"}</Button>
          </Link>
        )}
      </div>
    </div>
  );
}
