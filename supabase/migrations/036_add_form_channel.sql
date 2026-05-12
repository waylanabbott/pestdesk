-- Allow 'form' as a lead channel
alter table leads drop constraint if exists leads_channel_check;
alter table leads add constraint leads_channel_check check (channel in ('chat', 'voice', 'sms', 'form'));

-- Same for messages
alter table messages drop constraint if exists messages_channel_check;
alter table messages add constraint messages_channel_check check (channel in ('chat', 'voice', 'sms', 'form'));
