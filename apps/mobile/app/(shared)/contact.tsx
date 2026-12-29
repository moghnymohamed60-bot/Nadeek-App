import { Button, Input, ListCard, ListRow, SuccessScreen, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { Linking } from 'react-native';
import { ErrorLine, Page } from '@/components/page';
import { api, useApi, useSend } from '@/lib/api';
import { back } from '@/lib/nav';
import type { ClubView } from '@/types';

export default function Contact() {
  const q = useApi<ClubView>('/account/club');
  const [body, setBody] = useState('');
  const send = useSend(() => api.post('/account/support', { body }));
  if (send.isSuccess) {
    return <SuccessScreen title={tr('Message sent')} subtitle={tr('The club administration answers by email or phone.')} primary={tr('Done')} onPrimary={back} />;
  }
  return (
    <Page q={q} title={tr('Contact the club')} subtitle={q.data?.name} footer={<Button label={tr('Send message')} onPress={() => send.mutate(undefined)} loading={send.isPending} disabled={body.trim().length < 5} testID="send-message" />}>
      {({ contacts }) => (
        <>
          <Input label={tr('Your message')} placeholder={tr('Write your message to the administration')} multiline maxLength={2000} value={body} onChangeText={setBody} style={{ minHeight: 140 }} testID="message" />
          <ErrorLine error={send.error} />
          {contacts.phone || contacts.email ? (
            <ListCard>
              {contacts.phone ? <ListRow icon="help" title={tr('Call the club')} subtitle={contacts.phone} onPress={() => void Linking.openURL(`tel:${contacts.phone}`).catch(() => {})} /> : null}
              {contacts.email ? <ListRow icon="news" title={tr('Email the club')} subtitle={contacts.email} onPress={() => void Linking.openURL(`mailto:${contacts.email}`).catch(() => {})} /> : null}
            </ListCard>
          ) : null}
        </>
      )}
    </Page>
  );
}
