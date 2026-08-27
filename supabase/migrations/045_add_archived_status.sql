-- Add "archived" to lead status so leads can be soft-deleted instead of hard-deleted
alter table leads drop constraint if exists leads_status_check;
alter table leads add constraint leads_status_check
  check (status in ('new','qualified','quoted','booked','handed_off','lost','tracking','unqualified','sales_call','archived'));
