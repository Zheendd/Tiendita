alter table public.products
  add column if not exists carousel_name text;

create index if not exists products_carousel_name_idx
  on public.products (carousel_name)
  where carousel_name is not null;

notify pgrst, 'reload schema';
