import { colors, Icon, Row, T, Tap } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';

export function CheckBox({ on, muted }: { on: boolean; muted?: boolean }) {
  return (
    <View style={{ width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.blue : muted ? colors.bg : colors.white, borderWidth: on ? 0 : 1, borderColor: 'rgba(16,24,45,0.45)' }}>
      {on ? <Icon name="check" size={16} c="white" /> : null}
    </View>
  );
}

/** A tick box with its sentence. The whole row can be tapped. */
export function Check({ value, onChange, label, testID }: { value: boolean; onChange: (v: boolean) => void; label: string; testID?: string }) {
  return (
    <Tap onPress={() => onChange(!value)} accessibilityRole="checkbox" accessibilityState={{ checked: value }} label={label} testID={testID} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Row align="flex-start">
        <CheckBox on={value} />
        <T v="13M" flex>{label}</T>
      </Row>
    </Tap>
  );
}
