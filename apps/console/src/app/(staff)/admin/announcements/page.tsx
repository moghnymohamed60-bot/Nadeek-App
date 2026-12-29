'use client';

import { AnnouncementSchema, fmtDate, ymdOf } from '@sportex/shared';
import { ManagePage } from '@/components/manage';

interface Item { id: string; title: string; summary: string; category: string; publishedAt: string }

export default function Announcements() {
  return (
    <ManagePage<Item>
      title="Announcements" intro="News on the members’ home page" listPath="/announcements?limit=50" savePath="/admin/announcements" add="Post an announcement" schema={AnnouncementSchema}
      blank={{ category: 'Club' }} note="Every member gets a notification when you save."
      fields={[
        { name: 'title', label: 'Title' }, { name: 'category', label: 'Category' }, { name: 'summary', label: 'Summary (one sentence)', type: 'area' }, { name: 'body', label: 'Full text', type: 'area' },
        { name: 'eventDate', label: 'Event date (optional)', type: 'date' }, { name: 'eventTime', label: 'Event time (optional)' }, { name: 'eventPlace', label: 'Event place (optional)' },
      ]}
    >
      {(a) => <><h3>{a.title}</h3><p>{a.summary}</p><small>{`${a.category} • ${fmtDate(ymdOf(a.publishedAt))}`}</small></>}
    </ManagePage>
  );
}
