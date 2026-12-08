drop policy if exists "Admins and moderators can update payments" on public.payments;

create policy "Admins can update any and moderators recent payments"
  on public.payments for update to authenticated
  using (
    exists (
      select 1
      from public.user_roles as role_record
      where role_record.user_id = (select auth.uid())
        and (
          role_record.role::text = 'admin'
          or (
            role_record.role::text = 'moderator'
            and public.payments.date between
              (timezone('Asia/Manila', now())::date - 1)
              and timezone('Asia/Manila', now())::date
          )
        )
    )
  )
  with check (
    exists (
      select 1
      from public.user_roles as role_record
      where role_record.user_id = (select auth.uid())
        and (
          role_record.role::text = 'admin'
          or (
            role_record.role::text = 'moderator'
            and public.payments.date between
              (timezone('Asia/Manila', now())::date - 1)
              and timezone('Asia/Manila', now())::date
          )
        )
    )
  );
