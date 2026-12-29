import { Button, Card, Color, colors, Divider, IconName, IconTile, ListCard, Row, Screen, StateView, T, Tap, tr } from '@sportex/ui';
import { useInfiniteQuery } from '@tanstack/react-query';
import React from 'react';
import { View } from 'react-native';
import { Load } from '@/components/page';
import { api, useApi } from '@/lib/api';
import { fmtEgp, fmtShort, groupBy, monthName, monthShort, num } from '@/lib/format';
import { go } from '@/lib/nav';
import { useAuth } from '@/store/auth';
import type { List, PaymentItem, PaymentSummary } from '@/types';

const LOOK: Record<string, [IconName, Color, Color]> = {
  Membership: ['membership', 'tint', 'ink'],
  'Sports academy': ['basketball', 'greyTint', 'navy'],
  'Court bookings': ['calendar', 'tint', 'ink'],
  Gym: ['gym', 'limeTint', 'limeDark'],
  'Visitor invitations': ['visitor', 'amberTint', 'amber'],
  Trips: ['trip', 'amberTint', 'amber'],
};
const SHADES = ['#10182D', '#176BFF', '#5F8E17', '#5A8FE8', '#56647A', '#8A5A00'];
const PAGE = 20;

export default function Payments() {
  const name = useAuth((s) => s.user?.fullName);
  const sum = useApi<PaymentSummary>('/payments/summary');
  const list = useInfiniteQuery({
    queryKey: ['/payments'],
    queryFn: ({ pageParam }) => api.get<List<PaymentItem>>(`/payments?page=${pageParam}&limit=${PAGE}`),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (pages.length * PAGE < (last.total ?? 0) ? pages.length + 1 : undefined),
  });
  const status = (p: PaymentItem): [string, Color] =>
    p.status === 'SUCCEEDED' ? [tr('Paid'), 'green'] : p.status === 'REFUNDED' ? [p.refundedEgp && p.refundedEgp < p.amountEgp ? tr('Part refunded') : tr('Refunded'), 'steel'] : p.status === 'PENDING' ? [tr('Waiting'), 'amber'] : [tr('Failed'), 'red'];

  return (
    <Screen onRefresh={() => { void sum.refetch(); void list.refetch(); }} header={
      <View>
        <T v="28B" accessibilityRole="header">{tr('Payments')}</T>
        <T v="13M" c="steel">{`${name}${sum.data?.months.length ? `  •  ${monthShort(sum.data.months[0]!.month)} – ${monthShort(sum.data.months.at(-1)!.month)} ${sum.data.months.at(-1)!.month.slice(0, 4)}` : ''}`}</T>
      </View>
    }>
      <Load q={sum}>
        {(d) => {
          const top = Math.max(1, ...d.months.map((m) => m.totalEgp));
          const last = d.months.at(-1);
          const total = d.categories.reduce((n, c) => n + c.totalEgp, 0);
          return (
            <>
              <Card bg="navy" r={24} gap={18}>
                <Row align="flex-end">
                  <View style={{ flex: 1 }}>
                    <T v="12S" c="onDarkMuted">{tr('Total spent')}</T>
                    <T v="32B" c="onDark">{fmtEgp(d.totalEgp)}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end', paddingBottom: 8 }}>
                    <T v="13S" c="onDark">{d.count === 1 ? tr('1 payment') : tr('{n} payments', { n: d.count })}</T>
                    {d.months[0] ? <T v="12M" c="onDarkMuted">{tr('since {month}', { month: monthName(d.months[0].month) })}</T> : null}
                  </View>
                </Row>
                <Row gap={14} align="flex-end" style={{ minHeight: 150 }}>
                  {d.months.map((m, i) => {
                    const now = i === d.months.length - 1;
                    return (
                      <View key={m.month} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${monthName(m.month)}: ${fmtEgp(m.totalEgp)}`}>
                        <T v="12S" c={now ? 'lime' : 'onDarkMuted'}>{num(m.totalEgp)}</T>
                        <View style={{ width: '100%', height: Math.max(4, (110 * m.totalEgp) / top), borderRadius: 8, backgroundColor: now ? colors.lime : 'rgba(244,247,251,0.18)' }} />
                        <T v="12S" c={now ? 'onDark' : 'onDarkMuted'}>{monthShort(m.month)}</T>
                      </View>
                    );
                  })}
                </Row>
                {last ? (
                  <Row style={{ backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: 12, justifyContent: 'space-between' }}>
                    <T v="13M" c="onDark">{tr('{month} so far', { month: monthName(last.month) })}</T>
                    <T v="15B" c="lime">{fmtEgp(last.totalEgp)}</T>
                  </Row>
                ) : null}
              </Card>

              {d.dues.length ? (
                <View style={{ gap: 12 }}>
                  <T v="18B" accessibilityRole="header">{tr('Upcoming payments')}</T>
                  <ListCard>
                    {d.dues.map((x) => (
                      <Tap key={x.key} onPress={() => go(x.deepLink)} label={`${x.title}, ${fmtEgp(x.amountEgp)}`}>
                        <Row gap={14} style={{ paddingVertical: 12 }}>
                          <IconTile name="clock" bg="amberTint" c="amber" />
                          <View style={{ flex: 1 }}><T v="15S">{x.title}</T><T v="12M" c="steel">{x.detail}</T></View>
                          <View style={{ alignItems: 'flex-end' }}><T v="15B">{fmtEgp(x.amountEgp)}</T><T v="12S" c="ink">{tr('Pay')}</T></View>
                        </Row>
                      </Tap>
                    ))}
                  </ListCard>
                </View>
              ) : null}

              {total ? (
                <Card>
                  <T v="18B" accessibilityRole="header">{tr('Where it went')}</T>
                  <Row gap={3}>
                    {d.categories.map((c, i) => <View key={c.name} style={{ flex: c.totalEgp, height: 12, borderRadius: 3, backgroundColor: SHADES[i % SHADES.length] }} />)}
                  </Row>
                  <View>
                    {d.categories.map((c, i) => (
                      <React.Fragment key={c.name}>
                        {i ? <Divider /> : null}
                        <Row gap={10} style={{ paddingVertical: 10 }}>
                          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: SHADES[i % SHADES.length] }} />
                          <T v="14S" flex>{tr(c.name)}</T>
                          <T v="13M" c="steel">{`${Math.round((c.totalEgp / total) * 100)}%`}</T>
                          <T v="14B" style={{ minWidth: 86, textAlign: 'right' }}>{fmtEgp(c.totalEgp)}</T>
                        </Row>
                      </React.Fragment>
                    ))}
                  </View>
                </Card>
              ) : null}
            </>
          );
        }}
      </Load>
      <View style={{ gap: 12 }}>
        <T v="18B" accessibilityRole="header">{tr('Recent payments')}</T>
        {list.data ? (
          <>
            {!list.data.pages[0]!.items.length ? <StateView mode="empty" icon="payments" title={tr('No payments yet')} message={tr('Bookings, renewals and trips you pay for are listed here.')} /> : null}
            {groupBy(list.data.pages.flatMap((p) => p.items), (p) => p.day.slice(0, 7)).map(([month, items]) => (
              <View key={month} style={{ gap: 12 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="13B" c="steel">{monthName(month)}</T>
                  <T v="13S" c="steel">{fmtEgp(sum.data?.months.find((m) => m.month === month)?.totalEgp ?? items.reduce((n, p) => n + (p.status === 'SUCCEEDED' ? p.amountEgp : 0), 0))}</T>
                </Row>
                <ListCard>
                  {items.map((p) => {
                    const [icon, bg, c] = LOOK[p.category] ?? LOOK.Membership!;
                    const [word, tone] = status(p);
                    const row = (
                      <Row gap={14} style={{ paddingVertical: 12 }}>
                        <IconTile name={icon} bg={bg} c={c} />
                        <View style={{ flex: 1 }}><T v="15S">{p.title}</T><T v="12M" c="steel">{`${fmtShort(p.day)}  •  ${tr(p.category)}`}</T></View>
                        <View style={{ alignItems: 'flex-end' }}><T v="15B">{fmtEgp(p.amountEgp)}</T><T v="12S" c={tone}>{word}</T></View>
                      </Row>
                    );
                    return p.deepLink ? <Tap key={p.id} onPress={() => go(p.deepLink!)} label={`${p.title}, ${fmtEgp(p.amountEgp)}, ${word}`}>{row}</Tap> : <View key={p.id}>{row}</View>;
                  })}
                </ListCard>
              </View>
            ))}
            {list.hasNextPage ? <Button small kind="secondary" label={tr('Show older payments')} loading={list.isFetchingNextPage} onPress={() => void list.fetchNextPage()} /> : null}
          </>
        ) : sum.isError ? null : <Load q={list}>{() => null}</Load>}
      </View>
    </Screen>
  );
}
