"use client";

import { PersonaForm } from "@/components/setup/PersonaForm";

interface PersonaSectionProps {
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

export function PersonaSection(props: PersonaSectionProps) {
  return <PersonaForm {...props} />;
}
