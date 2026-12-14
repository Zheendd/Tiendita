alter table public.products
add column if not exists category text not null default 'Otros';

notify pgrst, 'reload schema';
