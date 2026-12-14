alter table public.orders
  alter column customer_name drop not null;

notify pgrst, 'reload schema';
