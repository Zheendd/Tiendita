alter table public.products
add column if not exists compare_at_price numeric(10, 2);

notify pgrst, 'reload schema';
