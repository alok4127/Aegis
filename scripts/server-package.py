"""Bundle only the distributable local runtime, then verify it in isolation."""
from hashlib import file_digest
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from tempfile import TemporaryDirectory
from subprocess import Popen, PIPE
from urllib.request import build_opener, ProxyHandler, Request
from urllib.error import HTTPError
import json
import os
import socket

root = Path(__file__).resolve().parents[1]
out = root / "release" / "Aegis-server.zip"
files = [
    "Start Aegis.cmd", "OPERATIONS.md", "SECURITY.md", "MODEL-NOTICES.md",
    "ONNXRUNTIME-LICENSE.txt", "SPEECH-EVALUATION.md", "EVALUATION.md",
    "scripts/serve.mjs", "scripts/accounts.mjs", "scripts/factors.mjs", "scripts/certificate.mjs", "TRANSCRIPTION.md", "scripts/billing.mjs",
    "scripts/review-patterns.mjs", "scripts/account-snapshot.py", "scripts/practice-results.mjs", "ACCESSIBILITY.md",
]
assets = {".js", ".css", ".woff2", ".json", ".onnx", ".txt", ".gz", ".wasm", ".mjs", ".bin"}
for folder in ["assets", "models", "runtime"]:
    for item in sorted((root / "dist" / folder).iterdir()):
        if item.suffix in assets:
            files.append(item.relative_to(root).as_posix())
files.extend("dist/" + name for name in [
    "index.html", "icon192.png", "icon512.png", "sw.js", "inference.js",
    "manifest.webmanifest", "THIRD-PARTY.txt", "aegis.svg", "Aegis-Guard.zip",
])


def verify(directory):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    env = {k: v for k, v in os.environ.items() if not k.startswith("AEGIS_")}
    env.update(AEGIS_PORT=str(port), AEGIS_DATABASE=":memory:")
    proc = Popen(["node", "scripts/serve.mjs"], cwd=directory, env=env, stdout=PIPE)
    try:
        assert proc.stdout.readline().decode().strip() == origin + "/"
        http = build_opener(ProxyHandler({}))
        with http.open(origin + "/", timeout=5) as response:
            assert response.read() == (root / "dist/index.html").read_bytes()
        req = Request(origin + "/api/status", b"{}", {
            "Content-Type": "application/json", "Origin": origin, "X-Aegis": "1",
        })
        try:
            http.open(req, timeout=5)
        except HTTPError as e:
            assert e.code == 401 and e.headers["Cache-Control"] == "no-store"
        else:
            raise ValueError("Unauthenticated account request was accepted.")
    finally:
        proc.terminate()
        proc.wait(timeout=10)


out.parent.mkdir(exist_ok=True)
with TemporaryDirectory(dir=out.parent) as temp:
    reader = Path(temp) / 'refresh-feed.mjs'
    with Popen(['node','--input-type=module','-e',
                "import {build} from 'esbuild'; await build({entryPoints:['scripts/refresh-feed.mjs'],bundle:true,format:'esm',platform:'node',outfile:process.argv[1]})",
                str(reader)], cwd=root) as build:
        if build.wait():
            raise ValueError('Could not package feed reader.')
    path = Path(temp) / out.name
    hashes = {}
    with ZipFile(path, "x", ZIP_DEFLATED, compresslevel=1) as archive:
        for name in files:
            item = root / name
            if not item.resolve().is_relative_to(root) or item.is_symlink():
                raise ValueError(name)
            with item.open("rb") as stream:
                hashes[name] = file_digest(stream, "sha256").hexdigest()
            archive.write(item, name)
        with reader.open("rb") as stream:
            hashes["scripts/refresh-feed.mjs"] = file_digest(stream,"sha256").hexdigest()
        archive.write(reader,"scripts/refresh-feed.mjs")
        archive.writestr("SHA256.json", json.dumps(hashes, indent=2))
    folder = Path(temp) / "extracted"
    with ZipFile(path) as archive:
        archive.extractall(folder)
    for name, digest in hashes.items():
        with (folder / name).open("rb") as stream:
            if file_digest(stream, "sha256").hexdigest() != digest:
                raise ValueError(name)
    verify(folder)
    path.replace(out)
print(f"Verified {len(files)} packaged files, web build and authentication in an isolated server.")
