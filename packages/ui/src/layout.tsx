import React from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View, ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, Button, Tap } from './controls';
import { tr } from './i18n';
import { Icon, IconName } from './icon';
import { T } from './text';
import { Color, colors, softShadow } from './tokens';

type Style = ViewStyle | (ViewStyle | false | undefined)[];

export const Row = ({ gap = 12, align = 'center', style, children, ...rest }: { gap?: number; align?: ViewStyle['alignItems']; style?: Style; children?: React.ReactNode; testID?: string }) => (
  <View {...rest} style={[{ flexDirection: 'row', alignItems: align, gap }, style as ViewStyle]}>{children}</View>
);

export const Col = ({ gap = 0, style, children }: { gap?: number; style?: Style; children?: React.ReactNode }) => (
  <View style={[{ gap }, style as ViewStyle]}>{children}</View>
);

export function Header({ title, subtitle, onBack, right, big }: { title: string; subtitle?: string; onBack?: () => void; right?: React.ReactNode; big?: boolean }) {
  return (
    <Row align="flex-start">
      {onBack ? <BackButton onPress={onBack} /> : null}
      <View style={{ flex: 1 }}>
        <T v={big ? '28B' : '22B'} accessibilityRole="header">{title}</T>
        {subtitle ? <T v="13M" c="steel">{subtitle}</T> : null}
      </View>
      {right}
    </Row>
  );
}

export function Screen({
  title, subtitle, onBack, right, big, header, children, footer, onRefresh, refreshing = false, gap = 24, bg = 'bg', padded = true, scroll = true,
}: {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  big?: boolean;
  header?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  gap?: number;
  bg?: Color;
  padded?: boolean;
  scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top, 16) + 4;
  const body = (
    <>
      {header ?? (title ? <Header title={title} subtitle={subtitle} onBack={onBack} right={right} big={big} /> : null)}
      {children}
    </>
  );
  const pad: ViewStyle = { gap, paddingTop: padded ? top : 0, paddingHorizontal: padded ? 24 : 0, paddingBottom: footer ? 24 : 32 + insets.bottom };
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors[bg] }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[pad, { flexGrow: 1 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blue} /> : undefined}
        >
          {body}
        </ScrollView>
      ) : (
        <View style={[pad, { flex: 1 }]}>{body}</View>
      )}
      {footer ? (
        <View style={{ backgroundColor: colors.white, paddingHorizontal: 24, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 16) + 4, gap: 10, borderTopWidth: 1, borderColor: colors.line }}>
          {footer}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, bg = 'white', pad = 20, r = 20, gap = 14, style }: { children: React.ReactNode; bg?: Color; pad?: number; r?: number; gap?: number; style?: Style }) {
  const light = bg === 'white';
  return (
    <View style={[{ backgroundColor: colors[bg], padding: pad, borderRadius: r, gap }, light && { borderWidth: 1, borderColor: colors.line, ...softShadow }, style as ViewStyle]}>
      {children}
    </View>
  );
}

export const Divider = () => <View style={{ height: 1, backgroundColor: colors.line }} />;

/** Rows in one white card with a line between them. */
export function ListCard({ children, pad = 4 }: { children: React.ReactNode; pad?: number }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <Card pad={0} gap={0} style={{ paddingHorizontal: 16, paddingVertical: pad }}>
      {rows.map((row, i) => (
        <React.Fragment key={i}>
          {i ? <Divider /> : null}
          {row}
        </React.Fragment>
      ))}
    </Card>
  );
}

export function IconTile({ name, bg = 'tint', c = 'ink', size = 40, r = 12, icon = 20 }: { name: IconName; bg?: Color; c?: Color; size?: number; r?: number; icon?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: r, backgroundColor: colors[bg], alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={icon} c={c} />
    </View>
  );
}

export const initials = (name: string) =>
  name.replace(/^Dr\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

export function Avatar({ name, size = 40, bg = 'tint', c = 'ink', ring, children }: { name: string; size?: number; bg?: Color; c?: Color; ring?: boolean; children?: React.ReactNode }) {
  return (
    <View
      aria-hidden
      style={{
        width: size, height: size, borderRadius: size / 2, backgroundColor: colors[bg], alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
        borderWidth: ring ? 2 : 0, borderColor: colors.lime,
      }}
    >
      {children ?? <T v={`${Math.round(size * 0.34)}B`} c={c}>{initials(name)}</T>}
    </View>
  );
}

export function ListRow({
  icon, iconBg, iconColor, left, title, subtitle, right, onPress, badge, danger, chevron = !!onPress, testID,
}: {
  icon?: IconName;
  iconBg?: Color;
  iconColor?: Color;
  left?: React.ReactNode;
  title: string;
  subtitle?: string | null;
  right?: React.ReactNode;
  onPress?: () => void;
  badge?: number;
  danger?: boolean;
  chevron?: boolean;
  testID?: string;
}) {
  const body = (
    <Row gap={14} style={{ paddingVertical: 12, minHeight: 64 }}>
      {left ?? (icon ? <IconTile name={icon} bg={iconBg ?? (danger ? 'redTint' : 'tint')} c={iconColor ?? (danger ? 'red' : 'ink')} /> : null)}
      <View style={{ flex: 1 }}>
        <T v="15S" c={danger ? 'red' : 'navy'}>{title}</T>
        {subtitle ? <T v="12M" c="steel">{subtitle}</T> : null}
      </View>
      {badge ? <Badge label={String(badge)} bg="blue" c="white" /> : null}
      {right}
      {chevron ? <Icon name="chevronSmall" size={18} c="steel" /> : null}
    </Row>
  );
  return onPress ? <Tap onPress={onPress} testID={testID} label={[title, subtitle].filter(Boolean).join(', ')}>{body}</Tap> : body;
}

export function Badge({ label, bg = 'tint', c = 'ink', icon }: { label: string; bg?: Color; c?: Color; icon?: IconName }) {
  return (
    <Row gap={6} style={{ backgroundColor: colors[bg], borderRadius: 10, paddingHorizontal: 9, paddingVertical: 1, alignSelf: 'flex-start' }}>
      {icon ? <Icon name={icon} size={13} c={c} /> : null}
      <T v="12B" c={c}>{label}</T>
    </Row>
  );
}

export function Section({ title, big, right, onMore, more, gap, children }: { title: string; big?: boolean; right?: string; more?: string; onMore?: () => void; gap?: number; children?: React.ReactNode }) {
  return (
    <View style={{ gap: gap ?? (big ? 12 : 10) }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v={big ? '18B' : '13B'} c={big ? 'navy' : 'steel'} accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</T>
        {right ? <T v="13M" c="steel">{right}</T> : null}
        {more && onMore ? <MoreLink label={more} onPress={onMore} /> : null}
      </Row>
      {children}
    </View>
  );
}

export function MoreLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} label={label} hitSlop={12} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <T v="14S" c="ink">{label}</T>
      <Icon name="chevronSmall" size={16} c="ink" />
    </Tap>
  );
}

export function Note({ icon = 'alert', tone = 'amber', title, children }: { icon?: IconName; tone?: 'amber' | 'blue' | 'red' | 'green'; title?: string; children?: React.ReactNode }) {
  const [bg, fg] = ({ amber: ['amberTint', 'amber'], blue: ['tint', 'navy'], red: ['redTint', 'red'], green: ['greenTint', 'green'] } as const)[tone];
  return (
    <Row align="flex-start" gap={10} style={{ backgroundColor: colors[bg], borderRadius: 14, padding: 14 }}>
      <View style={{ paddingTop: 3 }}><Icon name={icon} size={18} c={tone === 'blue' ? 'ink' : fg} /></View>
      <View style={{ flex: 1 }}>
        {title ? <T v="14B" c={fg}>{title}</T> : null}
        {children ? <T v="13M" c={tone === 'blue' ? 'steel' : fg}>{children}</T> : null}
      </View>
    </Row>
  );
}

/** One label and value line, for summaries. */
export function Fact({ label, value, strong, dark }: { label: string; value: React.ReactNode; strong?: boolean; dark?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 10 }} align="flex-start">
      <T v="14M" c={dark ? 'onDarkMuted' : 'steel'}>{label}</T>
      {typeof value === 'string' || typeof value === 'number' ? (
        <T v={strong ? '16B' : '14S'} c={dark ? 'onDark' : 'navy'} style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
      ) : value}
    </Row>
  );
}

export function Bar({ value, c = 'blue', bg = 'bg', h = 8 }: { value: number; c?: Color; bg?: Color; h?: number }) {
  return (
    <View style={{ height: h, borderRadius: h / 2, backgroundColor: colors[bg], overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: h, borderRadius: h / 2, backgroundColor: colors[c] }} />
    </View>
  );
}

export function Ring({ value, size = 112, children }: { value: number; size?: number; children?: React.ReactNode }) {
  const r = size / 2 - 5;
  const length = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(244,247,251,0.16)" strokeWidth={10} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r} stroke={colors.lime} strokeWidth={10} strokeLinecap="round" fill="none"
          strokeDasharray={`${(length * Math.max(0, Math.min(100, value))) / 100} ${length}`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function StateView({ mode, title, message, icon, action, onAction }: { mode: 'loading' | 'empty' | 'error'; title?: string; message?: string; icon?: IconName; action?: string; onAction?: () => void }) {
  if (mode === 'loading') {
    return (
      <View style={{ paddingVertical: 64, alignItems: 'center' }} accessibilityLabel={tr('Loading')} accessibilityRole="progressbar">
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }
  return (
    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 12 }}>
      <IconTile name={icon ?? (mode === 'error' ? 'alert' : 'info')} size={56} r={28} icon={26} bg={mode === 'error' ? 'redTint' : 'tint'} c={mode === 'error' ? 'red' : 'ink'} />
      <T v="17B" center>{title ?? (mode === 'error' ? tr('Something went wrong') : tr('Nothing here yet'))}</T>
      {message ? <T v="14M" c="steel" center>{message}</T> : null}
      {action && onAction ? <Button label={action} kind="secondary" small onPress={onAction} style={{ marginTop: 8, minWidth: 160 }} /> : null}
    </View>
  );
}

export interface TabItem { key: string; label: string; icon: IconName }

export function TabBar({ items, active, onSelect }: { items: TabItem[]; active: string; onSelect: (key: string) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.white, paddingTop: 12, paddingHorizontal: 6, paddingBottom: Math.max(insets.bottom, 8), borderTopWidth: 1, borderColor: colors.line }}>
      {items.map((item) => {
        const on = item.key === active;
        return (
          <Tap key={item.key} onPress={() => onSelect(item.key)} accessibilityRole="tab" accessibilityState={{ selected: on }} label={item.label} testID={`tab-${item.key}`} style={{ flex: 1, alignItems: 'center', gap: 4, minHeight: 56 }}>
            <View style={{ width: 36, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.tint : colors.clear }}>
              <Icon name={item.icon} size={22} c={on ? 'ink' : 'steel'} />
            </View>
            <T v={on ? '12S' : '12M'} c={on ? 'ink' : 'steel'}>{item.label}</T>
          </Tap>
        );
      })}
    </View>
  );
}
