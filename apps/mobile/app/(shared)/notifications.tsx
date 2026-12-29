import { Color, colors, Icon, IconName, IconTile, ListCard, Row, Screen, Section, StateView, T, Tap, tr } from '@sportex/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import React from 'react';
import { View } from 'react-native';
import { ErrorLine, Load } from '@/components/page';
import { api, queryClient, useSend } from '@/lib/api';
import { ago } from '@/lib/format';
import { back, go } from '@/lib/nav';
import type { List, NotificationItem } from '@/types';

/** The picture that goes with the kind of notification. */
function look(type: string): [IconName, Color, Color] {
  if (/RECOVERY|INJUR|MEDICAL|CLEARED|HOLD|DOCTOR|QUESTION/.test(type)) return ['recovery', 'redTint', 'red'];
  if (/PAYMENT|REFUND|DUE/.test(type)) return ['check', 'greenTint', 'green'];
  if (/MATCH|RESULT/.test(type)) return ['trophy', 'limeTint', 'limeDark'];
  if (/VISITOR|INVITE/.test(type)) return ['visitor', 'amberTint', 'amber'];
  if (/TRIP/.test(type)) return ['trip', 'amberTint', 'amber'];
  if (/BOOKING|SESSION|TRAINING|REMINDER|ATTEND|ABSENT/.test(type)) return ['calendar', 'tint', 'ink'];
  if (/FAMILY/.test(type)) return ['family', 'greyTint', 'navy'];
  if (/MEMBERSHIP|SWITCH|RENEW/.test(type)) return ['membership', 'tint', 'ink'];
  if (/REGISTRATION/.test(type)) return ['basketball', 'tint', 'ink'];
  if (/ANALYTICS|RATING/.test(type)) return ['dashboard', 'tint', 'ink'];
  return ['news', 'tint', 'ink'];
}
type Answer = List<NotificationItem> & { unreadCount: number };

export default function Notifications() {
  const q = useInfiniteQuery({
    queryKey: ['/notifications'],
    queryFn: ({ pageParam }) => api.get<Answer>(`/notifications?page=${pageParam}&limit=30`),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (pages.length * 30 < (last.total ?? 0) ? pages.length + 1 : undefined),
  });
  const all = useSend(() => api.post('/notifications/read-all'));
  const unread = q.data?.pages[0]?.unreadCount ?? 0;

  const open = (n: NotificationItem) => {
    if (!n.readAt) void api.post(`/notifications/${n.id}/read`).then(() => queryClient.invalidateQueries()).catch(() => {});
    if (n.deepLink) go(n.deepLink);
  };
  const list = (items: NotificationItem[]) => (
    <ListCard>
      {items.map((n) => {
        const [icon, bg, c] = look(n.type);
        return (
          <Tap key={n.id} onPress={() => open(n)} label={`${n.title}. ${n.body}${n.readAt ? '' : `. ${tr('Unread')}`}`} testID="notification">
            <Row gap={14} style={{ paddingVertical: 14 }}>
              <IconTile name={icon} bg={bg} c={c} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row gap={8} align="flex-start">
                  <T v={n.readAt ? '15S' : '15B'} flex>{n.title}</T>
                  <T v="12M" c="muted" style={{ paddingTop: 3 }}>{ago(n.createdAt)}</T>
                </Row>
                <T v="13M" c="steel">{n.body}</T>
              </View>
              {n.readAt ? null : <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.blue }} />}
            </Row>
          </Tap>
        );
      })}
    </ListCard>
  );

  return (
    <Screen
      title={tr('Notifications')} subtitle={q.data ? (unread ? tr('{n} unread', { n: unread }) : tr('All read')) : undefined} onBack={back} onRefresh={() => void q.refetch()}
      right={unread ? (
        <Tap onPress={() => all.mutate(undefined)} label={tr('Mark all read')} disabled={all.isPending} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }} testID="read-all">
          <T v="14S" c="ink">{tr('Mark all read')}</T>
        </Tap>
      ) : undefined}
    >
      <ErrorLine error={all.error} />
      <Load q={q}>
        {({ pages }) => {
          const items = pages.flatMap((p) => p.items);
          const fresh = items.filter((n) => !n.readAt);
          const old = items.filter((n) => n.readAt);
          if (!items.length) return <StateView mode="empty" icon="bell" title={tr('No notifications yet')} message={tr('News about your bookings, training and payments arrives here.')} />;
          return (
            <>
              {fresh.length ? <Section title={tr('New')}>{list(fresh)}</Section> : null}
              {old.length ? <Section title={tr('Earlier')}>{list(old)}</Section> : null}
              {q.hasNextPage ? (
                <Tap onPress={() => void q.fetchNextPage()} label={tr('Show older')} disabled={q.isFetchingNextPage} style={{ minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' }}>
                  <T v="14S" c="ink">{tr('Show older')}</T><Icon name="clock" size={16} />
                </Tap>
              ) : null}
            </>
          );
        }}
      </Load>
    </Screen>
  );
}
