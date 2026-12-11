import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPrismaMock } from '../helpers/prisma';
import type { TagUser } from '@/lib/services/audiobookshelf/requester-tag-users';

const prismaMock = createPrismaMock();
vi.mock('@/lib/db', () => ({ prisma: prismaMock }));
const { requesterTag, buildRequesterTagMap } =
  await import('@/lib/services/audiobookshelf/requester-tag-users');
const u = (id: string, plexUsername: string): TagUser =>
  ({ id, plexUsername, deletedAt: null, registrationStatus: 'approved' });

afterEach(() => vi.unstubAllEnvs());

describe('custom requester tag length', () => {
  it.each([undefined, '0'])('keeps upstream behavior when disabled (%s)', (length) => {
    vi.stubEnv('RMAB_REQUESTER_TAG_LENGTH', length);
    expect(requesterTag('John Smith')).toBe('req:john_smith');
  });
  it('normalizes before shortening and preserves the prefix', () => {
    vi.stubEnv('RMAB_REQUESTER_TAG_LENGTH', '4');
    expect(requesterTag('  José Silva ')).toBe('req:jose');
    expect(requesterTag('AL')).toBe('req:al');
    expect(requesterTag('John.Smith@example.com')).toBe('req:john');
  });
  it('refuses colliding approved names instead of sharing access', () => {
    vi.stubEnv('RMAB_REQUESTER_TAG_LENGTH', '4');
    const map = buildRequesterTagMap([u('1','JohnSmith'),u('2','JohnJones'),u('3','Alice')]);
    expect(map.tagByUser.has('1')).toBe(false);
    expect(map.tagByUser.has('2')).toBe(false);
    expect(map.tagByUser.get('3')).toBe('req:alic');
    expect(map.warnings.shared).toEqual([{tag:'req:john',usernames:['JohnSmith','JohnJones']}]);
  });
  it('refuses shortened names with no usable characters', () => {
    vi.stubEnv('RMAB_REQUESTER_TAG_LENGTH','2');
    expect(requesterTag('--alice')).toBe('');
    expect(requesterTag('李雷')).toBe('');
    expect(requesterTag('Дочь 1')).toBe('');
  });
  it.each(['','-1','1.5','65','x','04'])('refuses invalid configuration (%s)', length => {
    vi.stubEnv('RMAB_REQUESTER_TAG_LENGTH', length);
    expect(requesterTag('Alice')).toBe('');
  });
});

describe('custom per-user requester aliases', () => {
  it('uses a permanent ID rather than username or role', () => {
    vi.stubEnv('RMAB_REQUESTER_TAG_LENGTH', '4');
    vi.stubEnv('RMAB_REQUESTER_TAG_ALIASES', '{"1":"haxx"}');
    const map = buildRequesterTagMap([
      u('1','JohnSmith'), u('2','JohnJones'), u('3','Alice'),
    ]);
    expect(map.tagByUser.get('1')).toBe('req:haxx');
    expect(map.tagByUser.get('2')).toBe('req:john');
    expect(map.tagByUser.get('3')).toBe('req:alic');
    expect(map.warnings.shared).toEqual([]);
    expect(buildRequesterTagMap([u('1','Renamed')]).tagByUser.get('1')).toBe('req:haxx');
  });
  it('refuses alias collisions with ordinary names', () => {
    vi.stubEnv('RMAB_REQUESTER_TAG_LENGTH', '4');
    vi.stubEnv('RMAB_REQUESTER_TAG_ALIASES', '{"1":"haxx"}');
    const map = buildRequesterTagMap([u('1','JohnSmith'),u('2','HaxxOther')]);
    expect(map.tagByUser.size).toBe(0);
    expect(map.warnings.shared[0].tag).toBe('req:haxx');
  });
  it('retains eligibility and warns on deleted-user alias overlaps', () => {
    vi.stubEnv('RMAB_REQUESTER_TAG_LENGTH', '4');
    vi.stubEnv('RMAB_REQUESTER_TAG_ALIASES', '{"1":"haxx"}');
    const deleted = {...u('1','JohnSmith'),deletedAt:new Date()};
    const map = buildRequesterTagMap([deleted,u('2','HaxxOther')]);
    expect(map.tagByUser.has('1')).toBe(false);
    expect(map.tagByUser.get('2')).toBe('req:haxx');
    expect(map.warnings.deletedOverlaps[0].tag).toBe('req:haxx');
  });
  it.each(['bad json','null','[]','{"1":"bad alias"}','{"1":4}'])('rejects invalid alias configuration (%s)', value => {
    vi.stubEnv('RMAB_REQUESTER_TAG_ALIASES', value);
    expect(requesterTag('Alice','1')).toBe('');
  });
});
