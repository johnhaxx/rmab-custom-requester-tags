#!/usr/bin/env python3
"""Apply only to a recognized upstream implementation; fail closed on drift."""
from pathlib import Path
import sys
root = Path(sys.argv[1])
path = root / "src/lib/services/audiobookshelf/requester-tag-users.ts"
source = path.read_text()
def replace(old, new, count=1):
    global source
    if source.count(old) != count:
        raise SystemExit("Upstream requesterTag implementation changed; review required")
    source = source.replace(old, new)
replace("export function requesterTag(username: string | null | undefined): string {",
        "export function requesterTag(username: string | null | undefined, userId?: string): string {")
old = r"""  const suffix = username
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '');
  if (!/[a-z0-9]/.test(suffix)) return '';
  if (/\p{L}/u.test(username) && !/[a-z]/.test(suffix)) return '';
  return `${REQUESTER_TAG_PREFIX}${suffix}`;"""
new = r"""  // Custom image: overrides are exact suffixes keyed by permanent user ID.
  // Invalid configuration refuses tagging rather than silently falling back.
  const aliasesRaw = process.env.RMAB_REQUESTER_TAG_ALIASES ?? '{}';
  let aliases: Record<string, string>;
  try {
    const parsed: unknown = JSON.parse(aliasesRaw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return '';
    aliases = parsed as Record<string, string>;
    if (Object.entries(aliases).some(([id, alias]) =>
      !id || typeof alias !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(alias))) return '';
  } catch { return ''; }
  const length = process.env.RMAB_REQUESTER_TAG_LENGTH ?? '0';
  if (!/^(?:0|[1-9]|[1-5][0-9]|6[0-4])$/.test(length)) return '';
  if (userId && Object.prototype.hasOwnProperty.call(aliases, userId)) {
    return `${REQUESTER_TAG_PREFIX}${aliases[userId]}`;
  }
  const normalized = username
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_-]/g, '');
  const suffix = length === '0' ? normalized : normalized.slice(0, Number(length));
  if (!/[a-z0-9]/.test(suffix)) return '';
  if (/\p{L}/u.test(username) && !/[a-z]/.test(suffix)) return '';
  return `${REQUESTER_TAG_PREFIX}${suffix}`;"""
replace(old, new)
replace("requesterTag(user.plexUsername)", "requesterTag(user.plexUsername, user.id)", 3)
path.write_text(source)
print("Applied configurable requester tag length and per-user aliases")
