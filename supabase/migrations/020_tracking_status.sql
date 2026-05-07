-- Add "tracking" and "unqualified" to lead status options
alter table leads drop constraint if exists leads_status_check;
alter table leads add constraint leads_status_check
  check (status in ('new','qualified','quoted','booked','handed_off','lost','tracking','unqualified'));
