import { MAX_DOCUMENT_BYTES, SWITCH_DOCUMENTS, SwitchDocumentType } from '@sportex/shared';
import { Badge, Button, Card, colors, Icon, Note, Row, StateView, T, Tap, tr } from '@sportex/ui';
import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Check } from '@/components/check';
import { ErrorLine, Page } from '@/components/page';
import { api, errorText, useApi, useSend } from '@/lib/api';
import { megabytes, pickAndUpload, UploadedFile } from '@/lib/files';
import { memberType } from '@/lib/format';
import { back, replace } from '@/lib/nav';
import type { MembershipView, SwitchView } from '@/types';

export default function SwitchForm() {
  const q = useApi<MembershipView>('/members/me/membership');
  const [files, setFiles] = useState<Partial<Record<SwitchDocumentType, UploadedFile>>>({});
  const [busy, setBusy] = useState<SwitchDocumentType | null>(null);
  const [problem, setProblem] = useState<{ type: SwitchDocumentType; text: string } | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const count = Object.keys(files).length;
  const send = useSend(
    () => api.post<SwitchView>('/memberships/switch', { documents: SWITCH_DOCUMENTS.map((type) => ({ type, ...files[type]! })), confirmed: true }),
    (out) => replace(`/membership/switch/${out.id}?sent=1`),
  );

  const attach = async (type: SwitchDocumentType) => {
    setBusy(type);
    setProblem(null);
    try {
      const file = await pickAndUpload();
      if (file) setFiles((f) => ({ ...f, [type]: file }));
    } catch (err) {
      setProblem({ type, text: errorText(err) });
    }
    setBusy(null);
  };
  const box = (type: SwitchDocumentType, name: string, label = name) => {
    const f = files[type];
    return (
      <Tap key={type} onPress={() => void attach(type)} disabled={!!busy} label={`${label}, ${f ? tr('Attached') : tr('Not attached')}`} testID={`upload-${type}`} style={{ flex: 1 }}>
        <View style={{ minHeight: 168, borderRadius: 14, borderWidth: 1, borderStyle: f ? 'solid' : 'dashed', borderColor: problem?.type === type ? colors.red : f ? colors.blue : colors.border, backgroundColor: f ? '#F4F9FF' : colors.field, padding: 14, gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Icon name="file" size={24} c="ink" />
            {f ? <Badge label={tr('Attached')} bg="limeTint" c="limeDark" /> : null}
          </Row>
          <T v="12S">{name}</T>
          <T v="12M" c={problem?.type === type ? 'red' : 'steel'} numberOfLines={3} style={{ flex: 1 }}>{problem?.type === type ? problem.text : f ? `${f.fileName}  -  ${megabytes(f.sizeBytes)}` : tr('JPEG, PNG or PDF')}</T>
          {busy === type ? <ActivityIndicator color={colors.blue} style={{ alignSelf: 'flex-start' }} /> : <T v="12S" c="ink">{f ? tr('Replace') : tr('Choose file')}</T>}
        </View>
      </Tap>
    );
  };

  return (
    <Page q={q} title={tr('Change to main membership')} gap={12}>
      {(d) => {
        if (!d.canSwitch) {
          const why = d.profile.type === 'MAIN' ? tr('You already have a main membership.') : d.switchRequest?.status === 'PENDING' ? tr('Your request is already under review.') : tr('This is available from age 21.');
          return <StateView mode="empty" icon="membership" title={tr('Not available now')} message={why} action={tr('Back to my membership')} onAction={back} />;
        }
        return (
          <>
            <Card pad={16} r={16} gap={12}>
              <View>
                <T v="17S" accessibilityRole="header">{tr('Required documents')}</T>
                <T v="12M" c="steel">{tr('Upload a clear photo or PDF of each document. Maximum {n} MB per file.', { n: Math.round(MAX_DOCUMENT_BYTES / 1024 / 1024) })}</T>
              </View>
              <T v="14S">{tr('Your documents')}</T>
              <Row gap={10} align="stretch">{box('NATIONAL_ID_FRONT', tr('Egyptian ID - front'))}{box('NATIONAL_ID_BACK', tr('Egyptian ID - back'))}</Row>
              <Row gap={10} align="stretch">{box('BIRTH_CERTIFICATE', tr('Birth certificate'))}{box('BACHELORS_DEGREE', tr('Bachelor’s degree'))}</Row>
              <T v="14S">{tr('Father’s Egyptian ID')}</T>
              <Row gap={10} align="stretch">{box('FATHER_ID_FRONT', tr('Front'), tr('Father’s ID, front'))}{box('FATHER_ID_BACK', tr('Back'), tr('Father’s ID, back'))}</Row>
              <T v="14S">{tr('Mother’s Egyptian ID')}</T>
              <Row gap={10} align="stretch">{box('MOTHER_ID_FRONT', tr('Front'), tr('Mother’s ID, front'))}{box('MOTHER_ID_BACK', tr('Back'), tr('Mother’s ID, back'))}</Row>
            </Card>
            <Card pad={16} r={16} gap={10}>
              <T v="17S" accessibilityRole="header">{tr('Request summary')}</T>
              <View><T v="12M" c="steel">{tr('Current type')}</T><T v="14S">{memberType(d.profile.type)}</T></View>
              <View><T v="12M" c="steel">{tr('New type')}</T><T v="14S" c="ink">{memberType('MAIN')}</T></View>
              <View><T v="12S">{tr('Documents attached')}</T><T v="12S" c={count === 8 ? 'limeDark' : 'steel'} testID="attached">{tr('{n} of 8', { n: count })}</T></View>
              <Note tone="blue" icon="info">{tr('The Club Admin reviews your documents and accepts or rejects the switch. You will be notified in Notifications within 3 working days. Your member ID stays the same.')}</Note>
              <Check value={confirmed} onChange={setConfirmed} label={tr('I confirm these documents are correct and belong to me and my parents')} testID="confirm" />
              <ErrorLine error={send.error} />
              <Button small label={tr('Submit request')} disabled={count < 8 || !confirmed} loading={send.isPending} onPress={() => send.mutate(undefined)} testID="submit" />
            </Card>
          </>
        );
      }}
    </Page>
  );
}
