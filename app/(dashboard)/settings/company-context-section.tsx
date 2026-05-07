"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";

export function CompanyContextSection({
  companyId,
  initialContext,
}: {
  companyId: string;
  initialContext: string | null;
}) {
  const [context, setContext] = useState(initialContext ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    setSaving(true);
    const supabase = createClient();
    await supabase
      .from("companies")
      .update({ company_context: context || null })
      .eq("id", companyId);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Bot Knowledge</CardTitle>
        <p className="text-sm text-muted-foreground">
          Extra context your AI receptionist knows about your business — guarantees,
          licensing, hours, eco-friendly products, etc. This is auto-filled when you
          scan your website, but you can edit it anytime.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <Textarea
          value={context}
          onChange={(e) => setContext(e.target.value)}
          placeholder="e.g. The company offers free inspections. They use earth-friendly products safe for pets and children. Licensed in Nevada (#6763). Open Mon-Fri 8am-6pm, Sat 8am-2pm. They offer a satisfaction guarantee on all treatments."
          rows={5}
        />
        <div className="flex items-center gap-3">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
          {saved && (
            <span className="text-sm text-green-600">Saved — your bot will use this on the next conversation.</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
