import type { ClientSession, Types } from 'mongoose';
import { config } from '../../config.js';
import { notFound } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { mailEnabled, sendMail } from '../../lib/mailer.js';
import { afterCursor, toPage } from '../../lib/pagination.js';
import { User } from '../auth/model.js';
import {
  Notification,
  type NotificationDoc,
  type NotificationFields,
  type NotificationType,
} from './model.js';
import type { ListQuery } from './schema.js';

type NewNotification = Pick<NotificationFields, 'userId' | 'type' | 'title' | 'body'> & {
  link?: string;
};

/** The ones a person has to act on soon. The rest can wait until they open the app. */
const EMAILED: NotificationType[] = ['reminder', 'waitlist_offer', 'booking_cancelled_by_admin'];

/** Written in the transaction of the event it tells about, so it exists exactly when that does. */
export async function notify(session: ClientSession, input: NewNotification): Promise<void> {
  await Notification.create(
    [
      {
        ...input,
        link: input.link ?? null,
        emailPending: mailEnabled && EMAILED.includes(input.type),
        createdAt: new Date(),
      },
    ],
    { session },
  );
}

/**
 * Sends the emails that are still pending. Each one is taken before it is sent, so two sweeps
 * never send it twice. A failure is logged and not retried: the notification is in the app.
 */
export async function sendPendingEmails(send = sendMail): Promise<number> {
  let sent = 0;
  for (;;) {
    const next = await Notification.findOneAndUpdate(
      { emailPending: true },
      { emailPending: false },
      { sort: { _id: 1 } },
    );
    if (!next) return sent;
    try {
      const user = await User.findById(next.userId, 'email').lean();
      if (!user) continue;
      const site = config.corsOrigins[0];
      const text = next.link ? `${next.body}\n\nOpen Slotwise: ${site}${next.link}` : next.body;
      await send({ to: user.email, subject: next.title, text });
      sent += 1;
    } catch (error) {
      logger.error({ err: error, notificationId: next.id as string }, 'could not send an email');
    }
  }
}

const serialize = (item: NotificationDoc) => ({
  id: item.id as string,
  type: item.type,
  title: item.title,
  body: item.body,
  read: item.read,
  createdAt: item.createdAt.toISOString(),
  link: item.link,
});

export async function listNotifications(userId: Types.ObjectId, query: ListQuery) {
  const [rows, unreadCount] = await Promise.all([
    Notification.find({ userId, ...(query.unread && { read: false }), ...afterCursor(query) })
      .sort({ _id: -1 })
      .limit(query.limit + 1),
    Notification.countDocuments({ userId, read: false }),
  ]);
  const { items, nextCursor } = toPage(rows, query);
  return { notifications: items.map(serialize), unreadCount, nextCursor };
}

export async function markRead(id: Types.ObjectId, userId: Types.ObjectId): Promise<void> {
  const { matchedCount } = await Notification.updateOne({ _id: id, userId }, { read: true });
  if (matchedCount === 0) throw notFound('Notification');
}

export async function markAllRead(userId: Types.ObjectId): Promise<void> {
  await Notification.updateMany({ userId, read: false }, { read: true });
}
