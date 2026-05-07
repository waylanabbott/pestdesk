"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";

export function ServicePitchSection({
  companyId,
  initialPitch,
}: {
  companyId: string;
  initialPitch: string | null;
}) {
  const [pitch, setPitch] = useState(initialPitch ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    setSaving(true);
    const supabase = createClient();
    await supabase
      .from("companies")
      .update({ service_pitch: pitch || null })
      .eq("id", companyId);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Service Pitch</CardTitle>
        <p className="text-sm text-muted-foreground">
          What makes your service worth it? The bot uses this to explain
          your treatment to customers <strong>before</strong> giving a
          price — so they understand the value, not just the number. Write
          it like you'd explain it to a homeowner at the door.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        <Textarea
          value={pitch}
          onChange={(e) => setPitch(e.target.value)}
          placeholder={`e.g. We don't just spray baseboards — we do a full interior and exterior treatment. Inside, we target entry points, nesting areas, and hidden harborages. Outside, we treat a 3-foot perimeter around the foundation, eaves, window frames, and any cracks or gaps.

Every visit includes prevention for ants, spiders, scorpions, roaches, and other common pests — not just the one you called about. We use products that are safe for kids and pets, and every treatment comes with a satisfaction guarantee. If pests come back between visits, so do we — at no extra charge.`}
          rows={8}
        />
        <div className="flex items-center gap-3">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
          {saved && (
            <span className="text-sm text-green-600">
              Saved — your bot will use this to sell your service.
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
