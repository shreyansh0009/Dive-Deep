// Mirror of `search` in pipeline/titles.py.

export function normalise(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Movies containing every query word; title-prefix matches first, then popularity. */
export function search(query: string, names: string[], likes: number[], limit = 8): number[] {
  const wanted = normalise(query);
  if (!wanted) return [];
  const words = wanted.split(" ");
  const hits: { tier: number; index: number }[] = [];

  names.forEach((name, index) => {
    if (!words.every((word) => name.includes(word))) return;
    const bare = name.replace(/^(the|a|an) /, "");
    const tier =
      wanted === name || wanted === bare ? 0 : name.startsWith(wanted) || bare.startsWith(wanted) ? 1 : 2;
    hits.push({ tier, index });
  });

  hits.sort((a, b) => a.tier - b.tier || likes[b.index] - likes[a.index] || a.index - b.index);
  return hits.slice(0, limit).map((hit) => hit.index);
}
