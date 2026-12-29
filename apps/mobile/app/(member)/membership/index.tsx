import { daysBetween } from '@sportex/shared';
import { Bar, Button, Card, colors, Fact, Icon, ListCard, ListRow, Row, Section, SportexLogo, T, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { addDays, dayParts, dots, firstName, fmtDate, fmtEgp, fmtShort, joinNames, memberType } from '@/lib/format';
import { go } from '@/lib/nav';
import type { MembershipView } from '@/types';

const shortDate = (day: string) => `${fmtShort(day)} ${day.slice(0, 4)}`;

export default function Membership() {
  const q = useApi<MembershipView>('/members/me/membership');
  return (
    <Page q={q} title={tr('My membership')}>
      {(d) => {
        const { profile: p } = d;
        const m = p.membership;
        const total = m ? daysBetween(m.startDate, m.endDate) + 1 : 1;
        const joined = dayParts(p.joinedOn);
        const soon = !!m && m.startDate > d.today;
        const main = p.type === 'MAIN';
        return (
          <>
            <View style={{ gap: 12 }}>
              <Card bg="navy" r={22} gap={22} style={{ overflow: 'hidden' }}>
                <View aria-hidden style={{ position: 'absolute', end: -30, bottom: -20, opacity: 0.14 }}><Icon name="logoSymbol" size={200} c="white" /></View>
                <Row style={{ justifyContent: 'space-between' }}>
                  <SportexLogo onDark width={121} />
                  <Row gap={6} style={{ backgroundColor: m?.active ? colors.lime : colors.redTint, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2 }}>
                    <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: m?.active ? colors.navy : colors.red }} />
                    <T v="12B" c={m?.active ? 'navy' : 'red'}>{m?.active ? tr('Active') : soon ? tr('Starts soon') : tr('Expired')}</T>
                  </Row>
                </Row>
                <View>
                  <T v="24B" c="onDark">{p.fullName}</T>
                  <T v="14M" c="onDarkMuted">{memberType(p.type)}</T>
                </View>
                <Row gap={24}>
                  <View><T v="11S" c="onDarkMuted">{tr('Member ID')}</T><T v="16B" c="onDark">{p.membershipNo}</T></View>
                  <View><T v="11S" c="onDarkMuted">{tr('Valid until')}</T><T v="16B" c="onDark">{m ? shortDate(m.endDate) : '–'}</T></View>
                </Row>
              </Card>
              {d.linkedTo ? (
                <Row gap={8}>
                  <Icon name="family" size={18} c="steel" />
                  <T v="13M" c="steel" flex>{dots(tr('Linked to {name}, main member', { name: d.linkedTo.fullName }), tr('ID {id}', { id: d.linkedTo.membershipNo }))}</T>
                </Row>
              ) : null}
            </View>

            <Card gap={12}>
              {m ? (
                <>
                  <Row align="flex-start">
                    <View style={{ flex: 1 }}>
                      <T v="12S" c="steel">{tr('Current period')}</T>
                      <T v="16B">{`${shortDate(m.startDate)} – ${shortDate(m.endDate)}`}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T v="24B" c="ink" style={{ lineHeight: 34 }}>{Math.max(0, d.daysLeft)}</T>
                      <T v="12M" c="steel">{d.daysLeft === 1 ? tr('day left') : tr('days left')}</T>
                    </View>
                  </Row>
                  <Bar value={(100 * (total - d.daysLeft)) / total} />
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T v="12M" c="steel">{soon ? tr('Starts {day}', { day: fmtShort(m.startDate) }) : tr('Started {day}', { day: fmtShort(m.startDate) })}</T>
                    <T v="12M" c="steel">{tr('Renews {day}', { day: shortDate(addDays(m.endDate, 1)) })}</T>
                  </Row>
                </>
              ) : <T v="16B">{tr('No active membership')}</T>}
              <Button small label={tr('Renew me or my family')} onPress={() => go('/membership/renew')} testID="renew" />
              <T v="12M" c="steel" center>{m ? tr('You can renew early. The new year starts when this one ends') : tr('Your new membership year starts on the day you pay')}</T>
            </Card>

            <ListCard>
              <ListRow icon="family" title={tr('Family membership')} subtitle={p.family.length ? joinNames(p.family.map((f) => firstName(f.fullName))) : tr('Add your family members')} onPress={() => go('/family')} />
              <ListRow icon="payments" title={tr('Payments and receipts')} subtitle={d.lastPaid ? dots(tr('Last paid {day}', { day: shortDate(d.lastPaid.day) }), fmtEgp(d.lastPaid.amountEgp)) : tr('No payments yet')} onPress={() => go('/payments')} />
              {main ? null : (
                <ListRow
                  icon="membership"
                  title={tr('Change to main membership')}
                  subtitle={d.switchRequest?.status === 'PENDING' ? tr('Under review') : d.canSwitch ? tr('You can apply with 8 documents') : tr('Available from age 21')}
                  onPress={d.switchRequest?.status === 'PENDING' ? () => go(`/membership/switch/${d.switchRequest!.id}`) : d.canSwitch ? () => go('/membership/switch') : undefined}
                  testID="switch"
                />
              )}
            </ListCard>

            <Section big title={tr('Membership details')}>
              <ListCard>
                <Fact label={tr('Member type')} value={memberType(p.type)} />
                <Fact label={tr('Date of birth')} value={fmtDate(p.birthDate)} />
                <Fact label={tr('Member since')} value={`${joined.month} ${joined.year}`} />
                {m ? <Fact label={tr('Annual fee')} value={fmtEgp(m.priceEgp)} /> : null}
              </ListCard>
            </Section>
          </>
        );
      }}
    </Page>
  );
}
