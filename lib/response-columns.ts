// Column lists for responses that reach the browser, so a screen only gets
// the fields it shows. Shared by the API routes and server pages for the same
// screen.

// components/customers/customer-detail.tsx. No Stripe ids, portal token or
// internal links.
export const CUSTOMER_DETAIL_COLUMNS =
  "id, company_id, first_name, last_name, email, phone, address_line1, address_city, address_state, address_zip, notes, access_notes, status, card_on_file, card_last4, card_brand, card_exp_month, card_exp_year";

// The contracts page and Settings > Contracts.
export const TEMPLATE_COLUMNS = "id, name, body_template, variables, is_default, active";
