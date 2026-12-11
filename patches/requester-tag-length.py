#!/usr/bin/env python3
"""Apply only to a recognized upstream implementation; fail closed on drift."""
from pathlib import Path
import sys
root = Path(sys.argv[1])
path = root / "src/lib/services/audiobookshelf/requester-tag-users.ts"
source = path.read_text()
old = """  const suffix = username
    .normalize('NFKD')
    .replace(/\\p{M}/gu, '')
    .trim()
    .toLowerCase()
    .replace(/\\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '');
  if (!/[a-z0-9]/.test(suffix)) return '';
  if (/\\p{L}/u.test(username) && !/[a-z]/.test(suffix)) return '';
  return `${REQUESTER_TAG_PREFIX}${suffix}`;"""
new = """  const normalized = username
    .normalize('NFKD')
    .replace(/\\p{M}/gu, '')
    .trim()
    .toLowerCase()
    .replace(/\\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '');
  // Custom image: unset/0 preserves upstream behavior; invalid values refuse tagging.
  const length = process.env.RMAB_REQUESTER_TAG_LENGTH ?? '0';
  if (!/^(?:0|[1-9]|[1-5][0-9]|6[0-4])$/.test(length)) return '';
  const suffix = length === '0' ? normalized : normalized.slice(0, Number(length));
  if (!/[a-z0-9]/.test(suffix)) return '';
  if (/\\p{L}/u.test(username) && !/[a-z]/.test(suffix)) return '';
  return `${REQUESTER_TAG_PREFIX}${suffix}`;"""
if source.count(old) != 1:
    raise SystemExit("Upstream requesterTag implementation changed; review required")
path.write_text(source.replace(old, new, 1))
print("Applied configurable requester tag length")
