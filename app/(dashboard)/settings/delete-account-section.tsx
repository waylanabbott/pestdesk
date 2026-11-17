"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2 } from "lucide-react";

export function DeleteAccountSection({ companyName, isAdmin }: { companyName: string; isAdmin?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleDelete() {
    if (confirmation !== "DELETE") return;
    setDeleting(true);
    setDeleteError(null);
    const res = await fetch("/api/account/delete", { method: "DELETE" });
    if (res.ok) {
      router.push(isAdmin ? "/admin" : "/login");
    } else {
      setDeleting(false);
      setDeleteError("Failed to delete account. Please try again.");
    }
  }

  return (
    <Card className="ring-destructive/30">
      <CardHeader>
        <CardTitle className="text-destructive">Danger Zone</CardTitle>
      </CardHeader>
      <CardContent>
        {!open ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Delete this account</p>
              <p className="text-xs text-muted-foreground">
                Permanently delete {companyName} and all associated data. This cannot be undone.
              </p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              className="pointer-coarse:h-11 pointer-coarse:px-3"
              onClick={() => setOpen(true)}
            >
              <Trash2 className="mr-2 size-4" />
              Delete Account
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm dark:bg-red-950/20">
              <p className="font-medium text-destructive">This will permanently delete:</p>
              <ul className="mt-2 list-inside list-disc text-muted-foreground">
                <li>Company profile and settings</li>
                <li>All leads and conversations</li>
                <li>All customers and service plans</li>
                <li>All invoices and appointments</li>
                <li>All services and route zones</li>
              </ul>
            </div>
            <div>
              <p className="mb-2 text-sm">
                Type <span className="font-mono font-bold">DELETE</span> to confirm:
              </p>
              <Input
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="DELETE"
                className="max-w-xs"
              />
            </div>
            {deleteError && (
              <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {deleteError}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button
                variant="destructive"
                disabled={confirmation !== "DELETE" || deleting}
                onClick={handleDelete}
              >
                {deleting ? "Deleting..." : "Permanently Delete Account"}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setOpen(false);
                  setConfirmation("");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
