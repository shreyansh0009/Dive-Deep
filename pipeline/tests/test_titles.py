from titles import parse_title, search


def test_parse_title_moves_the_article_and_splits_the_year():
    assert parse_title("Matrix, The (1999)") == ("The Matrix", 1999)
    assert parse_title("(500) Days of Summer (2009)") == ("(500) Days of Summer", 2009)
    assert parse_title("City of Lost Children, The (Cité des enfants perdus, La) (1995)") == (
        "The City of Lost Children (Cité des enfants perdus, La)",
        1995,
    )


def test_search_prefers_exact_title_then_popularity():
    titles = ["Alien Nation", "Aliens", "Alien", "Amélie"]
    likes = [10, 500, 400, 50]
    assert search("alien", titles, likes) == [2, 1, 0]
    assert search("amelie", titles, likes) == [3]
    assert search("  ", titles, likes) == []
