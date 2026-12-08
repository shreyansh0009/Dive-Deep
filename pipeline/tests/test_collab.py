import numpy as np

from collab import ease, gram_matrix


def test_ease_columns_are_the_ridge_regression_for_each_movie():
    rng = np.random.default_rng(0)
    likes = (rng.random((60, 6)) < 0.4).astype(float)
    gram = likes.T @ likes
    strength = 3.0
    weights = ease(gram, strength)

    for target in range(6):
        others = [i for i in range(6) if i != target]
        expected = np.linalg.solve(
            gram[np.ix_(others, others)] + strength * np.eye(5), gram[others, target]
        )
        np.testing.assert_allclose(weights[others, target], expected)


def test_gram_matrix_counts_users_who_liked_both():
    users = np.array([7, 7, 9, 9, 9])
    items = np.array([0, 1, 0, 1, 2])
    assert gram_matrix(users, items, 3).tolist() == [[2, 2, 1], [2, 2, 1], [1, 1, 1]]
