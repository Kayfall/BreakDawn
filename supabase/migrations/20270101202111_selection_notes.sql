-- Preserve paragraph notes and accept independent notes at rendered text offsets.
alter table public.reader_items
  drop constraint reader_items_key_check,
  add constraint reader_items_key_check check (
    length(key) <= 90 and
    key ~ '^(position|size|theme|sync|((bookmark|note|episode):[0-9]+-[0-9]+)|((highlight|note):[0-9]+-[0-9]+:[0-9]+:[0-9]+))$'
  );
