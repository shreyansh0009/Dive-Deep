import json

from make_fixture import FIXTURE, build


def test_committed_parity_fixture_matches_python_scoring():
    committed = json.loads(FIXTURE.read_text(encoding="utf-8"))
    assert committed == build(), "run: uv run python pipeline/make_fixture.py"
