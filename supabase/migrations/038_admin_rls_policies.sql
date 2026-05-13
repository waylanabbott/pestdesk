-- Allow admin users full access when impersonating companies
-- Uses JWT email claim to identify admins

create policy "admin: full access to services"
  on services for all
  using (auth.jwt() ->> 'email' in ('waylan@getdavid.ai', 'waylan.abbott@gmail.com'));

create policy "admin: full access to leads"
  on leads for all
  using (auth.jwt() ->> 'email' in ('waylan@getdavid.ai', 'waylan.abbott@gmail.com'));

create policy "admin: full access to messages"
  on messages for all
  using (auth.jwt() ->> 'email' in ('waylan@getdavid.ai', 'waylan.abbott@gmail.com'));

create policy "admin: full access to appointments"
  on appointments for all
  using (auth.jwt() ->> 'email' in ('waylan@getdavid.ai', 'waylan.abbott@gmail.com'));

create policy "admin: full access to companies"
  on companies for all
  using (auth.jwt() ->> 'email' in ('waylan@getdavid.ai', 'waylan.abbott@gmail.com'));
