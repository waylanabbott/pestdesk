"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";

export function ServiceAreaSection({
  companyId,
  initialArea,
}: {
  companyId: string;
  initialArea: string | null;
}) {
  const [area, setArea] = useState(initialArea ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    setSaving(true);
    const supabase = createClient();
    await supabase
      .from("companies")
      .update({ service_area: area || null })
      .eq("id", companyId);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Service Area</CardTitle>
        <p className="text-sm text-muted-foreground">
          Define the areas your company services. The AI will verify a
          customer's address is within your service area before quoting or
          booking. Be as specific as you want — zip codes, cities, counties, or
          a general description all work.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <Textarea
          value={area}
          onChange={(e) => setArea(e.target.value)}
          placeholder="e.g. Las Vegas Valley and Henderson, NV. Zip codes: 89002, 89011, 89012, 89014, 89015, 89044, 89052, 89074, 89101 through 89183. We also cover Boulder City and Summerlin."
          rows={4}
        />
        <div className="flex items-center gap-3">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
          {saved && (
            <span className="text-sm text-green-600">
              Saved — your bot will check service area on the next conversation.
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
