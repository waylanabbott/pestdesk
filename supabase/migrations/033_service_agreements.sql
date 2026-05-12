-- Contract templates (reusable, per-company)
CREATE TABLE IF NOT EXISTS contract_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  body_template text NOT NULL DEFAULT '',
  variables jsonb DEFAULT '[]',
  is_default boolean DEFAULT false,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_contract_templates_company ON contract_templates(company_id);

ALTER TABLE contract_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "contract_templates_company_access" ON contract_templates
  FOR ALL USING (
    company_id IN (SELECT id FROM companies WHERE user_id = auth.uid())
  );

CREATE POLICY "contract_templates_service_access" ON contract_templates
  FOR ALL USING (true)
  WITH CHECK (true);

-- Service agreements (generated from templates, sent for signature)
CREATE TABLE IF NOT EXISTS service_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  template_id uuid REFERENCES contract_templates(id) ON DELETE SET NULL,
  service_plan_id uuid REFERENCES service_plans(id) ON DELETE SET NULL,
  title text NOT NULL,
  body_html text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'sent', 'signed', 'expired', 'cancelled')),
  start_date date,
  end_date date,
  auto_renew boolean DEFAULT false,
  cancellation_terms text,
  signed_at timestamptz,
  signed_by_name text,
  signed_by_ip text,
  signed_by_user_agent text,
  sent_at timestamptz,
  signing_token uuid DEFAULT gen_random_uuid() UNIQUE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_service_agreements_company ON service_agreements(company_id);
CREATE INDEX idx_service_agreements_customer ON service_agreements(customer_id);
CREATE UNIQUE INDEX idx_service_agreements_token ON service_agreements(signing_token);

ALTER TABLE service_agreements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "agreements_company_access" ON service_agreements
  FOR ALL USING (
    company_id IN (SELECT id FROM companies WHERE user_id = auth.uid())
  );

CREATE POLICY "agreements_service_access" ON service_agreements
  FOR ALL USING (true)
  WITH CHECK (true);

-- Link service plans to their agreement
ALTER TABLE service_plans ADD COLUMN IF NOT EXISTS agreement_id uuid REFERENCES service_agreements(id);
