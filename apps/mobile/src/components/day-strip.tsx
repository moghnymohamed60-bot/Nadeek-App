import { colors, Icon, Row, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';
import { dayParts, fmtLong, fmtSpan } from '@/lib/format';

/** Seven days in a row, with small dots for what happens on each one, and arrows to other weeks. */
export function DayStrip({ days, selected, onSelect, onWeek, marks }: { days: string[]; selected: string | null; onSelect: (day: string) => void; onWeek?: (step: 1 | -1) => void; marks?: (day: string) => string[] }) {
  const arrow = (step: 1 | -1, label: string) => (
    <Tap onPress={() => onWeek!(step)} label={label} style={{ width: 44, height: 36, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: step }] }}>
      <Icon name="chevronSmall" size={18} c="ink" />
    </Tap>
  );
  return (
    <View style={{ gap: 4 }}>
      <Row gap={6}>
        {days.map((d) => {
          const on = d === selected;
          const x = dayParts(d);
          return (
            <Tap key={d} onPress={() => onSelect(d)} label={fmtLong(d)} accessibilityState={{ selected: on }} testID={`day-${d}`}
              style={{ flex: 1, minHeight: 72, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, backgroundColor: on ? colors.blue : colors.white, borderWidth: 1, borderColor: on ? colors.blue : colors.line }}>
              <T v="12S" c={on ? 'white' : 'steel'}>{x.weekdayShort}</T>
              <T v="18B" c={on ? 'white' : 'navy'}>{x.date}</T>
              {marks ? (
                <Row gap={3} style={{ height: 6 }}>
                  {marks(d).map((c, i) => <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: on ? colors.white : c }} />)}
                </Row>
              ) : null}
            </Tap>
          );
        })}
      </Row>
      {onWeek ? (
        <Row style={{ justifyContent: 'space-between' }}>
          {arrow(-1, tr('Previous week'))}
          <T v="12S" c="steel">{fmtSpan(days[0]!, days[6]!)}</T>
          {arrow(1, tr('Next week'))}
        </Row>
      ) : null}
    </View>
  );
}
