import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../../config.js';
import { AppError, isDuplicateKey } from '../../lib/errors.js';
import { User, serializeUser, type UserDoc } from './model.js';
import type { LoginInput, RegisterInput } from './schema.js';
import { mailEmailCode, newEmailCode } from './verification.js';

export const hashPassword = (password: string) => bcrypt.hash(password, config.bcryptCost);

export const signToken = (userId: string): string =>
  jwt.sign({}, config.jwtSecret, {
    subject: userId,
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
  });

const session = (user: UserDoc) => ({
  user: serializeUser(user),
  token: signToken(user._id.toHexString()),
});

export async function register({ name, email, password }: RegisterInput) {
  const domain = email.slice(email.lastIndexOf('@') + 1);
  if (!config.allowedEmailDomains.includes(domain)) {
    throw new AppError(403, 'EMAIL_DOMAIN_NOT_ALLOWED', 'Use your campus email address.', {
      allowedDomains: config.allowedEmailDomains,
    });
  }
  try {
    // The role is never read from input: everyone starts as a student.
    const passwordHash = await hashPassword(password);
    if (!config.verifyEmail) return session(await User.create({ name, email, passwordHash }));
    const { code, emailCode } = newEmailCode(new Date());
    const user = await User.create({ name, email, passwordHash, emailCode });
    await mailEmailCode(user, code);
    return session(user);
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
  }
}

// Compared when the email is unknown, so the response time does not reveal who has an account.
const dummyHash = hashPassword('no-such-user');

export async function login({ email, password }: LoginInput) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !matches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'The email or password is not right.');
  }
  return session(user);
}

/** The user behind a token, or null when the token is not valid. */
export async function userFromToken(token: string): Promise<UserDoc | null> {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  return typeof payload === 'object' ? User.findById(payload['sub']) : null;
}
