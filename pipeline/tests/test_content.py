import numpy as np

from content import content_neighbours, content_similarity
from scoring import SCALE, rank, score, top_neighbours


def test_movies_with_the_same_traits_are_closest():
    genome = np.array(
        [[0.9, 0.1, 0.5], [0.8, 0.2, 0.5], [0.1, 0.9, 0.5], [0.2, 0.8, 0.5]], dtype=np.float32
    )
    similarity = content_similarity(genome)
    assert similarity[0].argmax() == 1
    assert similarity[2].argmax() == 3


def test_neighbour_weights_share_one_scale_and_are_never_negative():
    similarity = np.array([[0, 0.5, 0.25, -0.5], [0.5, 0, 0, 0], [0.25, 0, 0, 0], [-0.5, 0, 0, 0]])
    indices, weights = top_neighbours(similarity, k=3)
    assert indices[0].tolist() == [1, 2, 3]
    assert weights[0].tolist() == [SCALE // 2, SCALE // 4, 0]
    assert weights[2].tolist()[0] == SCALE // 4


def test_seeds_are_not_recommended_back():
    similarity = np.array([[0, 0.9, 0.2], [0.9, 0, 0.4], [0.2, 0.4, 0]])
    neighbours = top_neighbours(similarity, k=2)
    scores = score([0, 1], neighbours, neighbours, alpha=0.5, count=3)
    assert rank(scores, 10) == [2]


def test_movies_without_tag_scores_are_left_out_of_content_matches():
    genome = np.array([[0.9, 0.1, 0.5], [0.8, 0.2, 0.5], [0.1, 0.9, 0.5]], dtype=np.float32)
    has_content = np.array([True, False, True, True])
    indices, weights = content_neighbours(genome, has_content, k=2)
    assert weights[1].tolist() == [0, 0]
    assert indices[0].tolist() == [2, 3]
    assert 1 not in indices[has_content]
