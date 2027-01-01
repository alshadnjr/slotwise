import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { Types } from 'mongoose';
import { config, policy } from '../../config.js';
import { AppError, unauthorized } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { sendMail } from '../../lib/mailer.js';
import { addMinutes } from '../../lib/time.js';
import { User, serializeUser, type EmailCode, type UserDoc } from './model.js';

const hash = (code: string) => createHmac('sha256', config.jwtSecret).update(code).digest('hex');

export function newEmailCode(now: Date): { code: string; emailCode: EmailCode } {
  const code = String(randomInt(1_000_000)).padStart(6, '0');
  return {
    code,
    emailCode: {
      hash: hash(code),
      sentAt: now,
      expiresAt: addMinutes(now, policy.emailCodeMinutes),
      triesLeft: policy.emailCodeTries,
    },
  };
}

/**
 * When the mail service refuses or is down, nobody could ever enter the code. Then this account is
 * let in without one: for a while a fake address can pass, but no real student is locked out.
 */
export async function mailEmailCode(user: UserDoc, code: string, send = sendMail): Promise<void> {
  try {
    await send({
      to: user.email,
      subject: `${code} is your Slotwise code`,
      text: `Enter ${code} in Slotwise within ${policy.emailCodeMinutes} minutes to start booking. If you did not sign up, ignore this email.`,
    });
  } catch (error) {
    logger.error({ err: error, userId: user.id as string }, 'no email code sent, account let in');
    await User.updateOne({ _id: user._id, 'emailCode.hash': hash(code) }, { emailCode: null });
    user.emailCode = null;
  }
}

/** Without a confirmed address one person could hold many accounts and pass every limit. */
export function assertEmailVerified(user: UserDoc): void {
  if (!user.emailCode) return;
  throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Confirm your campus email before you book.');
}

const badCode = () =>
  new AppError(400, 'EMAIL_CODE_INVALID', 'That code is wrong or too old. Ask for a new one.');

export async function verifyEmail(userId: Types.ObjectId, code: string, now: Date) {
  // Takes one try before looking at the code, so parallel guesses cannot share a try.
  const user = await User.findOneAndUpdate(
    { _id: userId, 'emailCode.triesLeft': { $gt: 0 }, 'emailCode.expiresAt': { $gt: now } },
    { $inc: { 'emailCode.triesLeft': -1 } },
    { new: true },
  );
  if (!user?.emailCode) {
    const current = await User.findById(userId);
    if (!current) throw unauthorized();
    if (!current.emailCode) return serializeUser(current); // A second tap is fine.
    throw badCode();
  }
  if (!timingSafeEqual(Buffer.from(user.emailCode.hash), Buffer.from(hash(code)))) throw badCode();
  await User.updateOne({ _id: userId }, { emailCode: null });
  user.emailCode = null;
  return serializeUser(user);
}

export async function resendEmailCode(userId: Types.ObjectId, now: Date): Promise<void> {
  const { code, emailCode } = newEmailCode(now);
  const lastAllowed = new Date(now.getTime() - policy.emailCodeResendSeconds * 1000);
  const user = await User.findOneAndUpdate(
    { _id: userId, 'emailCode.sentAt': { $lte: lastAllowed } },
    { emailCode },
  );
  if (user) {
    await mailEmailCode(user, code);
    return;
  }
  const current = await User.findById(userId);
  if (current?.emailCode) {
    throw new AppError(429, 'RATE_LIMITED', 'A code was just sent. Wait a minute, then try again.');
  }
}
