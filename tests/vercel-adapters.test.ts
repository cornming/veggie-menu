import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getClientIp } from '../netlify/functions/_lib/http';
import * as postsApi from '../api/posts/index';
import * as postDetailApi from '../api/posts/[id]/index';
import * as postLikeApi from '../api/posts/[id]/like';
import * as postCommentsApi from '../api/posts/[id]/comments';
import * as commentDetailApi from '../api/comments/[id]';
import * as reportApi from '../api/report';
import * as privateLinksIndexApi from '../api/private-links/index';
import * as privateLinksDetailApi from '../api/private-links/[id]';
import * as adminApi from '../api/admin/[action]';
import * as aiProxyApi from '../api/ai-proxy';
import * as ogBoardApi from '../api/og-board';
import { isAllowedExternalAiUrl } from '../netlify/functions/ai-proxy';

describe('Vercel deployment configuration and API adapters', () => {
  it('configures vercel.json rewrites without catching /api/ routes', () => {
    const raw = readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8');
    const config = JSON.parse(raw) as {
      buildCommand: string;
      outputDirectory: string;
      rewrites: Array<{ source: string; destination: string }>;
    };

    expect(config.outputDirectory).toBe('dist');
    expect(config.buildCommand).toContain('npm test');
    expect(config.rewrites).toEqual([
      { source: '/board/:id', destination: '/api/og-board?id=:id' },
      { source: '/((?!api/).*)', destination: '/index.html' },
    ]);
  });

  it('exports expected HTTP method handlers from all 10 api endpoints', () => {
    expect(typeof postsApi.GET).toBe('function');
    expect(typeof postsApi.POST).toBe('function');

    expect(typeof postDetailApi.GET).toBe('function');
    expect(typeof postDetailApi.PATCH).toBe('function');
    expect(typeof postDetailApi.DELETE).toBe('function');

    expect(typeof postLikeApi.POST).toBe('function');

    expect(typeof postCommentsApi.GET).toBe('function');
    expect(typeof postCommentsApi.POST).toBe('function');

    expect(typeof commentDetailApi.DELETE).toBe('function');

    expect(typeof reportApi.POST).toBe('function');

    expect(typeof privateLinksIndexApi.POST).toBe('function');
    expect(typeof privateLinksDetailApi.GET).toBe('function');

    expect(typeof adminApi.GET).toBe('function');
    expect(typeof adminApi.POST).toBe('function');

    expect(typeof ogBoardApi.GET).toBe('function');
    expect(typeof aiProxyApi.POST).toBe('function');
  });

  it('validates external HTTPS URLs in ai-proxy SSRF guard', () => {
    expect(
      isAllowedExternalAiUrl(
        'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      ),
    ).toBe(true);
    expect(isAllowedExternalAiUrl('http://generativelanguage.googleapis.com/v1')).toBe(false);
    expect(isAllowedExternalAiUrl('https://localhost:11434/v1')).toBe(false);
    expect(isAllowedExternalAiUrl('https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedExternalAiUrl('https://192.168.1.10/v1')).toBe(false);
  });

  it('extracts client IP from Vercel headers', () => {
    const req = new Request('https://veggie-menu.vercel.app/api/posts', {
      headers: {
        'x-vercel-forwarded-for': '203.0.113.9, 10.0.0.1',
      },
    });
    expect(getClientIp(req)).toBe('203.0.113.9');
  });
});
