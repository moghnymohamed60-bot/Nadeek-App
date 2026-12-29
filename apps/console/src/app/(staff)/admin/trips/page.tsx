'use client';

import { fmtDay, fmtEgp, TripSchema } from '@sportex/shared';
import { ManagePage } from '@/components/manage';

interface Item { id: string; title: string; city: string; startDate: string; endDate: string; pricePerPersonEgp: number; capacity: number; booked: number; isActive: boolean }

export default function Trips() {
  return (
    <ManagePage<Item>
      title="Trips" intro="Members see active trips that have not left yet" listPath="/admin/trips" savePath="/admin/trips" add="Add a trip" schema={TripSchema}
      blank={{ meetingPoint: 'Club main gate', isActive: true }}
      fields={[
        { name: 'title', label: 'Title' }, { name: 'city', label: 'City' }, { name: 'startDate', label: 'Leaves on', type: 'date' }, { name: 'endDate', label: 'Returns on', type: 'date' },
        { name: 'departureTime', label: 'Departure, e.g. 7:00 AM' }, { name: 'returnTime', label: 'Return, e.g. 9:30 PM' }, { name: 'meetingPoint', label: 'Meeting point' },
        { name: 'pricePerPersonEgp', label: 'Price per person (EGP)', type: 'number' }, { name: 'capacity', label: 'Seats', type: 'number' },
        { name: 'description', label: 'Description', type: 'area' }, { name: 'highlights', label: 'What’s included (one per line)', type: 'lines' }, { name: 'isActive', label: 'Members can book it', type: 'check' },
      ]}
    >
      {(t) => <><div className="row"><h3>{t.title}</h3><span className={`chip ${t.isActive ? 'ok' : 'off'}`}>{t.isActive ? 'Open' : 'Hidden'}</span></div><small>{`${fmtDay(t.startDate)} – ${fmtDay(t.endDate)} • ${fmtEgp(t.pricePerPersonEgp)} • ${t.booked} of ${t.capacity} seats booked`}</small></>}
    </ManagePage>
  );
}
