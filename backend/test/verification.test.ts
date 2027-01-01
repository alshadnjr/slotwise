import { describe, expect, it } from 'vitest';
import { sendWithBrevo, type Mail } from '../src/lib/mailer.js';
import { User } from '../src/modules/auth/model.js';
import { mailEmailCode, newEmailCode } from '../src/modules/auth/verification.js';
import { at, client, codeOf, makeResource, makeUser, travelTo } from './helpers.js';

const pending = async () => {
  const { code, emailCode } = newEmailCode(new Date());
  return { code, user: await makeUser('student', { emailCode }) };
};
const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

describe('email confirmation', () => {
  it('blocks booking and the waitlist until the code is entered', async () => {
    const api = client();
    const { code, user } = await pending();
    const resource = await makeResource();
    const body = { resourceId: resource.id as string, start: at(1, '17:00'), end: at(1, '18:00') };
    for (const path of ['/bookings', '/waitlist']) {
      const res = await api.post(path, user, body);
      expect([res.status, codeOf(res)]).toEqual([403, 'EMAIL_NOT_VERIFIED']);
    }
    const verified = await api.post('/auth/verify-email', user, { code });
    expect(verified.body).toMatchObject({ user: { emailVerified: true } });
    expect((await api.post('/auth/verify-email', user, { code })).status).toBe(200);
    expect((await api.post('/bookings', user, body)).status).toBe(201);
  });

  it('allows five tries, then the right code no longer helps', async () => {
    const api = client();
    const { code, user } = await pending();
    for (let i = 0; i < 5; i += 1) {
      const res = await api.post('/auth/verify-email', user, { code: wrong(code) });
      expect([res.status, codeOf(res)]).toEqual([400, 'EMAIL_CODE_INVALID']);
    }
    expect((await api.post('/auth/verify-email', user, { code })).status).toBe(400);
  });

  it('refuses a code after 15 minutes, and sends a new one at most once a minute', async () => {
    const api = client();
    const { code, user } = await pending();
    expect(codeOf(await api.post('/auth/resend-code', user))).toBe('RATE_LIMITED');
    travelTo(0, '09:16');
    expect((await api.post('/auth/verify-email', user, { code })).status).toBe(400);
    expect((await api.post('/auth/resend-code', user)).status).toBe(204);
    const stored = await User.findById(user.id);
    expect(stored?.emailCode?.hash).not.toBe(user.user.emailCode?.hash);
    expect(stored?.emailCode?.triesLeft).toBe(5);
  });

  it('mails the code, and lets the account in when the mail service fails', async () => {
    const sent: Mail[] = [];
    const { code, user } = await pending();
    await mailEmailCode(user.user, code, (mail) => Promise.resolve(void sent.push(mail)));
    expect(sent).toMatchObject([{ to: user.user.email }]);
    expect(sent[0]!.text).toContain(code);
    expect((await User.findById(user.id))?.emailCode).not.toBeNull();
    await mailEmailCode(user.user, code, () => Promise.reject(new Error('down')));
    expect((await User.findById(user.id))?.emailCode).toBeNull();
  });

  it('sends through the Brevo API, and reports a refusal', async () => {
    const calls: { url: string; body: unknown }[] = [];
    const answer = (status: number) =>
      ((url: string, init: RequestInit) => {
        calls.push({ url, body: JSON.parse(init.body as string) });
        return Promise.resolve(new Response('{}', { status }));
      }) as typeof fetch;
    const mail = { to: 'asha@college.edu', subject: 'Hi', text: '<b> & co' };
    await sendWithBrevo(mail, answer(201));
    expect(calls).toMatchObject([
      {
        url: 'https://api.brevo.com/v3/smtp/email',
        body: {
          sender: { name: 'Slotwise', email: 'no-reply@campus.test' },
          to: [{ email: 'asha@college.edu' }],
          textContent: '<b> & co',
        },
      },
    ]);
    expect(JSON.stringify(calls)).toContain('&lt;b&gt; &amp; co');
    await expect(sendWithBrevo(mail, answer(401))).rejects.toThrow('401');
  });

  it('stores only a hash and never shows the code', async () => {
    const { code, user } = await pending();
    const stored = await User.findById(user.id).lean();
    expect(JSON.stringify(stored)).not.toContain(code);
    const me = await client().get('/auth/me', user);
    expect(me.body).toMatchObject({ user: { emailVerified: false } });
    expect(me.body).not.toHaveProperty('user.emailCode');
  });
});
