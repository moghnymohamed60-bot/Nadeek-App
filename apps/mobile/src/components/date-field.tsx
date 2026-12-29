import { addDays, addMonths, dayParts, fmtDate, weekdayOf, ymdOf } from '@sportex/shared';
import { colors, Icon, PickField, Pill, Row, Sheet, T, Tap, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { View } from 'react-native';

const WEEK = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

/** A date field with a small calendar. Birth dates start with the year, so nobody scrolls through decades. */
export function DateField({
  label, value, onChange, placeholder = tr('Select date'), min = '1920-01-01', max, birth, error,
}: {
  label: string;
  value: string;
  onChange: (day: string) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  birth?: boolean;
  error?: string | null;
}) {
  const today = ymdOf(new Date());
  const last = max ?? (birth ? today : '2100-12-31');
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<'year' | 'month' | 'day'>('day');
  const [month, setMonth] = useState((value || today).slice(0, 7));

  const show = () => {
    setMonth((value || (birth ? '2010-01-01' : min > today ? min : today)).slice(0, 7));
    setStep(birth && !value ? 'year' : 'day');
    setOpen(true);
  };
  const first = `${month}-01`;
  const lead = (weekdayOf(first) + 1) % 7;
  const count = Number(addDays(addMonths(first, 1), -1).slice(8));
  const parts = dayParts(first);
  const years = Array.from({ length: Number(last.slice(0, 4)) - Number(min.slice(0, 4)) + 1 }, (_, i) => String(Number(last.slice(0, 4)) - i));

  const arrow = (delta: number, name: string) => (
    <Tap onPress={() => setMonth(addMonths(first, delta).slice(0, 7))} label={name} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', transform: [{ scaleX: delta > 0 ? -1 : 1 }] }}>
      <Icon name="chevronLeft" size={20} c="navy" />
    </Tap>
  );

  return (
    <>
      <PickField label={label} value={value ? fmtDate(value) : null} placeholder={placeholder} error={error} onPress={show} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={label}>
        {step === 'year' ? (
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {years.map((y) => (
              <Pill key={y} label={y} selected={y === month.slice(0, 4)} onPress={() => { setMonth(`${y}-${month.slice(5)}`); setStep('month'); }} />
            ))}
          </Row>
        ) : step === 'month' ? (
          <Row gap={8} style={{ flexWrap: 'wrap' }}>
            {Array.from({ length: 12 }, (_, i) => `${month.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`)
              .filter((m) => `${m}-01` <= last)
              .map((m) => (
                <Pill key={m} label={dayParts(`${m}-01`).month} selected={m === month} onPress={() => { setMonth(m); setStep('day'); }} />
              ))}
          </Row>
        ) : (
          <View>
            <Row style={{ justifyContent: 'space-between' }}>
              {arrow(-1, tr('Previous month'))}
              <Tap onPress={() => setStep('year')} label={tr('Choose a year')} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T v="16B" c="ink">{`${parts.month} ${parts.year}`}</T>
              </Tap>
              {arrow(1, tr('Next month'))}
            </Row>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {WEEK.map((d) => <T key={d} v="12S" c="steel" center style={{ width: '14.28%' }}>{tr(d)}</T>)}
              {Array.from({ length: lead }, (_, i) => <View key={`x${i}`} style={{ width: '14.28%' }} />)}
              {Array.from({ length: count }, (_, i) => {
                const day = `${month}-${String(i + 1).padStart(2, '0')}`;
                const on = day === value;
                return (
                  <Tap
                    key={day}
                    label={fmtDate(day)}
                    disabled={day < min || day > last}
                    accessibilityState={{ selected: on }}
                    onPress={() => { onChange(day); setOpen(false); }}
                    style={{ width: '14.28%', height: 44, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.blue : colors.clear }}>
                      <T v="15S" c={on ? 'white' : 'navy'}>{i + 1}</T>
                    </View>
                  </Tap>
                );
              })}
            </View>
          </View>
        )}
      </Sheet>
    </>
  );
}
