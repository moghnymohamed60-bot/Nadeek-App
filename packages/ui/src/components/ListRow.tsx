import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors, typography } from '../tokens';

export interface ListRowProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconBg?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  destructive?: boolean;
  showDivider?: boolean;
  style?: ViewStyle;
}

export function ListRow({
  title,
  subtitle,
  icon,
  iconBg = colors.tint,
  right,
  onPress,
  destructive = false,
  showDivider = false,
  style,
}: ListRowProps) {
  const content = (
    <View style={[styles.row, style]}>
      {icon ? (
        <View
          style={[
            styles.iconBox,
            { backgroundColor: destructive ? colors.redTint : iconBg },
          ]}
        >
          {icon}
        </View>
      ) : null}
      <View style={styles.textWrap}>
        <Text
          style={[styles.title, destructive && styles.destructiveTitle]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right !== undefined ? (
        right
      ) : onPress ? (
        <Text style={styles.chevron}>›</Text>
      ) : null}
    </View>
  );

  return (
    <View>
      {onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={title}
          style={({ pressed }) => [pressed && styles.pressed]}
        >
          {content}
        </Pressable>
      ) : (
        content
      )}
      {showDivider ? <View style={styles.divider} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    minHeight: 56,
  },
  pressed: {
    opacity: 0.7,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontFamily: typography.semiBold,
    fontSize: 15,
    fontWeight: '600',
    color: colors.navy,
  },
  destructiveTitle: {
    color: colors.redBright,
  },
  subtitle: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.steel,
    marginTop: 2,
  },
  chevron: {
    fontSize: 22,
    color: colors.steel,
    paddingStart: 4,
  },
  divider: {
    height: 1,
    backgroundColor: colors.cardBorder,
  },
});
