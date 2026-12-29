import React, { useState } from 'react';
import {
  ActivityIndicator, Pressable, PressableProps, StyleSheet, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { tr } from './i18n';
import { Icon, IconName } from './icon';
import { T } from './text';
import { Color, colors, fonts, softShadow } from './tokens';

type Style = ViewStyle | (ViewStyle | false | undefined)[];

/** A pressable area with the shared pressed look. */
export function Tap({ style, label, ...rest }: Omit<PressableProps, 'style'> & { style?: Style; label?: string }) {
  const state = rest.accessibilityState;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      // The browser version reads only these names. Phones read both.
      aria-checked={state?.checked}
      aria-selected={state?.selected}
      aria-disabled={state?.disabled ?? undefined}
      {...rest}
      style={({ pressed }) => [style, pressed && { opacity: 0.7 }, rest.disabled && { opacity: 0.5 }]}
    />
  );
}

export function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Tap onPress={onPress} label={tr('Go back')} hitSlop={6} style={s.back} testID="back">
      <Icon name="chevronLeft" size={22} c="navy" />
    </Tap>
  );
}

export type ButtonKind = 'primary' | 'secondary' | 'link' | 'danger' | 'dangerLink' | 'dark';

export function Button({
  label, onPress, kind = 'primary', loading, disabled, small, icon, style, testID,
}: {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  icon?: IconName;
  style?: ViewStyle;
  testID?: string;
}) {
  const link = kind === 'link' || kind === 'dangerLink';
  const text: Color =
    kind === 'secondary' || kind === 'link' ? 'ink' : kind === 'dangerLink' ? 'red' : 'white';
  const fill: Color =
    kind === 'primary' ? 'blue' : kind === 'danger' ? 'red' : kind === 'dark' ? 'navy' : kind === 'secondary' ? 'white' : 'clear';
  return (
    <Tap
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      testID={testID}
      label={label}
      style={[
        s.button,
        { height: link ? 44 : small ? 48 : 54, borderRadius: small ? 14 : 16, backgroundColor: colors[fill] },
        kind === 'secondary' && { borderWidth: 1.5, borderColor: colors.blue },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[text]} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={18} c={text} /> : null}
          <T v={small ? '15S' : '16S'} c={text} center numberOfLines={1}>{label}</T>
        </>
      )}
    </Tap>
  );
}

export interface InputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string | null;
  password?: boolean;
  right?: React.ReactNode;
}

export function Input({ label, hint, error, password, right, style, multiline, ...rest }: InputProps) {
  const [hidden, setHidden] = useState(true);
  return (
    <View style={{ gap: 6 }}>
      {label ? <T v="13S">{label}</T> : null}
      <View style={[s.field, multiline && s.area, !!error && { borderColor: colors.red }]}>
        <TextInput
          accessibilityLabel={label ?? rest.placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={!!password && hidden}
          autoCapitalize={password || rest.keyboardType === 'email-address' ? 'none' : undefined}
          maxFontSizeMultiplier={1.4}
          multiline={multiline}
          {...rest}
          style={[s.input, multiline && { textAlignVertical: 'top', paddingTop: 12, lineHeight: 22 }, style]}
        />
        {password ? (
          <Tap onPress={() => setHidden(!hidden)} label={hidden ? tr('Show password') : tr('Hide password')} style={s.eye}>
            <Icon name="eye" size={18} c={hidden ? 'steel' : 'ink'} />
          </Tap>
        ) : (
          right
        )}
      </View>
      {error ? <T v="12M" c="red" accessibilityLiveRegion="polite">{error}</T> : hint ? <T v="12M" c="steel">{hint}</T> : null}
    </View>
  );
}

/** A field that opens a picker instead of the keyboard. */
export function PickField({
  label, value, placeholder, icon = 'calendar', error, onPress,
}: {
  label?: string;
  value?: string | null;
  placeholder: string;
  icon?: IconName;
  error?: string | null;
  onPress: () => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <T v="13S">{label}</T> : null}
      <Tap onPress={onPress} label={`${label ?? placeholder}: ${value || placeholder}`} style={[s.field, !!error && { borderColor: colors.red }, { paddingEnd: 14 }]}>
        <T v="14M" c={value ? 'navy' : 'muted'} flex>{value || placeholder}</T>
        <Icon name={icon} size={20} c="steel" />
      </Tap>
      {error ? <T v="12M" c="red">{error}</T> : null}
    </View>
  );
}

export function Toggle({ value, onChange, label, disabled }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Tap
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      label={label}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={{ width: 56, height: 44, justifyContent: 'center', alignItems: 'flex-end' }}
    >
      <View style={[s.track, { backgroundColor: value ? colors.blue : colors.bar, alignItems: value ? 'flex-end' : 'flex-start' }]}>
        <View style={s.knob} />
      </View>
    </Tap>
  );
}

/** A rounded choice. Selected ones are blue. */
export function Pill({ label, selected, onPress, disabled }: { label: string; selected?: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      label={label}
      style={[s.pill, selected ? { backgroundColor: colors.blue, borderColor: colors.blue } : { backgroundColor: colors.white }]}
    >
      <T v="13S" c={selected ? 'white' : 'steel'}>{label}</T>
    </Tap>
  );
}

export function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string }) {
  const btn = (text: string, next: number, name: string) => (
    <Tap onPress={() => onChange(next)} disabled={next < min || next > max} label={name} style={s.step}>
      <T v="20S" c="ink">{text}</T>
    </Tap>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {btn('–', value - 1, tr('Less: {label}', { label }))}
      <T v="18B" center style={{ minWidth: 34 }}>{value}</T>
      {btn('+', value + 1, tr('More: {label}', { label }))}
    </View>
  );
}

const s = StyleSheet.create({
  back: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.white, borderWidth: 1, borderColor: 'rgba(16, 24, 45, 0.08)', ...softShadow,
  },
  button: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  field: {
    minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.field,
    flexDirection: 'row', alignItems: 'center', paddingStart: 14,
  },
  area: { minHeight: 96, alignItems: 'stretch', backgroundColor: colors.white },
  input: {
    flex: 1, minWidth: 0, minHeight: 48, fontFamily: fonts.M, fontSize: 14, color: colors.navy, paddingEnd: 14, paddingVertical: 0, outlineWidth: 0,
  },
  eye: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, justifyContent: 'center' },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.white },
  pill: { minHeight: 44, paddingHorizontal: 16, borderRadius: 14, justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  step: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
});
