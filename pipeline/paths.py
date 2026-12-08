from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
ML_DIR = RAW / "ml-32m"
GENOME_DIR = RAW / "genome-2021"
BUILD = ROOT / "data" / "build"
EXPORT = ROOT / "data" / "export"
