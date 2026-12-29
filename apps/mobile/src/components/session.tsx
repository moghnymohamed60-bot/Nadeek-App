import { Badge, Card, Color, colors, Icon, Row, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';
import { fmtRange, fmtTime } from '@/lib/format';
import type { SessionItem, SessionKind } from '@/types';

export const KIND: Record<SessionKind, { label: string; short: string; bg: Color; c: Color; bar: Color }> = {
  COURT: { label: 'Court session', short: 'Court', bg: 'tint', c: 'ink', bar: 'blue' },
  GYM: { label: 'Gym session', short: 'Gym', bg: 'amberTint', c: 'amberIcon', bar: 'navy' },
  MATCH: { label: 'Match day', short: 'Match', bg: 'limeTint', c: 'limeDark', bar: 'lime' },
  REST: { label: 'Rest day', short: 'Rest', bg: 'greyTint', c: 'steel', bar: 'bar' },
};

/** "10:00 AM – 12:00 PM", or only the start of a match, or nothing on a rest day. */
export const when = (s: { kind: string; startTime: string; endTime: string }) =>
  s.kind === 'REST' ? tr('No team training') : s.kind === 'MATCH' ? fmtTime(s.startTime) : fmtRange(s.startTime, s.endTime);

export function ClockTile({ at, size = 60 }: { at: string; size?: number }) {
  const [time, half] = fmtTime(at).split(' ');
  return (
    <View style={{ width: size, height: size, borderRadius: 14, backgroundColor: colors.blue, alignItems: 'center', justifyContent: 'center' }}>
      <T v="16B" c="white" style={{ lineHeight: 22 }}>{time}</T>
      <T v="11S" c="white" style={{ lineHeight: 14 }}>{half}</T>
    </View>
  );
}

export function SessionCard({ s, next, onPress }: { s: SessionItem; next?: string; onPress: () => void }) {
  const k = KIND[s.kind];
  return (
    <Tap onPress={onPress} label={`${s.title}, ${when(s)}`}>
      <Card pad={18} r={22}>
        <Row gap={14}>
          {s.kind === 'REST' ? null : <ClockTile at={s.startTime} />}
          <View style={{ flex: 1, gap: 2 }}>
            <Badge label={tr(k.label)} bg={k.bg} c={k.c} />
            <T v="18B">{s.title}</T>
            <T v="13M" c="steel">{s.kind === 'REST' ? s.notes ?? when(s) : `${when(s)}  •  ${s.location}`}</T>
            {s.playerNames.length ? <T v="12S" c="ink">{s.playerNames.join(', ')}</T> : null}
          </View>
        </Row>
        {s.drills.length ? (
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {s.drills.map((d) => (
              <View key={d} style={{ backgroundColor: colors.bg, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}><T v="12S" c="steel">{d}</T></View>
            ))}
          </Row>
        ) : null}
        {next ? (
          <Row gap={10} style={{ backgroundColor: colors.bg, borderRadius: 14, padding: 12 }}>
            <Icon name="clock" size={18} c="steel" />
            <T v="13M" c="steel" flex>{next}</T>
          </Row>
        ) : null}
      </Card>
    </Tap>
  );
}
