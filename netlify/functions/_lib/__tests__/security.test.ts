import { describe, expect, it } from 'vitest';
import {
  assertBodySize,
  buildSearchText,
  generateRandomBase64UrlId,
  hashIp,
  hashSecret,
  PayloadTooLargeError,
  stripDatesFromMenu,
  verifyAdminPassword,
  verifySecret,
} from '../security';

describe('netlify security helpers', () => {
  it('hashes and verifies secrets with scrypt', () => {
    const stored = hashSecret('my-secret-123');
    expect(stored).toContain(':');
    expect(verifySecret('my-secret-123', stored)).toBe(true);
    expect(verifySecret('wrong-secret', stored)).toBe(false);
    expect(verifySecret('anything', 'invalid-format')).toBe(false);
  });

  it('hashes IPs deterministically with salt', () => {
    expect(hashIp('1.2.3.4', 'salt-a')).toBe(hashIp('1.2.3.4', 'salt-a'));
    expect(hashIp('1.2.3.4', 'salt-a')).not.toBe(hashIp('1.2.3.4', 'salt-b'));
  });

  it('enforces 200KB body size limit', () => {
    expect(() => assertBodySize('hello', 100)).not.toThrow();
    expect(() => assertBodySize('a'.repeat(201), 200)).toThrow(PayloadTooLargeError);
  });

  it('strips dates from menu days and normalizes dayIndex', () => {
    const stripped = stripDatesFromMenu({
      days: [
        { dayIndex: 1, date: '2026-12-01', meals: [], tip: 'tip1' },
        { dayIndex: 5, date: '2026-12-05', meals: [], tip: 'tip2' },
      ],
    });
    expect(stripped.days[0].date).toBeUndefined();
    expect(stripped.days[1].date).toBeUndefined();
    expect(stripped.days[1].dayIndex).toBe(2);
  });

  it('builds searchable text from title, description, tags, and dishes', () => {
    const text = buildSearchText('一週全素', '快速便當', ['便當', '省錢'], {
      days: [
        {
          meals: [
            {
              dishes: [{ name: '香煎豆干', desc: '下飯', ingredients: ['豆干', '醬油'] }],
            },
          ],
        },
      ],
    });
    expect(text).toContain('一週全素');
    expect(text).toContain('香煎豆干');
    expect(text).toContain('豆干');
  });

  it('verifies admin password safely', () => {
    expect(verifyAdminPassword('secret', 'secret')).toBe(true);
    expect(verifyAdminPassword('wrong', 'secret')).toBe(false);
    expect(verifyAdminPassword('', '')).toBe(false);
  });

  it('generates 22-char base64url IDs from 16 bytes', () => {
    const id = generateRandomBase64UrlId(16);
    expect(id).toHaveLength(22);
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
