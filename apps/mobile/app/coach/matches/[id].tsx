import { Avatar, Badge, Button, Card, colors, ConfirmDialog, Icon, Input, ListRow, Row, Section, Sheet, SuccessScreen, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { Page } from '@/components/page';
import { shortTeam } from '@/components/result-tile';
import { api, errorText, useApi, useSend } from '@/lib/api';
import { toCount } from '@/lib/coach';
import { dots, fmtDay, fmtLong, ymdOf } from '@/lib/format';
import { finish } from '@/lib/nav';
import type { CoachMatch, Position } from '@/types';

function Score({ label, value, onChange, testID }: { label: string; value: string; onChange: (v: string) => void; testID: string }) {
  return (
    <TextInput
      accessibilityLabel={label} testID={testID} value={value} onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 3))} keyboardType="number-pad" selectTextOnFocus placeholder="0" placeholderTextColor={colors.bar} maxFontSizeMultiplier={1.2}
      style={{ width: 110, height: 64, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, textAlign: 'center', fontFamily: 'Cairo_700Bold', fontSize: 32, color: colors.navy }}
    />
  );
}

function Form({ m }: { m: CoachMatch }) {
  const [us, setUs] = useState(m.scoreFor?.toString() ?? '');
  const [them, setThem] = useState(m.scoreAgainst?.toString() ?? '');
  const [scorers, setScorers] = useState(m.scorers);
  const [best, setBest] = useState(m.playerOfMatchId);
  const [note, setNote] = useState(m.note ?? '');
  const [picking, setPicking] = useState<'scorer' | 'best' | null>(null);
  const [asking, setAsking] = useState(false);
  const send = useSend(
    () => api.post<{ headline: string; round: number | null; position: Position | null }>(`/coach/matches/${m.id}/result`, {
      scoreFor: toCount(us), scoreAgainst: toCount(them), scorers: scorers.filter((s) => s.points > 0), playerOfMatchId: best ?? undefined, note: note.trim() || undefined,
    }),
    () => setAsking(false),
  );
  if (send.data) {
    const { headline, round, position: p } = send.data;
    return (
      <SuccessScreen
        title={tr('Result saved')}
        subtitle={p ? tr('The standings and every player’s dashboard are updated.') : tr('Your players were notified.')}
        cardTitle={headline}
        cardLines={[dots(!!round && tr('Round {n}', { n: round }), p && tr('Now {record}, {n} points', { record: p.drawn ? `${p.won}–${p.drawn}–${p.lost}` : `${p.won}–${p.lost}`, n: p.points }))].filter(Boolean)}
        primary={tr('Back to results')}
        onPrimary={() => finish('/coach/results')}
      />
    );
  }
  const basketball = m.sport === 'basketball';
  const nameOf = (id: string) => m.players.find((p) => p.playerId === id);
  const ready = us !== '' && them !== '';
  const a = toCount(us);
  const b = toCount(them);
  const tooMany = scorers.reduce((n, s) => n + s.points, 0) > a;
  const day = ymdOf(m.startTime);
  const outcome = !ready ? null : a > b
    ? { label: m.countsForLeague ? tr('Win  •  +{n} points', { n: m.pointsForWin }) : tr('Win'), bg: 'limeTint', c: 'limeDark' } as const
    : a < b ? { label: tr('Loss'), bg: 'redTint', c: 'red' } as const
    : { label: m.countsForLeague ? tr('Draw  •  +1 point') : tr('Draw'), bg: 'greyTint', c: 'steel' } as const;
  const choices = picking === 'scorer' ? m.players.filter((p) => !scorers.some((s) => s.playerId === p.playerId)) : m.players;
  const team = (name: string, label: string, mine: boolean, value: string, set: (v: string) => void) => (
    <View style={{ flex: 1, alignItems: 'center', gap: 8 }}>
      <Avatar name={name} bg={mine ? 'blue' : 'redTint'} c={mine ? 'white' : 'red'} />
      <T v="13S" c="steel" center numberOfLines={1}>{label}</T>
      <Score label={tr('Score of {team}', { team: label })} value={value} onChange={set} testID={mine ? 'score-us' : 'score-them'} />
    </View>
  );
  return (
    <>
      <Card pad={18}>
        <Row gap={4}>
          {team('Sportex Club', tr('Our team'), true, us, setUs)}
          <T v="24B" c="steel">–</T>
          {team(shortTeam(m.opponent), m.opponent, false, them, setThem)}
        </Row>
        {outcome ? <Row style={{ justifyContent: 'center' }}><Badge {...outcome} /></Row> : null}
        {m.countsForLeague ? null : <T v="12M" c="steel" center>{tr('Friendly match. It does not change the league table.')}</T>}
      </Card>
      <Section big title={tr('Top scorers')}>
        <Card pad={18} gap={10}>
          {scorers.map((s) => {
            const p = nameOf(s.playerId);
            const label = p?.fullName ?? tr('Former player');
            return (
              <Row key={s.playerId} gap={10}>
                <Avatar name={label} size={36} />
                <View style={{ flex: 1 }}><T v="14S">{label}</T>{p?.jerseyNumber != null ? <T v="12M" c="steel">{`#${p.jerseyNumber}`}</T> : null}</View>
                <TextInput accessibilityLabel={basketball ? tr('Points of {name}', { name: label }) : tr('Goals of {name}', { name: label })} testID={`points-${p?.jerseyNumber}`} value={s.points ? String(s.points) : ''} placeholder="0" placeholderTextColor={colors.muted} keyboardType="number-pad" selectTextOnFocus
                  onChangeText={(t) => setScorers(scorers.map((x) => (x === s ? { ...x, points: toCount(t) } : x)))}
                  style={{ width: 52, height: 44, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, textAlign: 'center', fontFamily: 'Cairo_700Bold', fontSize: 15, color: colors.navy }} />
                <T v="13M" c="steel">{basketball ? tr('pts') : tr('goals')}</T>
                <Tap onPress={() => setScorers(scorers.filter((x) => x !== s))} label={tr('Remove {name}', { name: label })} style={{ width: 32, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={16} c="steel" /></Tap>
              </Row>
            );
          })}
          {tooMany ? <T v="12M" c="red">{tr('The scorers have more points than the team')}</T> : null}
          <Tap onPress={() => setPicking('scorer')} label={tr('Add scorer')} testID="add-scorer" style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="plus" size={18} c="ink" /><T v="14S" c="ink">{tr('Add scorer')}</T></Tap>
        </Card>
      </Section>
      <Section big title={tr('Player of the match')}>
        <Tap onPress={() => setPicking('best')} label={tr('Player of the match')} testID="best">
          <Card pad={16}><Row gap={12}><Icon name="star" size={20} c="amberIcon" /><T v="15S" c={best ? 'navy' : 'steel'} flex>{best ? nameOf(best)?.fullName ?? tr('Former player') : tr('Choose a player')}</T><Icon name="chevronSmall" size={18} c="steel" /></Row></Card>
        </Tap>
      </Section>
      <Section big title={tr('Note for the team')}>
        <Input multiline value={note} onChangeText={setNote} maxLength={1000} placeholder={tr('Your players read this with the result')} accessibilityLabel={tr('Note for the team')} testID="note" />
      </Section>
      {send.error && !asking ? <T v="13S" c="red">{errorText(send.error)}</T> : null}
      <Button label={m.completed ? tr('Save correction') : tr('Save result')} disabled={!ready || tooMany} loading={send.isPending} onPress={() => { if (m.isFuture || m.completed) { send.reset(); setAsking(true); } else send.mutate(undefined); }} testID="save-result" />

      <Sheet visible={!!picking} onClose={() => setPicking(null)} title={picking === 'best' ? tr('Player of the match') : tr('Add scorer')}>
        {choices.map((p) => (
          <ListRow key={p.playerId} left={<Avatar name={p.fullName} size={36} />} title={p.fullName} subtitle={p.jerseyNumber != null ? `#${p.jerseyNumber}` : null} chevron={false} testID={`pick-${p.fullName}`}
            right={picking === 'best' && p.playerId === best ? <Icon name="check" size={20} c="ink" /> : null}
            onPress={() => { if (picking === 'best') setBest(p.playerId === best ? null : p.playerId); else setScorers([...scorers, { playerId: p.playerId, points: 0 }]); setPicking(null); }} />
        ))}
      </Sheet>
      <ConfirmDialog
        visible={asking}
        danger={false}
        title={m.completed ? tr('Change this result?') : tr('Record it before the match?')}
        message={m.completed ? tr('The league table is worked out again and your players are notified.') : tr('This match is planned for {day}. The league table changes at once.', { day: fmtLong(day) })}
        safe={tr('Cancel')}
        action={tr('Save {score}', { score: `${a}–${b}` })}
        loading={send.isPending}
        error={send.error ? errorText(send.error) : null}
        onClose={() => setAsking(false)}
        onConfirm={() => send.mutate(undefined)}
      />
    </>
  );
}

export default function RecordResult() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useApi<CoachMatch>(`/coach/matches/${id}`);
  const m = q.data;
  return (
    <Page q={q} title={m?.completed ? tr('Match result') : tr('Record result')} subtitle={m ? dots(!!m.round && tr('Round {n}', { n: m.round }), fmtDay(ymdOf(m.startTime)), tr('vs {team}', { team: m.opponent })) : undefined} gap={20}>
      {(d) => <Form m={d} />}
    </Page>
  );
}
