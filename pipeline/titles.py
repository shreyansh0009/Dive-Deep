"""Title cleanup and search matching. `lib/search.ts` mirrors `normalise`."""

import re
import unicodedata

YEAR = re.compile(r"\s*\((\d{4})(?:[-–]\d{0,4})?\)\s*$")
TRAILING_ARTICLE = re.compile(r"^(.*), (The|A|An|La|Le|Les|El|Il|Los|Las|Der|Die|Das|L')$")


def parse_title(raw: str) -> tuple[str, int | None]:
    """'Matrix, The (1999)' -> ('The Matrix', 1999)."""
    text = raw.strip()
    year = None
    found = YEAR.search(text)
    if found:
        year = int(found.group(1))
        text = text[: found.start()]
    head, separator, rest = text.partition(" (")
    article = TRAILING_ARTICLE.match(head)
    if article:
        name, word = article.groups()
        joiner = "" if word.endswith("'") else " "
        head = f"{word}{joiner}{name}"
    return head + separator + rest, year


def normalise(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text)
    plain = "".join(c for c in decomposed if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", plain.lower()).strip()


def search(query: str, titles: list[str], likes: list[int], limit: int = 8) -> list[int]:
    """Movies containing every query word; title-prefix matches first, then popularity."""
    wanted = normalise(query)
    if not wanted:
        return []
    words = wanted.split()
    hits = []
    for index, title in enumerate(titles):
        name = normalise(title)
        if not all(word in name for word in words):
            continue
        bare = re.sub(r"^(the|a|an) ", "", name)
        if wanted in (name, bare):
            tier = 0
        elif name.startswith(wanted) or bare.startswith(wanted):
            tier = 1
        else:
            tier = 2
        hits.append((tier, -likes[index], index))
    return [index for _, _, index in sorted(hits)[:limit]]
