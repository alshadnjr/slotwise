import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api, getToken } from './client';
import * as s from './schemas';
import { useAuth } from '../lib/auth';
import { dateKey, dayOver } from '../lib/time';

export const none = z.undefined();
export const one = {
  booking: z.object({ booking: s.booking }),
  entry: z.object({ entry: s.entry }),
  user: z.object({ user: s.user }),
};

export const useResources = () =>
  useQuery({
    queryKey: ['resources'],
    queryFn: () => api('/resources', z.object({ resources: z.array(s.resource) })),
    select: (d) => d.resources,
  });
export const useResource = (id: string) =>
  useQuery({
    queryKey: ['resources', id],
    queryFn: () => api(`/resources/${id}`, z.object({ resource: s.resource })),
    select: (d) => d.resource,
  });

const availability = (id: string, date: string, enabled = true) => ({
  enabled,
  queryKey: ['availability', id, date, Boolean(getToken())],
  queryFn: () =>
    api(
      `/resources/${id}/availability?date=${date}`,
      z.object({ resourceId: z.string(), date: z.string(), slots: z.array(s.slot) }),
    ),
  refetchInterval: 20_000,
});
export const useAvailability = (id: string, date: string) => useQuery(availability(id, date));
export const useAvailabilities = (ids: string[], date: string) =>
  useQueries({ queries: ids.map((id) => availability(id, date)) });

/** The free slots of each place today, or of tomorrow once the last slot of today has started. */
export function useFreeSlots(ids: string[]) {
  const today = useAvailabilities(ids, dateKey());
  const over = today.map((q) => Boolean(q.data && dayOver(q.data.slots)));
  const tomorrow = useQueries({
    queries: ids.map((id, i) => availability(id, dateKey(Date.now(), 1), over[i])),
  });
  return ids.map((_, i) => ({
    day: over[i] ? 'tomorrow' : 'today',
    free: (over[i] ? tomorrow : today)[i]?.data?.slots.filter((x) => x.status === 'free'),
  }));
}

export const useMyBookings = (when: 'upcoming' | 'past') =>
  useQuery({
    queryKey: ['bookings', when],
    queryFn: () => api(`/bookings/me?when=${when}`, z.object({ bookings: z.array(s.booking) })),
    select: (d) => d.bookings,
    refetchInterval: 30_000,
  });

export const useWaitlist = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['waitlist'],
    queryFn: () => api('/waitlist/me', z.object({ entries: z.array(s.entry) })),
    select: (d) => d.entries,
    enabled: Boolean(user),
    // Offers last 10 minutes, so look often while one could arrive.
    refetchInterval: (q) =>
      q.state.data?.entries.some((e) => e.status === 'waiting' || e.status === 'offered')
        ? 5_000
        : 30_000,
  });
};

export const useNotifications = () => {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      api(
        '/notifications',
        z.object({ notifications: z.array(s.notification), unreadCount: z.number() }),
      ),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });
};

/** A write. Afterwards every list that could have changed is fetched again. */
export function useWrite<V, R>(run: (vars: V) => Promise<R>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: run, onSettled: () => void client.invalidateQueries() });
}
