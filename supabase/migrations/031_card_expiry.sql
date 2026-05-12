ALTER TABLE customers ADD COLUMN IF NOT EXISTS card_exp_month smallint;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS card_exp_year smallint;
