import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, ButtonKind, Input, Tap } from './controls';
import { tr } from './i18n';
import { Card, IconTile } from './layout';
import { IconName } from './icon';
import { T } from './text';
import { colors } from './tokens';

export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={tr('Close')} accessibilityRole="button" />
        <View
          accessibilityViewIsModal
          style={{ maxHeight: '88%', backgroundColor: colors.white, borderTopStartRadius: 24, borderTopEndRadius: 24, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 20) + 8 }}
        >
          <View style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: 'rgba(102,117,138,0.35)', alignSelf: 'center', marginBottom: 16 }} />
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 30, gap: 12 }}>
            {title ? <T v="20B" accessibilityRole="header">{title}</T> : null}
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Asks before an action. The safe choice is always the filled button when the action destroys something. */
export function ConfirmDialog({
  visible, title, message, safe, action, danger = true, password, loading, error, onClose, onConfirm,
}: {
  visible: boolean;
  title: string;
  message?: string;
  safe: string;
  action: string;
  danger?: boolean;
  password?: boolean;
  loading?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: (password: string) => void;
}) {
  const [typed, setTyped] = useState('');
  const go = (
    <Button key="go" testID="dialog-confirm" label={action} kind={danger ? 'dangerLink' : 'primary'} loading={loading} disabled={password && !typed} onPress={() => onConfirm(typed)} />
  );
  const keep = <Button key="keep" testID="dialog-cancel" label={safe} kind={danger ? 'primary' : 'link'} onPress={onClose} />;
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {message ? <T v="14M" c="steel">{message}</T> : null}
      {password ? (
        <Input label={tr('Enter your password to confirm')} placeholder={tr('Password')} password value={typed} onChangeText={setTyped} error={error} />
      ) : error ? (
        <T v="13M" c="red">{error}</T>
      ) : null}
      <View style={{ gap: 4, marginTop: 4 }}>{danger ? [keep, go] : [go, keep]}</View>
    </Sheet>
  );
}

export interface SuccessProps {
  title: string;
  subtitle?: string;
  cardTitle?: string;
  cardLines?: string[];
  card?: React.ReactNode;
  icon?: IconName;
  tone?: 'blue' | 'red';
  primary: string;
  onPrimary: () => void;
  secondary?: string;
  secondaryKind?: ButtonKind;
  onSecondary?: () => void;
  onDone?: () => void;
}

export function SuccessScreen({
  title, subtitle, cardTitle, cardLines, card, icon = 'check', tone = 'blue', primary, onPrimary, secondary, secondaryKind = 'link', onSecondary, onDone,
}: SuccessProps) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ flexGrow: 1, paddingTop: Math.max(insets.top, 16), paddingHorizontal: 30, paddingBottom: Math.max(insets.bottom, 20) + 8 }}
    >
      <View style={{ height: 44, alignItems: 'flex-end' }}>
        {onDone ? (
          <Tap onPress={onDone} label={tr('Done')} testID="done" style={{ height: 44, justifyContent: 'center', paddingStart: 16 }}>
            <T v="17S" c="ink">{tr('Done')}</T>
          </Tap>
        ) : null}
      </View>
      <View style={{ alignItems: 'center', gap: 12, paddingTop: 40, paddingBottom: 28 }}>
        <IconTile name={icon} size={80} r={40} icon={40} bg={tone} c="white" />
        <T v="24B" center accessibilityRole="header">{title}</T>
        {subtitle ? <T v="14M" c="steel" center>{subtitle}</T> : null}
      </View>
      {cardTitle ? (
        <Card r={16} gap={4}>
          <T v="17B">{cardTitle}</T>
          {(cardLines ?? []).map((line) => <T key={line} v="13M" c="steel">{line}</T>)}
        </Card>
      ) : null}
      {card}
      <View style={{ flex: 1, minHeight: 28 }} />
      <View style={{ gap: 12 }}>
        <Button label={primary} onPress={onPrimary} testID="success-primary" />
        {secondary && onSecondary ? <Button label={secondary} kind={secondaryKind} onPress={onSecondary} testID="success-secondary" /> : null}
      </View>
    </ScrollView>
  );
}
