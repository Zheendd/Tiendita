alter table public.orders
  drop constraint if exists orders_status_check;

update public.orders
set status = 'pending'
where status is null or status not in ('pending', 'completed');

alter table public.orders
  add constraint orders_status_check check (status in ('pending', 'completed')),
  alter column status set default 'pending',
  alter column status set not null;

notify pgrst, 'reload schema';
