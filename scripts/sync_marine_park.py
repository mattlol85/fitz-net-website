"""Refresh only the Unity files in the running website container."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
from urllib.request import Request, urlopen
import zipfile

API = "https://api.github.com/repos/mattlol85/Marine-Park"
ROOT = "/usr/share/nginx/html/marine-park"
CONTAINER = "fitz-net-website"
VERSION = r"[0-9]+\.[0-9]+\.[0-9]+"
LIMIT = 512 * 1024 * 1024


def github(path, accept="application/vnd.github+json"):
    request = Request(API + path, headers={"Accept": accept})
    # Asset downloads redirect to a separate storage host.
    request.add_unredirected_header("Authorization", "Bearer " + os.environ["MARINE_PARK_TOKEN"])
    return urlopen(request, timeout=90)


def current_version(html):
    return re.search(r'productVersion:\s*"(' + VERSION + r')"', html)[1]


def prepare(archive, digest, version, stage):
    with archive.open("rb") as stream:
        sha = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            sha.update(chunk)
    if digest != "sha256:" + sha.hexdigest():
        raise ValueError("Release checksum mismatch")
    with zipfile.ZipFile(archive) as package:
        if sum(f.file_size for f in package.infolist()) > LIMIT:
            raise ValueError("Unpacked build exceeds size limit")
        for name in package.namelist():
            if name.startswith("/") or ".." in name.split("/") or "\\" in name:
                raise ValueError("Unsafe path in release")
        package.extractall(stage)

    html = (stage / "index.html").read_text(encoding="utf-8")
    if current_version(html) != version or "unity-canvas" not in html:
        raise ValueError("Wrong Unity build")
    files = re.findall(r'buildUrl \+ "/([^"/]+)"', html)
    for suffix in (".loader.js", ".framework.js.unityweb", ".wasm.unityweb", ".data.unityweb"):
        if not any(name.endswith(suffix) for name in files):
            raise ValueError("Missing Unity reference " + suffix)
    for name in files:
        if not (stage / "Build" / name).stat().st_size:
            raise ValueError("Empty Unity asset " + name)
    if html.count("<head>") != 1:
        raise ValueError("Unexpected Unity template")
    # Keep installed home-screen shortcuts on the stable launch URL.
    manifest = stage / "manifest.webmanifest"
    if manifest.exists():
        data = json.loads(manifest.read_text(encoding="utf-8"))
        data.update(start_url="/marine-park/index.html", scope="/marine-park/")
        manifest.write_text(json.dumps(data), encoding="utf-8")
    # Pin relative URLs for clients that began loading before the next update.
    return html.replace("<head>", f'<head><base href="/marine-park/web-{version}/">')


def inside(*args):
    return subprocess.check_output(["docker", "exec", CONTAINER, *args], text=True)


def sync():
    with github("/releases/latest") as response:
        release = json.load(response)
    tag = release["tag_name"]
    if not re.fullmatch("v" + VERSION, tag) or release["draft"] or release["prerelease"]:
        raise ValueError("Expected a stable game release")
    version = tag[1:]
    live = inside("cat", ROOT + "/index.html")
    previous = current_version(live)
    print(f"Installed {previous}, latest {version}")
    if tuple(map(int, previous.split("."))) >= tuple(map(int, version.split("."))):
        return

    asset, = [a for a in release["assets"] if a["name"] == f"MarinePark-{version}-web.zip"]
    if asset["state"] != "uploaded" or not 0 < asset["size"] <= LIMIT:
        raise ValueError("Invalid release asset")
    with tempfile.TemporaryDirectory() as directory:
        archive = Path(directory) / "build.zip"
        stage = Path(directory) / ("web-" + version)
        with github(f"/releases/assets/{int(asset['id'])}", "application/octet-stream") as src:
            with archive.open("wb") as dest:
                shutil.copyfileobj(src, dest)
        page = prepare(archive, asset["digest"], version, stage)
        (stage / "next.html").write_text(page, encoding="utf-8")
        for path in [stage, *stage.rglob("*")]:
            path.chmod(0o755 if path.is_dir() else 0o644)
        subprocess.run(["docker", "cp", str(stage), CONTAINER + ":" + ROOT + "/"], check=True)
        # Rename on the same filesystem only after the complete copy succeeds.
        inside("mv", ROOT + "/" + stage.name + "/next.html", ROOT + "/index.html")
        print("Activated " + version)

    # Keep the previous build for in-flight downloads and the original image fallback.
    for name in inside("ls", "-1", ROOT).splitlines():
        if re.fullmatch("web-" + VERSION, name) and name[4:] not in (previous, version):
            inside("rm", "-r", ROOT + "/" + name)


if __name__ == "__main__":
    sync()
