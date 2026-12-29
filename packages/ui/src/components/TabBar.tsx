import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, typography } from '../tokens';

export interface TabItem {
  key: string;
  label: string;
  icon: (active: boolean) => React.ReactNode;
}

export interface TabBarProps {
  items: TabItem[];
  activeKey: string;
  onSelect: (key: string) => void;
}

export function TabBar({ items, activeKey, onSelect }: TabBarProps) {
  return (
    <View style={styles.bar}>
      {items.map((item) => {
        const active = item.key === activeKey;
        return (
          <Pressable
            key={item.key}
            onPress={() => onSelect(item.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={item.label}
            style={styles.tab}
          >
            <View style={[styles.iconPill, active && styles.activePill]}>
              {item.icon(active)}
            </View>
            <Text style={[styles.label, active && styles.activeLabel]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    paddingTop: 12,
    paddingBottom: 24,
    paddingHorizontal: 6,
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    ...shadows.card,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    gap: 4,
  },
  iconPill: {
    width: 36,
    height: 28,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePill: {
    backgroundColor: colors.tint,
  },
  label: {
    fontFamily: typography.medium,
    fontSize: 12,
    color: colors.steel,
    textAlign: 'center',
  },
  activeLabel: {
    fontFamily: typography.semiBold,
    fontWeight: '600',
    color: colors.ink,
  },
});
