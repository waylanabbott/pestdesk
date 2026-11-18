"use client";

import { useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Upload, X } from "lucide-react";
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
  // The picture address that failed to load, if any. The chat shows the
  // initial in that case, so the preview does the same.
  const [brokenAvatarUrl, setBrokenAvatarUrl] = useState<string | null>(null);
  const avatarBroken = !!avatarUrl && brokenAvatarUrl === avatarUrl;
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function uploadAvatar(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5 MB");
      return;
    }

    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `${companyId}/avatar.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      setAvatarUrl(`${data.publicUrl}?t=${Date.now()}`);
      toast.success("Avatar uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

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
            <Label>Profile Picture</Label>
            <div className="flex items-start gap-4">
              {avatarUrl ? (
                <div className="relative">
                  {avatarBroken ? (
                    <div className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold text-lg">
                      {aiName?.[0] ?? "A"}
                    </div>
                  ) : (
                    <img
                      src={avatarUrl}
                      alt="Avatar preview"
                      className="size-16 rounded-full object-cover border"
                      onError={() => setBrokenAvatarUrl(avatarUrl)}
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => setAvatarUrl("")}
                    className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ) : (
                <div className="flex size-16 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold text-lg">
                  {aiName?.[0] ?? "A"}
                </div>
              )}
              <div
                className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 transition-colors ${
                  dragOver
                    ? "border-primary bg-primary/5"
                    : "border-muted-foreground/25 hover:border-muted-foreground/50"
                }`}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = e.dataTransfer.files[0];
                  if (file) uploadAvatar(file);
                }}
              >
                {uploading ? (
                  <Loader2 className="size-6 animate-spin text-muted-foreground" />
                ) : (
                  <>
                    <Upload className="size-6 text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                      Drop an image here or click to upload
                    </p>
                    <p className="text-xs text-muted-foreground/60">
                      PNG, JPG up to 5 MB
                    </p>
                  </>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadAvatar(file);
                }}
              />
            </div>
            {avatarBroken ? (
              <p role="alert" className="text-xs text-destructive">
                This picture can&apos;t be loaded, so the chat shows the initial instead.
                Upload it again or remove it.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                A friendly face makes the chat feel more personal.
              </p>
            )}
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
