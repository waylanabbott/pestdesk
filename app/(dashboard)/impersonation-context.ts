"use client";

import { createContext, useContext } from "react";

export interface ImpersonatedCompany {
  id: string;
  name: string;
  logoUrl: string | null;
}

// Lets the admin page tell the dashboard shell which company is being viewed
// the moment Enter or Exit succeeds, so the sidebar and the "Viewing as"
// banner do not wait for the shell's own status check.
export const ImpersonationContext = createContext<
  (company: ImpersonatedCompany | null) => void
>(() => {});

export function useSetImpersonation() {
  return useContext(ImpersonationContext);
}
