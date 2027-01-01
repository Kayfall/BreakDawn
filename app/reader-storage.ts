import type { SupabaseClient } from "@supabase/supabase-js";
import { validItem, type Change, type Items } from "./library";

export async function storage(
  db: SupabaseClient,
  owner: string,
  body: { owner?: string; changes?: Change[] },
) {
  const table = () => db.from("reader_items");
  if (body.owner && body.owner !== owner) return { error: 409 };
  if (body.changes === undefined) {
    const items: Items = {};
    let after = "";
    while (true) {
      const query = table()
        .select("key,value")
        .eq("owner", owner)
        .order("key")
        .limit(500);
      if (after) query.gt("key", after);
      const { data, error } = await query;
      if (error) return { error: 503 };
      for (const row of data) if (validItem(row)) items[row.key] = row.value;
      if (data.length < 500) break;
      after = data.at(-1)!.key;
    }
    return { items };
  }
  const list = body.changes;
  if (
    body.owner !== owner ||
    !Array.isArray(list) ||
    !list.length ||
    list.length > 500 ||
    !list.every((c) => c && validItem(c))
  )
    return { error: 400 };
  const remove = list[0].value === null;
  if (list.some((c) => (c.value === null) !== remove)) return { error: 400 };
  const { error } = remove
    ? await table()
        .delete()
        .eq("owner", owner)
        .in(
          "key",
          list.map((c) => c.key),
        )
    : await table().upsert(
        list.map(({ key, value }) => ({ owner, key, value })),
      );
  return error ? { error: 503 } : {};
}
