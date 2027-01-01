import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { client, codeOf } from './helpers.js';

const load = async (env: Record<string, string>) => {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  return (await import('../src/config.js')).config;
};
const on = { VERIFY_EMAIL: 'true', BREVO_API_KEY: 'key' };

describe('the email code setting', () => {
  beforeEach(() => void vi.resetModules());
  afterEach(() => void vi.unstubAllEnvs());

  it('is on with a mail service and a real domain, and then refuses sample addresses', async () => {
    const config = await load({ ...on, ALLOWED_EMAIL_DOMAINS: 'campus.test,college.edu' });
    expect(config.verifyEmail).toBe(true);
    expect(config.allowedEmailDomains).toEqual(['college.edu']);
  });

  it.each([
    { ...on, ALLOWED_EMAIL_DOMAINS: 'campus.test' },
    { ...on, BREVO_API_KEY: '', ALLOWED_EMAIL_DOMAINS: 'college.edu' },
  ])('stays off when no code could arrive: %o', async (env) => {
    const config = await load(env);
    expect([config.verifyEmail, config.verifyEmailIgnored]).toEqual([false, true]);
  });
});

it('tells which domains may sign up', async () => {
  const person = { name: 'Asha', email: 'asha@other.edu', password: 'long enough' };
  const res = await client().post('/auth/register', null, person);
  expect(codeOf(res)).toBe('EMAIL_DOMAIN_NOT_ALLOWED');
  expect(res.body).toMatchObject({ error: { details: { allowedDomains: ['campus.test'] } } });
});
