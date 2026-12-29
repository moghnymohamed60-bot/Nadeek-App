import { Avatar, Badge, Button, Card, colors, Icon, IconTile, Input, ListRow, Row, Section, Sheet, StateView, SuccessScreen, T, Tap, tr } from '@sportex/ui';
import { useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { TextInput, View } from 'react-native';
import { ErrorLine, Page } from '@/components/page';
import { api, useApi, useSend } from '@/lib/api';
import { toCount } from '@/lib/coach';
import { dots, firstName, fmtDay, fmtShort, fmtTime } from '@/lib/format';
import { finish, go } from '@/lib/nav';
import type { CoachPlayer, MatchStats } from '@/types';

type Plain = 'minutes' | 'points' | 'rebounds' | 'assists' | 'steals' | 'turnovers';
type Shot = 'fieldGoals' | 'threePointers' | 'freeThrows';
type Skill = 'effort' | 'skill' | 'teamwork';
type Numbers = Record<Plain, number> & Record<Shot, { made: number; attempts: number }>;

const none = { made: 0, attempts: 0 };
const numbersOf = (s: MatchStats | null): Numbers => ({
  minutes: s?.minutes ?? 0, points: s?.points ?? 0, assists: s?.assists ?? 0, rebounds: s?.rebounds ?? 0, steals: s?.steals ?? 0, turnovers: s?.turnovers ?? 0,
  fieldGoals: s?.fieldGoals ?? none, threePointers: s?.threePointers ?? none, freeThrows: s?.freeThrows ?? none,
});

function Num({ label, value, onChange, testID, flex = true }: { label: string; value: number; onChange: (n: number) => void; testID: string; flex?: boolean }) {
  return (
    <TextInput
      accessibilityLabel={label} testID={testID} value={String(value)} onChangeText={(t) => onChange(toCount(t))} keyboardType="number-pad" selectTextOnFocus maxFontSizeMultiplier={1.4}
      style={{ ...(flex ? { width: '100%' } : { flex: 1 }), minWidth: 0, height: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, textAlign: 'center', fontFamily: 'Cairo_700Bold', fontSize: 17, color: colors.navy }}
    />
  );
}

function Rate({ label, value, onChange, id }: { label: string; value: number; onChange: (n: number) => void; id: string }) {
  return (
    <Row gap={0}>
      <T v="14S" flex>{label}</T>
      {[1, 2, 3, 4, 5].map((n) => (
        <Tap key={n} onPress={() => onChange(n)} label={tr('{label}: {n} out of 5', { label, n })} accessibilityState={{ selected: n === value }} testID={`${id}-${n}`} style={{ width: 32, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: n <= value ? colors.blue : colors.bar }} />
        </Tap>
      ))}
      <T v="13B" c="ink" style={{ width: 34, textAlign: 'right' }}>{value ? `${value}/5` : '–'}</T>
    </Row>
  );
}

/** Filled in again for each match, so that one match never shows the numbers of another. */
function Analytics({ p, target, onChange, onSaved }: { p: CoachPlayer; target: string; onChange: () => void; onSaved: (r: { about: string; commented: boolean }) => void }) {
  const match = p.matches.find((m) => m.id === target);
  const session = p.todaySessions.find((s) => s.id === target);
  const [n, setN] = useState(() => numbersOf(match?.stats ?? null));
  const [rating, setRating] = useState<Record<Skill, number>>(() => match?.stats?.rating ?? { effort: 0, skill: 0, teamwork: 0 });
  const [comment, setComment] = useState('');
  const basketball = p.sport === 'basketball';
  const shots: [Shot, string][] = [['fieldGoals', tr('Field goals')], ['threePointers', tr('3-pointers')], ['freeThrows', tr('Free throws')]];
  const wrong = shots.some(([k]) => n[k].made > n[k].attempts);
  const unrated = !rating.effort || !rating.skill || !rating.teamwork;
  const send = useSend(
    () => api.post<{ about: string; commented: boolean }>(`/coach/players/${p.playerId}/analytics`, { ...(match ? { matchId: match.id, stats: n } : { sessionId: target }), rating, comment: comment.trim() || undefined }),
    onSaved,
  );
  const field = (key: Plain, label: string) => (
    <View style={{ flex: 1, gap: 4 }}><T v="12S" c="steel">{label}</T><Num label={label} value={n[key]} onChange={(v) => setN({ ...n, [key]: v })} testID={key} /></View>
  );
  const won = match && match.scoreFor > match.scoreAgainst;
  const drew = match && match.scoreFor === match.scoreAgainst;
  const name = firstName(p.fullName);
  return (
    <>
      <View style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}><T v="18B" accessibilityRole="header">{match ? tr('Match analytics') : tr('Today’s session')}</T>{match ? <T v="13S" c="steel">{tr('Tap a number to edit')}</T> : null}</Row>
        <Card pad={18}>
          <Tap onPress={onChange} label={tr('Change match or session')} testID="change-match" style={{ backgroundColor: colors.bg, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flex: 1 }}>
              <T v="14S">{match ? dots(tr('vs {team}', { team: match.opponent }), fmtDay(match.day)) : session!.title}</T>
              <T v="12M" c={match ? (won ? 'green' : drew ? 'steel' : 'red') : 'steel'}>
                {match ? dots(`${won ? tr('Won') : drew ? tr('Drew') : tr('Lost')} ${match.scoreFor}–${match.scoreAgainst}`, match.homeAway === 'HOME' ? tr('Home') : tr('Away')) : dots(fmtTime(session!.startTime), session!.rated && tr('Already rated'))}
              </T>
            </View>
            <T v="13S" c="ink">{tr('Change')}</T>
          </Tap>
          {match ? (
            <>
              <Row gap={10}>{field('minutes', tr('Minutes'))}{field('points', basketball ? tr('Points') : tr('Goals'))}{basketball ? field('rebounds', tr('Rebounds')) : field('assists', tr('Assists'))}</Row>
              {basketball ? (
                <>
                  <Row gap={10}>{field('assists', tr('Assists'))}{field('steals', tr('Steals'))}{field('turnovers', tr('Turnovers'))}</Row>
                  <T v="13B">{tr('Shooting (made / attempts)')}</T>
                  <Row gap={10}>
                    {shots.map(([k, label]) => (
                      <View key={k} style={{ flex: 1, gap: 4 }}>
                        <T v="12S" c="steel">{label}</T>
                        <Row gap={2}>
                          <Num flex={false} label={tr('{label}, made', { label })} value={n[k].made} onChange={(v) => setN({ ...n, [k]: { ...n[k], made: v } })} testID={`${k}-made`} />
                          <T v="13M" c="steel">/</T>
                          <Num flex={false} label={tr('{label}, attempts', { label })} value={n[k].attempts} onChange={(v) => setN({ ...n, [k]: { ...n[k], attempts: v } })} testID={`${k}-attempts`} />
                        </Row>
                      </View>
                    ))}
                  </Row>
                  {wrong ? <T v="12M" c="red">{tr('Made shots cannot be more than attempts')}</T> : null}
                </>
              ) : null}
            </>
          ) : null}
          <T v="13B">{tr('Coach rating')}</T>
          <View>
            <Rate label={tr('Effort')} id="effort" value={rating.effort} onChange={(v) => setRating({ ...rating, effort: v })} />
            <Rate label={tr('Skill')} id="skill" value={rating.skill} onChange={(v) => setRating({ ...rating, skill: v })} />
            <Rate label={tr('Teamwork')} id="teamwork" value={rating.teamwork} onChange={(v) => setRating({ ...rating, teamwork: v })} />
          </View>
        </Card>
      </View>
      <Section big title={tr('Comment for {name}', { name })}>
        <Input multiline value={comment} onChangeText={setComment} maxLength={1000} placeholder={tr('What went well, and what to work on next')} accessibilityLabel={tr('Comment for {name}', { name })} testID="comment" hint={tr('{name} and their parent can read this in My dashboard', { name })} />
      </Section>
      <ErrorLine error={send.error} />
      <Button label={tr('Save analytics')} disabled={wrong || unrated} loading={send.isPending} onPress={() => send.mutate(undefined)} testID="save-analytics" />
      {unrated ? <T v="12M" c="steel" center>{tr('Give all three ratings to save')}</T> : null}
    </>
  );
}

export default function Player() {
  const { playerId } = useLocalSearchParams<{ playerId: string }>();
  const q = useApi<CoachPlayer>(`/coach/players/${playerId}`);
  const [target, setTarget] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<{ about: string; commented: boolean; match: boolean } | null>(null);
  const d = q.data;
  const now = target ?? d?.matches[0]?.id ?? d?.todaySessions[0]?.id;

  if (saved) {
    return (
      <SuccessScreen
        title={saved.match ? tr('Analytics saved') : tr('Rating saved')}
        subtitle={saved.commented ? tr('The player sees the new numbers and your comment in My dashboard.') : tr('The player sees the new numbers in My dashboard.')}
        cardTitle={saved.about}
        cardLines={[saved.match ? (saved.commented ? tr('Match stats, ratings and comment updated') : tr('Match stats and ratings updated')) : saved.commented ? tr('Rating and comment updated') : tr('Rating updated')]}
        primary={tr('Back to my players')}
        onPrimary={() => finish('/coach/players')}
      />
    );
  }
  const number = d?.jerseyNumber != null ? `#${d.jerseyNumber}` : null;
  return (
    <Page q={q} title={d?.fullName ?? tr('Player')} subtitle={d ? dots(number, d.position, d.teamName) : undefined} gap={20}>
      {(p) => {
        const stat = (value: string, label: string) => <View style={{ flex: 1, backgroundColor: colors.bg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 }}><T v="20B">{value}</T><T v="12M" c="steel">{label}</T></View>;
        const { health } = p;
        const pct = (v: number | null) => (v === null ? '–' : `${v}%`);
        return (
          <>
            <Card pad={18}>
              <Row gap={12}>
                <Avatar name={p.fullName} size={56} bg={health.onHold ? 'tint' : 'blue'} c={health.onHold ? 'ink' : 'white'} ring={!health.onHold} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="15S">{number ? tr('Player {n}', { n: number }) : p.fullName}</T>
                  <Badge label={health.onHold ? tr('Medical hold') : tr('Cleared to train')} bg={health.onHold ? 'redTint' : 'limeTint'} c={health.onHold ? 'red' : 'limeDark'} />
                </View>
              </Row>
              <Row gap={8} align="stretch">{stat(pct(p.attendance.percent), tr('Attendance'))}{stat(pct(p.averageRating), tr('Avg match rating'))}{stat(String(p.attendance.total), tr('Sessions'))}</Row>
            </Card>
            {now ? (
              <Analytics key={now} p={p} target={now} onChange={() => setOpen(true)} onSaved={(r) => setSaved({ ...r, match: p.matches.some((m) => m.id === now) })} />
            ) : <StateView mode="empty" icon="trophy" title={tr('Nothing to rate yet')} message={tr('You can rate a player after a match, or on the day of a session.')} />}
            {p.comments.length ? (
              <Card pad={18} gap={10}>
                {p.comments.map((c) => <View key={c.id} style={{ gap: 4 }}><T v="12S" c="steel">{dots(tr('Earlier'), fmtShort(c.day))}</T><T v="14M">{`“${c.comment}”`}</T></View>)}
              </Card>
            ) : null}
            <Section big title={tr('Health')}>
              <Card pad={18} gap={12}>
                <Row gap={12}>
                  <IconTile name="recovery" bg={health.onHold ? 'redTint' : 'limeTint'} c={health.onHold ? 'red' : 'limeDark'} />
                  <View style={{ flex: 1 }}>
                    <T v="15S" c={health.onHold ? 'red' : 'navy'}>{health.onHold ? tr('Medical hold') : tr('Cleared to train')}</T>
                    <T v="12M" c="steel">
                      {health.onHold
                        ? tr('With {doctor} since {day}. You’ll be told when {name} is cleared.', { doctor: health.doctorName ?? tr('the club doctor'), day: fmtShort(health.since!), name: firstName(p.fullName) })
                        : health.since ? tr('Last check by the club doctor: {day}', { day: fmtShort(health.since) }) : tr('No medical checks yet')}
                    </T>
                  </View>
                </Row>
                {health.onHold ? null : (
                  <Tap onPress={() => go(`/coach/injury?playerId=${p.playerId}`)} label={tr('Report an injury')} testID="report-injury" style={{ height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: colors.red, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="alert" size={20} c="red" /><T v="16B" c="red">{tr('Report an injury')}</T>
                  </Tap>
                )}
              </Card>
            </Section>
            <Sheet visible={open} onClose={() => setOpen(false)} title={tr('What do you want to rate?')}>
              {p.todaySessions.map((s) => <ListRow key={s.id} icon="clock" title={s.title} subtitle={dots(tr('Today'), fmtTime(s.startTime))} chevron={false} right={s.id === now ? <Icon name="check" size={20} c="ink" /> : null} onPress={() => { setTarget(s.id); setOpen(false); }} testID="rate-session" />)}
              {p.matches.map((m) => <ListRow key={m.id} icon="trophy" title={tr('vs {team}', { team: m.opponent })} subtitle={dots(fmtDay(m.day), `${m.scoreFor}–${m.scoreAgainst}`, m.stats ? null : tr('Not rated yet'))} chevron={false} right={m.id === now ? <Icon name="check" size={20} c="ink" /> : null} onPress={() => { setTarget(m.id); setOpen(false); }} />)}
            </Sheet>
          </>
        );
      }}
    </Page>
  );
}
