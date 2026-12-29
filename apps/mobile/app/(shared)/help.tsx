import { Button, Icon, ListCard, Row, Screen, T, Tap, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { View } from 'react-native';
import { back, go } from '@/lib/nav';

export default function Help() {
  const [open, setOpen] = useState(0);
  const items: [string, string][] = [
    [tr('How do I cancel a court booking?'), tr('Open Payments, tap the booking and choose Cancel booking. The deposit comes back in full when you cancel at least 24 hours before, or within 10 minutes of paying.')],
    [tr('How does the visitor pass work?'), tr('Send an invitation with your guest’s details. When the club approves it you get a QR code. It works once, on the day of the visit.')],
    [tr('Who can see my recovery plan?'), tr('You, the club doctor, and a parent if you are under 18. Your coach only sees whether you are cleared to train.')],
    [tr('When does my renewed membership start?'), tr('The new year starts the day after your current membership ends, so renewing early loses nothing.')],
    [tr('How do I become a main member?'), tr('Affiliate members over 21 can apply from the membership card with 8 documents. The administration reviews the request.')],
    [tr('Why can’t I see a family member’s schedule?'), tr('The club confirms every family link first. You get a notification when it is done.')],
  ];
  return (
    <Screen title={tr('Help center')} subtitle={tr('Common questions')} onBack={back}>
      <ListCard>
        {items.map(([q, a], i) => (
          <Tap key={q} onPress={() => setOpen(open === i ? -1 : i)} accessibilityState={{ expanded: open === i }} label={q}>
            <View style={{ paddingVertical: 16, gap: 8 }}>
              <Row><T v="15S" flex>{q}</T><View style={{ transform: [{ rotate: open === i ? '-90deg' : '90deg' }] }}><Icon name="chevronSmall" size={18} c="steel" /></View></Row>
              {open === i ? <T v="14M" c="steel">{a}</T> : null}
            </View>
          </Tap>
        ))}
      </ListCard>
      <Button kind="secondary" label={tr('Contact the club')} onPress={() => go('/contact')} />
    </Screen>
  );
}
