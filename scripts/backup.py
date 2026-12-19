"""Create a new local snapshot, verify its contents, then publish the ZIP."""
import hashlib
import json
import os
from datetime import datetime
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

root = Path(__file__).resolve().parents[1]
out = Path.home() / "Aegis Backups"
if out.resolve().is_relative_to(root):
    raise ValueError("Choose a working folder outside the backups directory.")
out.mkdir(exist_ok=True)
name = "Aegis-" + datetime.now().strftime("%Y-%m-%d-%H%M%S-%f")
archive = out / (name + ".zip")
partial = out / (name + ".partial")


def fail(error):
    raise error


def inventory():
    paths = {}
    for directory, folders, files in os.walk(root, onerror=fail):
        folders[:] = [d for d in folders if d not in (".git", "__pycache__")]
        for entry in folders + files:
            p = Path(directory) / entry
            if p.is_symlink() or not p.resolve(strict=True).is_relative_to(root):
                raise ValueError(f"Review linked path before backing up: {p}")
        for f in files:
            if f.lower().startswith(".env") or f.lower().endswith((".sqlite", ".sqlite-wal", ".sqlite-shm", ".sqlite-journal", ".p12", ".pfx", ".key", ".jks", ".keystore", ".p8", ".pem")):
                continue
            p = Path(directory) / f
            paths[p.relative_to(root).as_posix()] = p
    for required in ("src/main.tsx", "dist/index.html", "package.json", "Start Aegis.cmd",
                     "public/models/image.onnx", "public/models/text.onnx", "public/models/voice.onnx",
                     "public/models/transcript.onnx"):
        if required not in paths or not paths[required].stat().st_size:
            raise ValueError(f"Missing project file: {required}")
    return paths


def digest(stream):
    return hashlib.file_digest(stream, "sha256").hexdigest()


print("Checking local Aegis files...", flush=True)
files = inventory()
hashes = {}
with ZipFile(partial, "x", ZIP_DEFLATED, compresslevel=1) as z:
    for relative, path in files.items():
        with path.open("rb") as source:
            hashes[relative] = digest(source)
        # Already compressed releases can be stored directly without recompressing them.
        compression = ZIP_STORED if path.suffix.lower() in {".zip", ".apk", ".gz", ".woff2"} else ZIP_DEFLATED
        z.write(path, "Aegis/" + relative, compress_type=compression)
    z.writestr("SHA256.json", json.dumps(hashes, indent=2))
print(f"Verifying {len(files)} archived files...", flush=True)
with ZipFile(partial) as z:
    if json.loads(z.read("SHA256.json")) != hashes or inventory() != files:
        raise ValueError("Project changed while backing up. Run the backup again.")
    for relative, expected in hashes.items():
        with z.open("Aegis/" + relative) as archived, files[relative].open("rb") as current:
            if digest(archived) != expected or digest(current) != expected:
                raise ValueError(f"Content changed or verification failed: {relative}")
with partial.open("rb") as stream:
    checksum = digest(stream)
partial.rename(archive)
with archive.with_suffix(".sha256").open("x", encoding="utf-8") as sidecar:
    sidecar.write(f"{checksum}  {archive.name}\n")
print(f"Verified {len(files)} files in {archive}")
print("Browser history and encrypted profiles have separate exports in History.")
