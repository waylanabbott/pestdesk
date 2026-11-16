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

// The small ghost buttons are 28px; on touch they need a full-size target.
const TOUCH_TARGET = "pointer-coarse:h-11 pointer-coarse:px-3";

export function SetupBackButton() {
  return (
    <Link
      href="/setup"
      className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground pointer-coarse:min-h-11"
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
    <div className="flex flex-wrap items-center justify-between gap-3 pt-6">
      <div>
        {backHref && (
          <Link href={backHref}>
            <Button variant="ghost" size="sm" className={TOUCH_TARGET}>
              <ArrowLeft className="mr-1.5 size-4" />
              {backLabel ?? "Back"}
            </Button>
          </Link>
        )}
      </div>
      <div className="flex items-center gap-3">
        {skipHref && (
          <Link href={skipHref}>
            <Button variant="ghost" size="sm" className={TOUCH_TARGET}>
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
