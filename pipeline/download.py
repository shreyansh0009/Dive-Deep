"""Fetch the two GroupLens datasets and extract only the files we use."""

import hashlib
import shutil
import subprocess
import zipfile
from pathlib import Path

from paths import GENOME_DIR, ML_DIR

BASE = "https://files.grouplens.org/datasets"
ML_URL = f"{BASE}/movielens/ml-32m.zip"
GENOME_URL = f"{BASE}/tag-genome-2021/genome_2021.zip"

ML_FILES = ["ratings.csv", "movies.csv", "links.csv", "README.txt"]
GENOME_FILES = ["scores/tagdl.csv", "raw/tags.json", "raw/metadata.json"]


def fetch(url: str, dest: Path) -> None:
    if dest.exists():
        print(f"already downloaded: {dest.name}")
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    partial = dest.with_suffix(dest.suffix + ".part")
    subprocess.run(
        ["curl", "--fail", "--location", "--silent", "--show-error",
         "--retry", "5", "--continue-at", "-", "--output", str(partial), url],
        check=True,
    )
    partial.rename(dest)


def md5(path: Path) -> str:
    digest = hashlib.md5()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            digest.update(block)
    return digest.hexdigest()


def verify_movielens(archive: Path) -> None:
    published = subprocess.run(
        ["curl", "--fail", "--silent", "--show-error", ML_URL + ".md5"],
        check=True, capture_output=True, text=True,
    ).stdout.lower()
    actual = md5(archive)
    if actual not in published:
        raise SystemExit(f"checksum mismatch for {archive.name}: got {actual}, expected {published}")
    print(f"checksum ok: {archive.name}")


def extract(archive: Path, wanted: list[str], target: Path) -> None:
    """Copy members whose path ends with a wanted name to target/<wanted name>."""
    with zipfile.ZipFile(archive) as bundle:
        for name in wanted:
            matches = [
                member for member in bundle.namelist()
                if (member == name or member.endswith("/" + name)) and "__MACOSX" not in member
            ]
            if len(matches) != 1:
                raise SystemExit(f"expected one '{name}' in {archive.name}, found {matches}")
            out = target / name
            out.parent.mkdir(parents=True, exist_ok=True)
            with bundle.open(matches[0]) as source, out.open("wb") as sink:
                shutil.copyfileobj(source, sink)
            print(f"extracted {name}")


def main() -> None:
    ml_zip = ML_DIR / "ml-32m.zip"
    fetch(ML_URL, ml_zip)
    verify_movielens(ml_zip)
    extract(ml_zip, ML_FILES, ML_DIR)

    genome_zip = GENOME_DIR / "genome_2021.zip"
    fetch(GENOME_URL, genome_zip)
    extract(genome_zip, GENOME_FILES, GENOME_DIR)


if __name__ == "__main__":
    main()
