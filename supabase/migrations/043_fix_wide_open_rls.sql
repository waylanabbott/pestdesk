-- CRITICAL: Remove USING(true) "service access" policies that allow any authenticated
-- user to read/write ALL companies' data on products, visit_products,
-- contract_templates, and service_agreements.

-- products
drop policy if exists "products_service_access" on products;

-- visit_products
drop policy if exists "visit_products_service_access" on visit_products;

-- contract_templates
drop policy if exists "contract_templates_service_access" on contract_templates;

-- service_agreements
drop policy if exists "agreements_service_access" on service_agreements;
