"""Make an explicit private snapshot or restore into a fresh database path."""
import argparse
import os
from pathlib import Path
import sqlite3


def copy_db(source, target):
    source = source.resolve(strict=True)
    target = target.resolve()
    if target.is_relative_to(Path(__file__).resolve().parents[1]):
        raise ValueError("Choose a private destination outside the project.")
    with sqlite3.connect(source.as_uri() + "?mode=ro", uri=True) as db:
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if not {"accounts", "circles", "members", "notices", "patterns"} <= tables:
            raise ValueError("Unrecognized Aegis database.")
        fd = os.open(target, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        os.close(fd)
        dest = sqlite3.connect(target)
        try:
            db.backup(dest)
            if dest.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("Database integrity check failed.")
            if dest.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("Database relationships are inconsistent.")
        finally:
            dest.close()
    db.close()
    print("Verified private copy. Protect this file and keep account keys separately.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("destination", type=Path)
    parser.add_argument("--source", type=Path, default=Path(os.environ.get(
        "AEGIS_DATABASE", Path.home() / "AppData" / "Local" / "Aegis" / "accounts.sqlite")))
    args = parser.parse_args()
    copy_db(args.source, args.destination)
