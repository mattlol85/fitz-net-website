import hashlib
import io
import json
import unittest
from unittest.mock import patch
import zipfile

import sync_marine_park as updater


class SyncTest(unittest.TestCase):
    def setUp(self):
        self.inside = self.enter_mock("inside")
        self.inside.side_effect = ['productVersion: "0.16.1"', "", ""]
        self.copy = self.enter_mock("subprocess.run")
        self.github = self.enter_mock("github")

    def enter_mock(self, name):
        mock = patch("sync_marine_park." + name)
        self.addCleanup(mock.stop)
        return mock.start()

    def release(self, version="0.16.2", incomplete=False, corrupt=False):
        stream = io.BytesIO()
        html = f'<head></head>unity-canvas productVersion: "{version}"'
        with zipfile.ZipFile(stream, "w") as package:
            for ext in ("loader.js", "framework.js.unityweb", "wasm.unityweb", "data.unityweb"):
                html += f' buildUrl + "/test.{ext}"'
                if not incomplete:
                    package.writestr("Build/test." + ext, "test")
            package.writestr("index.html", html)
        data = stream.getvalue()
        asset = dict(id=42, name=f"MarinePark-{version}-web.zip", state="uploaded",
                     size=len(data), digest="sha256:" + hashlib.sha256(data).hexdigest())
        release = dict(tag_name="v" + version, draft=False, prerelease=False, assets=[asset])
        self.github.side_effect = [io.BytesIO(json.dumps(release).encode()),
                                   io.BytesIO(b"truncated" if corrupt else data)]

    def test_current_version_skips_download(self):
        self.release("0.16.1")
        updater.sync()
        self.github.assert_called_once()
        self.copy.assert_not_called()

    def test_invalid_build_never_activates(self):
        for case in (dict(incomplete=True), dict(corrupt=True)):
            self.inside.side_effect = ['productVersion: "0.16.1"']
            self.release(**case)
            with self.assertRaises((ValueError, FileNotFoundError)):
                updater.sync()
        self.copy.assert_not_called()

    def test_copy_failure_keeps_current_entry(self):
        self.release()
        self.copy.side_effect = OSError
        with self.assertRaises(OSError):
            updater.sync()
        self.inside.assert_called_once_with("cat", updater.ROOT + "/index.html")

    def test_publishes_versioned_paths(self):
        self.release()

        def verify(args, check):
            page = (updater.Path(args[2]) / "next.html").read_text()
            self.assertIn('/marine-park/web-0.16.2/', page)

        self.copy.side_effect = verify
        updater.sync()
        self.copy.assert_called_once()
        self.inside.assert_any_call("mv", updater.ROOT + "/web-0.16.2/next.html",
                                    updater.ROOT + "/index.html")
