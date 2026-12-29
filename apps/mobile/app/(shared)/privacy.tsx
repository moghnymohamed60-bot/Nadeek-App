import { colors, Icon, ListCard, Row, Screen, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { View } from 'react-native';
import { back, go } from '@/lib/nav';

export default function Privacy() {
  const rules = [
    tr('We collect member details needed to manage membership, bookings and training'),
    tr('Your data is used only to provide club services'),
    tr('Access is limited to authorised club staff'),
    tr('You can ask to view, correct or delete your data'),
    tr('Contact club administration with any privacy question'),
  ];
  return (
    <Screen title={tr('Privacy policy')} subtitle={tr('How Sportex handles your data')} onBack={back}>
      <ListCard>
        {rules.map((rule, i) => (
          <Row key={rule} gap={14} style={{ paddingVertical: 14 }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}><T v="13B" c="ink">{i + 1}</T></View>
            <T v="15M" flex>{rule}</T>
          </Row>
        ))}
      </ListCard>
      <Tap onPress={() => go('/contact')} label={tr('Contact the club administration')}>
        <Row style={{ backgroundColor: colors.tint, borderRadius: 20, padding: 16 }}>
          <Icon name="help" size={22} />
          <View style={{ flex: 1 }}>
            <T v="15B">{tr('Questions about your data?')}</T>
            <T v="13M" c="steel">{tr('Contact the club administration')}</T>
          </View>
        </Row>
      </Tap>
    </Screen>
  );
}
