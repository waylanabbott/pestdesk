-- Product catalog for chemical/product tracking
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  active_ingredient text,
  epa_number text,
  barcode_value text,
  category text DEFAULT 'insecticide',
  unit text DEFAULT 'oz',
  cost_per_unit numeric(10,2),
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_products_company ON products(company_id);
CREATE INDEX idx_products_barcode ON products(barcode_value) WHERE barcode_value IS NOT NULL;
CREATE INDEX idx_products_epa ON products(epa_number) WHERE epa_number IS NOT NULL;

ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "products_company_access" ON products
  FOR ALL USING (
    company_id IN (SELECT id FROM companies WHERE user_id = auth.uid())
  );

CREATE POLICY "products_service_access" ON products
  FOR ALL USING (true)
  WITH CHECK (true);

-- Junction table for products used on a visit
CREATE TABLE IF NOT EXISTS visit_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visit_id uuid NOT NULL REFERENCES service_visits(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  quantity_used numeric(10,2),
  application_location text,
  dilution_rate text,
  target_pest text,
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_visit_products_visit ON visit_products(visit_id);
CREATE INDEX idx_visit_products_product ON visit_products(product_id);

ALTER TABLE visit_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "visit_products_company_access" ON visit_products
  FOR ALL USING (
    visit_id IN (
      SELECT sv.id FROM service_visits sv
      WHERE sv.company_id IN (SELECT id FROM companies WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "visit_products_service_access" ON visit_products
  FOR ALL USING (true)
  WITH CHECK (true);
