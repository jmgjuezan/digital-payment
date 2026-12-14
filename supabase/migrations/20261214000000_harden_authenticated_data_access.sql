drop policy if exists "Authenticated users can read payments" on public.payments;
create policy "Users can read own payments and managers can read all"
  on public.payments for select to authenticated
  using (
    payments.created_by = (
      select role_record.email
      from public.user_roles as role_record
      where role_record.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.user_roles as role_record
      where role_record.user_id = (select auth.uid())
        and role_record.role::text in ('admin', 'moderator')
    )
  );

drop policy if exists "Authenticated users can add balances" on public.balances;
create policy "Admins and moderators can add balances"
  on public.balances for insert to authenticated
  with check (
    exists (
      select 1
      from public.user_roles as role_record
      where role_record.user_id = (select auth.uid())
        and role_record.role::text in ('admin', 'moderator')
    )
  );
