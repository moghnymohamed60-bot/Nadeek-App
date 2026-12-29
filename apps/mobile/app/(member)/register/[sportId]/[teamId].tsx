import { Button, Card, Fact, Note, Pill, SuccessScreen, T, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Check } from '@/components/check';
import { ErrorLine, Page } from '@/components/page';
import { api, codeOf, useApi, useSend } from '@/lib/api';
import { ageToday, dots, firstName, fmtDate } from '@/lib/format';
import { finish } from '@/lib/nav';
import type { Registration, TeamsView } from '@/types';

export default function ConfirmTeam() {
  const { sportId, teamId } = useLocalSearchParams<{ sportId: string; teamId: string }>();
  const q = useApi<TeamsView>(`/sports/${sportId}/teams`);
  const [picked, setPicked] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const send = useSend(() => api.post<Registration>('/registrations', { teamId, memberId: member?.id, guardianConsent: agreed }));

  const team = q.data?.items.find((t) => t.id === teamId);
  const member = q.data?.members.find((m) => (picked ? m.id === picked : m.isMe)) ?? q.data?.members[0];
  const joined = !!member && !!team?.joined.includes(member.id);
  const waiting = !!member && !!team?.requested.includes(member.id);
  const minor = !!member && ageToday(member.birthDate) < 18;
  // The server has the last word: somebody else may have taken the last place a moment ago.
  const code = send.error ? codeOf(send.error) : null;
  const full = !joined && (!!team?.isFull || code === 'TEAM_FULL');

  if (send.data) {
    return (
      <SuccessScreen
        title={tr('Registration request sent')}
        subtitle={tr('The sports team will review your request and get back to you')}
        primary={tr('View request status')}
        onPrimary={() => finish(`/register/status/${send.data.id}`)}
        secondary={tr('Back to services')}
        secondaryKind="secondary"
        onSecondary={() => finish('/services')}
        onDone={() => finish('/services')}
      />
    );
  }
  return (
    <Page q={q} title={tr('Confirm registration')} gap={12} footer={team && member ? (
      <>
        {full || joined ? null : <ErrorLine error={send.error} />}
        <Button
          label={joined ? tr('Already registered') : full ? tr('Team full') : waiting ? tr('Request already sent') : tr('Send registration request')}
          disabled={joined || full || waiting || (minor && !agreed)}
          loading={send.isPending}
          onPress={() => send.mutate(undefined)}
          testID="send-request"
        />
      </>
    ) : null}>
      {(d) => {
        if (!team || !member) return <Note tone="red">{tr('This team is no longer open for registration.')}</Note>;
        return (
          <>
            {d.members.length > 1 ? (
              <View style={{ gap: 8 }}>
                <T v="13S">{tr('Who would like to join?')}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {d.members.map((m) => <Pill key={m.id} label={m.isMe ? tr('Me') : firstName(m.fullName)} selected={m.id === member.id} onPress={() => { setPicked(m.id); setAgreed(false); send.reset(); }} />)}
                </View>
              </View>
            ) : null}
            <Card pad={16} r={16} gap={0}>
              <T v="20B" accessibilityRole="header">{dots(d.sport.name, team.ageGroup)}</T>
              <T v="12S" c="ink">{d.sport.isTeamSport ? tr('Team sport') : tr('Individual sport')}</T>
              <Fact label={tr('Member')} value={dots(member.fullName, tr('ID {id}', { id: member.membershipNo }))} />
              <Fact label={tr('Age')} value={dots(String(ageToday(member.birthDate)), tr('Born {day}', { day: fmtDate(member.birthDate) }))} />
              <Fact label={tr('Age group')} value={tr('{group} team', { group: team.ageGroup })} />
              {team.coachName ? <Fact label={tr('Coach')} value={team.coachName} /> : null}
              {joined || full || waiting ? (
                <Fact label={tr('Status')} value={joined ? (member.isMe ? tr('You are already registered in this team') : tr('{name} is already registered in this team', { name: firstName(member.fullName) })) : full ? tr('This team is full. Choose another age group or sport.') : tr('Waiting for the sports team')} />
              ) : null}
            </Card>
            {joined || full || waiting ? null : (
              <>
                {team.fits.includes(member.id) ? null : <Note icon="info">{tr('This team is for a different age group, so the coach will review your request before you can join')}</Note>}
                {minor ? <Check value={agreed} onChange={setAgreed} testID="guardian" label={member.isMe ? tr('My parent or guardian agrees that I join this team and that the club keeps my training data') : tr('I am the parent or guardian of {name}. I agree that they join this team and that the club keeps their training data', { name: firstName(member.fullName) })} /> : null}
              </>
            )}
          </>
        );
      }}
    </Page>
  );
}
