"use client";

import { useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

interface PersonaFormProps {
  companyId: string;
  companyName: string;
  initialValues: {
    ai_name: string;
    ai_greeting: string;
    ai_sign_off: string;
    handoff_mode: string;
    ai_avatar_url: string;
  };
}

export function PersonaForm({
  companyId,
  companyName,
  initialValues,
}: PersonaFormProps) {
  const supabase = createClient();
  const [aiName, setAiName] = useState(initialValues.ai_name);
  const [greeting, setGreeting] = useState(initialValues.ai_greeting);
  const [signOff, setSignOff] = useState(initialValues.ai_sign_off);
  const [handoffMode, setHandoffMode] = useState(initialValues.handoff_mode);
  const [avatarUrl, setAvatarUrl] = useState(initialValues.ai_avatar_url);
  const [saving, setSaving] = useState(false);

  const handleNameChange = useCallback(
    (newName: string) => {
      const oldName = aiName;
      setAiName(newName);
      if (greeting.includes(oldName)) {
        setGreeting(greeting.replace(oldName, newName));
      }
    },
    [aiName, greeting]
  );

  const handleSave = useCallback(async () => {
    if (!aiName.trim()) {
      toast.error("Your AI needs a name");
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from("companies")
        .update({
          ai_name: aiName.trim(),
          ai_greeting: greeting.trim(),
          ai_sign_off: signOff.trim(),
          handoff_mode: handoffMode,
          ai_avatar_url: avatarUrl.trim() || null,
        })
        .eq("id", companyId);

      if (error) throw error;
      toast.success("AI persona saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save persona"
      );
    } finally {
      setSaving(false);
    }
  }, [aiName, greeting, signOff, handoffMode, avatarUrl, companyId, supabase]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>AI Identity</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ai-name">
              What should we call your AI receptionist?
            </Label>
            <Input
              id="ai-name"
              placeholder="e.g. Alex, Sam, Jordan"
              value={aiName}
              onChange={(e) => handleNameChange(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              This is how the AI will introduce itself to callers and chat
              visitors.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ai-avatar">Profile Picture URL</Label>
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Avatar preview"
                  className="size-10 rounded-full object-cover border"
                />
              ) : (
                <div className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold text-sm">
                  {aiName?.[0] ?? "A"}
                </div>
              )}
              <Input
                id="ai-avatar"
                placeholder="https://example.com/photo.jpg"
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                className="flex-1"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              A friendly face makes the chat feel more personal. Paste a URL
              to a headshot or avatar image.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ai-greeting">
              How should your AI greet callers?
            </Label>
            <Textarea
              id="ai-greeting"
              rows={3}
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Use {"{ai_name}"} and {"{company_name}"} as placeholders.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ai-signoff">Sign-off message</Label>
            <Textarea
              id="ai-signoff"
              rows={2}
              value={signOff}
              onChange={(e) => setSignOff(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Used at the end of conversations to check if the customer needs
              anything else.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Booking Mode</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <button
            type="button"
            onClick={() => setHandoffMode("auto")}
            className={`w-full rounded-lg border p-4 text-left transition-colors ${
              handoffMode === "auto"
                ? "border-primary bg-primary/5"
                : "border-border hover:border-muted-foreground/50"
            }`}
          >
            <p className="font-medium">Book automatically</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The AI books appointments directly on your calendar. Best for
              companies that want hands-off scheduling.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setHandoffMode("rep")}
            className={`w-full rounded-lg border p-4 text-left transition-colors ${
              handoffMode === "rep"
                ? "border-primary bg-primary/5"
                : "border-border hover:border-muted-foreground/50"
            }`}
          >
            <p className="font-medium">Notify me to confirm</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The AI collects all the info and sends you an email. You confirm
              the booking manually. Best for companies that want to review
              before committing.
            </p>
          </button>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving}>
        {saving && <Loader2 className="mr-1.5 size-4 animate-spin" />}
        Save Persona
      </Button>
    </div>
  );
}
