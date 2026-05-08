-- Invoices
create table invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references companies(id) on delete cascade not null,
  customer_id uuid references customers(id) on delete cascade not null,
  visit_id uuid references service_visits(id),
  invoice_number text not null,
  status text check (status in ('draft','sent','paid','overdue','void')) default 'draft',
  subtotal numeric(10,2) not null default 0,
  tax_rate numeric(5,4) default 0,
  tax_amount numeric(10,2) default 0,
  total numeric(10,2) not null default 0,
  amount_paid numeric(10,2) default 0,
  payment_method text check (payment_method in ('card','cash','check','zelle','ach','other')) default null,
  payment_reference text,
  due_date date,
  paid_at timestamptz,
  sent_at timestamptz,
  notes text,
  stripe_invoice_id text,
  stripe_payment_intent_id text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Line items
create table invoice_line_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references invoices(id) on delete cascade not null,
  description text not null,
  quantity numeric(10,2) default 1,
  unit_price numeric(10,2) not null,
  total numeric(10,2) not null,
  service_id uuid references services(id),
  created_at timestamptz default now()
);

-- RLS
alter table invoices enable row level security;
alter table invoice_line_items enable row level security;

create policy "invoices: own company only" on invoices
  for all using (company_id in (select id from companies where user_id = auth.uid()));
create policy "invoices: insert own company" on invoices
  for insert with check (company_id in (select id from companies where user_id = auth.uid()));

create policy "invoice_line_items: own company only" on invoice_line_items
  for all using (invoice_id in (select id from invoices where company_id in (select id from companies where user_id = auth.uid())));
create policy "invoice_line_items: insert own company" on invoice_line_items
  for insert with check (invoice_id in (select id from invoices where company_id in (select id from companies where user_id = auth.uid())));

-- Indexes
create index idx_invoices_company on invoices(company_id);
create index idx_invoices_customer on invoices(customer_id);
create index idx_invoices_status on invoices(company_id, status);
create index idx_invoices_visit on invoices(visit_id);
create index idx_invoices_number on invoices(company_id, invoice_number);
create index idx_invoice_line_items_invoice on invoice_line_items(invoice_id);

-- Sequence for invoice numbers per company
create or replace function next_invoice_number(p_company_id uuid)
returns text as $$
declare
  last_num int;
begin
  select coalesce(max(cast(regexp_replace(invoice_number, '[^0-9]', '', 'g') as int)), 0)
    into last_num
    from invoices
    where company_id = p_company_id;
  return 'INV-' || lpad((last_num + 1)::text, 5, '0');
end;
$$ language plpgsql;
