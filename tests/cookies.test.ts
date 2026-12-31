import { describe, expect, it } from 'vitest';
import type { AppEnv } from '../src/worker/env';
import { parseCookies } from '../src/worker/cookies';
import worker from '../src/worker/index';

const user = { id: 'user-1', display_name: 'User', role: 'user', disabled: 0, created_at: 1, updated_at: 1 };

const env = {
  DB: { prepare: () => ({ bind: () => ({ first: async () => user }) }) },
  ALLOW_PASSKEY_REGISTRATION: 'false',
} as unknown as AppEnv;

describe('cookies set by other sites on the parent domain', () => {
  // 未编码的百分号，以及旧站点用 escape() 写入的中文
  it.each(['promo=100%', 'nickname=%u4F60%u597D'])('keeps the session when %s is present', async (foreign) => {
    const request = new Request('https://bin.example.com/api/auth/status', {
      headers: { Cookie: `${foreign}; pb_session=token` },
    });

    const response = await worker.fetch(request, env);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ authenticated: true });
  });

  it('decodes valid values and keeps malformed values as is', () => {
    const cookies = parseCookies(new Request('https://bin.example.com/', { headers: { Cookie: 'a=x%3Dy; b=100%' } }));

    expect(cookies.get('a')).toBe('x=y');
    expect(cookies.get('b')).toBe('100%');
  });
});
