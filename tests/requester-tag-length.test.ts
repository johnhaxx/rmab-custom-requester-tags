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
