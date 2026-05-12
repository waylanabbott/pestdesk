"use client";

import { ImportBusiness } from "@/components/setup/ImportBusiness";

interface WebsiteImportSectionProps {
  companyId: string;
  hasGBP: boolean;
  hasWebsite: boolean;
  websiteUrl: string | null;
}

export function WebsiteImportSection(props: WebsiteImportSectionProps) {
  return <ImportBusiness {...props} />;
}
