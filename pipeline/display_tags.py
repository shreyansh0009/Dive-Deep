"""Which tags are worth showing to people.

All tags still take part in similarity. These lists only affect the "Your taste"
and "Why" text, which should describe a film, not rate it or file it.
"""

HIDDEN = {
    # opinions
    "awesome", "bad", "beautiful", "boring", "boring!", "brilliant", "cool", "crappy sequel",
    "dumb", "entertaining", "excellent", "excellent script", "exceptional acting", "good",
    "good acting", "good action", "good dialogue", "good music", "good sequel", "good story",
    "great", "great acting", "great movie", "horrible", "idiotic", "interesting", "lame",
    "masterpiece", "not funny", "overrated", "perfect", "pointless", "stupid", "stupid as hell",
    "stupidity", "underrated", "unfunny", "very good", "very interesting", "waste of time",
    "better than expected", "disappointing", "bad acting", "bad cgi", "bad ending", "bad plot",
    "bad science", "bad script", "bad sequel", "book was better", "funniest movies",
    "guilty pleasure", "not as good as the first", "better than the american version",
    # filing and awards
    "afi 100", "afi 100 (movie quotes)", "criterion", "imdb top 250", "movielens top pick",
    "easily confused with other movie(s) (title)", "watch the credits", "pg", "pg-13",
    "franchise", "series", "sequel", "sequels", "remake", "remade", "story", "plot", "script",
    "oscar", "oscar winner", "special", "life",
}

HIDDEN_PREFIXES = ("oscar (", "nudity", "saturn award")

# Spellings and near-duplicates, mapped to the one we show.
SAME_AS = {
    "sci fi": "sci-fi",
    "scifi": "sci-fi",
    "science fiction": "sci-fi",
    "hillarious": "hilarious",
    "coming of age": "coming-of-age",
    "nonlinear": "non-linear",
    "dystopic future": "dystopia",
    "distopia": "dystopia",
    "twist": "twist ending",
    "surprise ending": "twist ending",
    "plot twist": "twist ending",
    "twists & turns": "twist ending",
    "super hero": "superhero",
    "super-hero": "superhero",
    "superheroes": "superhero",
    "post apocalyptic": "post-apocalyptic",
    "feel good movie": "feel-good",
    "based on book": "based on a book",
    "adapted from:book": "based on a book",
    "based on comic": "based on a comic",
    "adapted from:comic": "based on a comic",
    "based on true story": "based on a true story",
    "true story": "based on a true story",
    "pixar animation": "pixar",
    "animated": "animation",
    "cartoon": "animation",
}


def shown_name(tag: str) -> str | None:
    """The label to display for a tag, or None to keep it out of sight."""
    if tag in HIDDEN or tag.startswith(HIDDEN_PREFIXES):
        return None
    return SAME_AS.get(tag, tag)
