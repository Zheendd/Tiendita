alter table public.products
  add column if not exists variant_stock jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
