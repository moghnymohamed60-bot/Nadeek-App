import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radii, typography } from '../tokens';
import { Button } from './Button';

export interface SuccessScreenProps {
  title: string;
  subtitle?: string;
  cardTitle?: string;
  cardDetails?: string;
  primaryLabel?: string;
  onPrimaryPress: () => void;
  secondary?: 'button' | 'link' | 'none';
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
  showDone?: boolean;
  onDonePress?: () => void;
}

export function SuccessScreen({
  title,
  subtitle,
  cardTitle,
  cardDetails,
  primaryLabel = 'Done',
  onPrimaryPress,
  secondary = 'none',
  secondaryLabel = 'Back to services',
  onSecondaryPress,
  showDone = true,
  onDonePress,
}: SuccessScreenProps) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.topBar}>
          {showDone ? (
            <Pressable
              onPress={onDonePress ?? onPrimaryPress}
              accessibilityRole="button"
              accessibilityLabel="Done"
              hitSlop={10}
              style={styles.doneButton}
            >
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.messageWrap}>
          <View style={styles.iconCircle}>
            <Text style={styles.checkmark}>✓</Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        {cardTitle ? (
          <View style={styles.summaryCard}>
            <Text style={styles.cardTitle}>{cardTitle}</Text>
            {cardDetails ? (
              <Text style={styles.cardDetails}>{cardDetails}</Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.spacer} />

        <View style={styles.actions}>
          <Button label={primaryLabel} onPress={onPrimaryPress} variant="primary" />
          {secondary === 'button' && onSecondaryPress ? (
            <Button
              label={secondaryLabel}
              onPress={onSecondaryPress}
              variant="secondary"
            />
          ) : null}
          {secondary === 'link' && onSecondaryPress ? (
            <Button
              label={secondaryLabel}
              onPress={onSecondaryPress}
              variant="ghost"
            />
          ) : null}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  container: {
    flex: 1,
    paddingHorizontal: 30,
    paddingBottom: 32,
  },
  topBar: {
    height: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  doneButton: {
    minWidth: 64,
    minHeight: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  doneText: {
    fontFamily: typography.semiBold,
    fontSize: 17,
    fontWeight: '600',
    color: colors.blue,
  },
  messageWrap: {
    alignItems: 'center',
    paddingTop: 40,
    paddingBottom: 28,
    gap: 12,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    color: colors.white,
    fontSize: 38,
    fontWeight: '700',
  },
  title: {
    fontFamily: typography.bold,
    fontSize: 24,
    fontWeight: '700',
    color: colors.navy,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: typography.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.steel,
    textAlign: 'center',
  },
  summaryCard: {
    backgroundColor: colors.white,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 6,
  },
  cardTitle: {
    fontFamily: typography.bold,
    fontSize: 17,
    fontWeight: '700',
    color: colors.navy,
  },
  cardDetails: {
    fontFamily: typography.medium,
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
  },
  spacer: {
    flex: 1,
  },
  actions: {
    gap: 12,
  },
});
