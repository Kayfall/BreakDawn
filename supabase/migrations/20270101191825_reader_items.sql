-- Each update affects only one reader's selected items, never a whole account snapshot.
create table public.reader_items (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null check (length(key) <= 90 and key ~ '^(position|size|theme|sync|((bookmark|note|episode):[0-9]+-[0-9]+)|(highlight:[0-9]+-[0-9]+:[0-9]+:[0-9]+))$'),
  value text not null check (char_length(value) between 1 and 8000),
  primary key (owner, key)
);
alter table public.reader_items enable row level security;
revoke all on public.reader_items from public, anon, authenticated;
grant select, insert, update, delete on public.reader_items to authenticated;
create policy "Readers manage only their own study items" on public.reader_items
  for all to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner);
