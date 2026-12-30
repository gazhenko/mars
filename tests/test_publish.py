import contextlib
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from survey import publish


class Publication(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name).resolve()
        self.source = root / "source"
        self.remote = root / "remote.git"
        shutil.copytree(publish.DATA, self.source / publish.DATA)
        publish.git(self.source, "init", "-qb", "main")
        publish.git(self.source, "add", "public")
        publish.git(
            self.source,
            "-c",
            "user.name=Test",
            "-c",
            "user.email=test@example.org",
            "commit",
            "-qm",
            "Baseline",
        )
        publish.git(root, "clone", "--bare", "-q", str(self.source), str(self.remote))

    def push(self):
        report = io.StringIO()
        with (
            patch.object(publish, "REMOTE", self.remote.as_uri()),
            contextlib.redirect_stdout(report),
        ):
            publish.publish(self.source, publish.files(self.source), True)
        return json.loads(report.getvalue())

    def test_only_changed_research_is_committed_once(self):
        directory = self.source / publish.DATA
        (directory / "notes.txt").write_text("exclude")
        path = directory / "findings.json"
        rows = json.loads(path.read_text())
        rows[0][-1] += " Additional review."
        path.write_text(json.dumps(rows))
        result = self.push()
        self.assertEqual(result["changes"], ["public/survey/findings.json"])
        self.assertEqual(self.push(), {"head": result["head"], "changes": []})
        self.assertNotIn(
            "notes.txt",
            publish.git(self.remote, "ls-tree", "-r", "--name-only", "HEAD"),
        )

    def test_stale_or_incomplete_snapshot_is_rejected(self):
        path = self.source / publish.DATA / "findings.json"
        path.write_text(json.dumps(json.loads(path.read_text())[:-1]))
        with self.assertRaisesRegex(ValueError, "finding IDs"):
            self.push()
        (path.parent / "wall-wide.webp").unlink()
        with self.assertRaisesRegex(ValueError, "wall-wide"):
            publish.files(self.source)
