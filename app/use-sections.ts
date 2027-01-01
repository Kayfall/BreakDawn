import { useEffect, useState } from "react";

const requests = new Map<number, Promise<string[]>>();
export function load(id: number) {
  let request = requests.get(id);
  if (!request) {
    request = fetch("/sections/" + id)
      .then(async (response) => {
        if (!response.ok) throw Error("Unable to load section");
        return (await response.json()) as string[];
      })
      .catch((error) => {
        requests.delete(id);
        throw error;
      });
    requests.set(id, request);
  }
  return request;
}

// Keep finished sections across chapter, bookmark and footnote navigation.
// A late response can populate the cache but cannot change the active chapter.
export function useSections(
  initial: string[],
  chapter: number,
  notes: boolean,
  marks: string[] | null,
) {
  const [sections, setSections] = useState<Record<number, string[]>>({
    1: initial,
  });
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false);
    const ids = new Set([chapter]);
    if (notes) ids.add(32);
    marks?.forEach((id) => ids.add(Number(id.split("-")[0])));
    for (const id of ids) {
      if (sections[id]) continue;
      load(id).then(
        (paragraphs) => {
          if (current) setSections((prev) => ({ ...prev, [id]: paragraphs }));
        },
        () => {
          if (current) setFailed(true);
        },
      );
    }
    return () => {
      current = false;
    };
  }, [chapter, notes, marks, attempt]);
  return { sections, failed, retry: () => retry((n) => n + 1) };
}
