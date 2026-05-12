"use client";

import { ServicesForm, type Service } from "@/components/setup/ServicesForm";
import { TechniciansForm, type Technician } from "@/components/setup/TechniciansForm";
import { Separator } from "@/components/ui/separator";

interface ServicesSectionProps {
  companyId: string;
  initialServices: Service[];
  initialWebsiteUrl: string;
  initialTechnicians: Technician[];
}

export function ServicesSection({
  companyId,
  initialServices,
  initialWebsiteUrl,
  initialTechnicians,
}: ServicesSectionProps) {
  return (
    <div className="space-y-6">
      <ServicesForm
        companyId={companyId}
        initialServices={initialServices}
        initialWebsiteUrl={initialWebsiteUrl}
      />
      <Separator />
      <TechniciansForm
        companyId={companyId}
        initialTechnicians={initialTechnicians}
      />
    </div>
  );
}
