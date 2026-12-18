-- Restrict finance and internal project tables to verified administrators.
-- Server-side finance functions continue to work through the service role after their own admin check.
drop policy if exists "authenticated manage categories" on public.categories;
drop policy if exists "authenticated read categories" on public.categories;
create policy "Admins manage categories" on public.categories
  for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

drop policy if exists "authenticated manage operations" on public.operations;
create policy "Admins manage operations" on public.operations
  for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

drop policy if exists "authenticated manage participants" on public.participants;
create policy "Admins manage participants" on public.participants
  for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

drop policy if exists "authenticated manage project participants" on public.project_participants;
create policy "Admins manage project participants" on public.project_participants
  for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

drop policy if exists "authenticated manage projects" on public.projects;
create policy "Admins manage projects" on public.projects
  for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

-- This diagnostic function is not used by the application; it exposes financial integrity details.
revoke all on function public.check_finance_integrity(uuid) from public, anon, authenticated;
grant execute on function public.check_finance_integrity(uuid) to service_role, postgres;

-- Trigger functions are invoked by PostgreSQL triggers, not by direct API calls.
revoke all on function public.log_price_item_price_change() from public, anon, authenticated;
grant execute on function public.log_price_item_price_change() to service_role, postgres;
