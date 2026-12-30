"""Mirror only reviewed Mars Watch data to the public repository.

Default: preview changed paths. --push uses an existing authenticated
Git session. --verify compares the public Pages files against this snapshot.
"""

from pathlib import Path
import argparse
import json
import re
import subprocess
import tempfile
import urllib.request

DATA = Path("public/survey")
REMOTE = "https://github.com/gazhenko/mars.git"
PAGES = "https://gazhenko.dev/mars/"
TABLES = ["scans", "ctx", "index", "windows", "findings"]


def check(condition, message):
    if not condition:
        raise ValueError(message)


def read(root, name):
    return json.loads((root / DATA / (name + ".json")).read_bytes())


def files(root):
    scans, ctx, index, windows, findings = [read(root, name) for name in TABLES]
    records = {**scans, **ctx}
    check(len(scans) <= index["total"], "Invalid coverage")
    check(not scans.keys() & ctx.keys(), "Duplicate observation")
    paths = [DATA / (name + ".json") for name in TABLES]
    for name, row in records.items():
        check(name == row["id"] and row.get("raw" if name in ctx else "browse"), name)
    slugs = [f[0] for f in findings]
    check(len(set(slugs)) == len(slugs), "Duplicate finding")
    for f in findings:
        check(
            len(f) == 7
            and f[0] in windows
            and all(isinstance(s, str) and s.strip() for s in f),
            f[0],
        )
    for slug, (obs, x, y, width) in windows.items():
        check(re.fullmatch(r"[a-z0-9][a-z0-9_-]*", slug), "Invalid crop name")
        h, w = records[obs]["shape"]
        check(0 <= x < w and 0 <= y < h and 0 < width <= w, slug)
        for view in ("wide", "detail"):
            paths.append(DATA / f"{slug}-{view}.webp")
    for path in paths:
        file = root / path
        check(file.resolve() == root / path and file.is_file(), str(path))
        if path.suffix == ".webp":
            with file.open("rb") as stream:
                header = stream.read(12)
            check(header[:4] == b"RIFF" and header[8:] == b"WEBP", str(path))
    return paths


def guard(previous, current):
    for table in ["scans", "ctx", "windows"]:
        old, new = read(previous, table), read(current, table)
        check(old.keys() <= new.keys(), f"Missing public {table} entries")
        if table != "windows":
            for key, row in old.items():
                check(
                    not row.get("raw") or new[key].get("raw"),
                    f"Missing raw product {key}",
                )
    old, new = [[f[0] for f in read(root, "findings")] for root in (previous, current)]
    check(old == new[: len(old)], "Public finding IDs would change")


def git(repo, *args):
    return subprocess.check_output(["git", *args], cwd=repo, text=True).strip()


def publish(root, paths, push):
    with tempfile.TemporaryDirectory() as directory:
        repo = Path(directory).resolve()
        git(repo, "clone", "-q", "--depth=1", "--branch=main", REMOTE, ".")
        guard(repo, root)
        changes = []
        for path in paths:
            dst = repo / path
            check(dst.resolve() == dst, str(path))
            data = (root / path).read_bytes()
            if dst.exists() and dst.read_bytes() == data:
                continue
            dst.write_bytes(data)
            changes.append(str(path))
        if push and changes:
            git(repo, "add", "--", *changes)
            git(
                repo,
                "-c",
                "user.name=Mars Watch",
                "-c",
                "user.email=2782646+gazhenko@users.noreply.github.com",
                "commit",
                "-qm",
                "Update Mars Watch survey data",
            )
            git(repo, "push", "origin", "HEAD:main")
        print(json.dumps({"head": git(repo, "rev-parse", "HEAD"), "changes": changes}))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "source", type=Path, help="Checkout of the deployed Site revision"
    )
    parser.add_argument(
        "--revision", help="Verified deployment commit (required to push)"
    )
    options = parser.add_mutually_exclusive_group()
    options.add_argument("--push", action="store_true")
    options.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    root = args.source.resolve()
    if args.push or args.revision:
        check(
            args.revision == git(root, "rev-parse", "HEAD"),
            "Deployment commit mismatch",
        )
        check(
            not git(root, "status", "--porcelain", "--", str(DATA)), "Uncommitted data"
        )
    paths = files(root)
    if not args.verify:
        publish(root, paths, args.push)
        return
    for path in paths:
        # Compare the real deployed bytes, including both crops for each lead.
        url = PAGES + path.relative_to("public").as_posix()
        request = urllib.request.Request(
            url, headers={"User-Agent": "Mars-Watch/1.0 (+https://github.com/gazhenko/mars)"}
        )
        with urllib.request.urlopen(request, timeout=45) as response:
            check(response.read() == (root / path).read_bytes(), f"Out of sync: {url}")
    print(f"Verified {len(paths)} public survey files")


if __name__ == "__main__":
    main()
