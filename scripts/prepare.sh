#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
tag="${1:?upstream tag required}"
dest="${2:?new destination required}"
[[ "$tag" =~ ^v1\.[0-9]+\.[0-9]+$ ]] || { echo "Only stable upstream v1 releases supported"; exit 1; }
[[ ! -e "$dest" ]] || { echo "Destination exists"; exit 1; }
git clone --depth 1 --branch "$tag" https://github.com/kikootwo/ReadMeABook.git "$dest"
python3 "$root/patches/requester-tag-length.py" "$dest"
cp "$root/tests/requester-tag-length.test.ts" "$dest/tests/services/custom-requester-tag-length.test.ts"
test "$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["version"])' "$dest/package.json")" = "${tag#v}"
git -C "$dest" diff --check
git -C "$dest" diff --stat
