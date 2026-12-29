import { Badge, Card, Icon, Row, StateView, T, Tap, tr } from '@sportex/ui';
import React from 'react';
import { Image, View } from 'react-native';
import { Page } from '@/components/page';
import { useApi } from '@/lib/api';
import { ago } from '@/lib/format';
import { picture } from '@/lib/images';
import { go } from '@/lib/nav';
import type { List, Story } from '@/types';

export default function Announcements() {
  const q = useApi<List<Story>>('/announcements?limit=50');
  return (
    <Page q={q} title={tr('News and announcements')} gap={14}>
      {({ items }) => items.length ? items.map((s) => (
        <Tap key={s.id} onPress={() => go(`/announcements/${s.id}`)} label={s.title}>
          <Card pad={0} gap={0} style={{ overflow: 'hidden' }}>
            {s.imageUrl ? <Image source={picture(s.imageUrl)} style={{ width: '100%', height: 140 }} accessible={false} /> : null}
            <View style={{ padding: 18, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}><Badge label={s.category} /><T v="12M" c="steel">{ago(s.publishedAt)}</T></Row>
              <T v="17B">{s.title}</T>
              <Row><T v="13M" c="steel" flex>{s.summary}</T><Icon name="chevronSmall" size={18} c="steel" /></Row>
            </View>
          </Card>
        </Tap>
      )) : <StateView mode="empty" icon="news" title={tr('No news yet')} />}
    </Page>
  );
}
