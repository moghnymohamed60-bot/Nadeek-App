'use client';

import { CourtSchema, fmtEgp, fmtHour } from '@sportex/shared';
import { ManagePage } from '@/components/manage';

interface Item { id: string; name: string; sportType: string; surface: string; pricePerHourEgp: number; depositPercent: number; openHour: number; closeHour: number; isActive: boolean }

export default function Courts() {
  return (
    <ManagePage<Item>
      title="Courts" intro="Prices and opening hours apply to new bookings only" listPath="/admin/courts" savePath="/admin/courts" add="Add a court" schema={CourtSchema}
      blank={{ sportType: 'PADEL', players: 4, depositPercent: 25, openHour: 8, closeHour: 23, isActive: true }}
      fields={[
        { name: 'name', label: 'Name' }, { name: 'sportType', label: 'Sport', type: 'select', options: [['PADEL', 'Padel'], ['FOOTBALL', 'Football']] }, { name: 'surface', label: 'Surface' },
        { name: 'players', label: 'Players', type: 'number' }, { name: 'pricePerHourEgp', label: 'Price per hour (EGP)', type: 'number' }, { name: 'depositPercent', label: 'Deposit (%)', type: 'number' },
        { name: 'openHour', label: 'Opens at (0–23)', type: 'number' }, { name: 'closeHour', label: 'Closes at (1–24)', type: 'number' }, { name: 'isActive', label: 'Members can book it', type: 'check' },
      ]}
    >
      {(c) => <><div className="row"><h3>{c.name}</h3><span className={`chip ${c.isActive ? 'ok' : 'off'}`}>{c.isActive ? 'Open' : 'Closed'}</span></div><small>{`${c.surface} • ${fmtEgp(c.pricePerHourEgp)} per hour • ${fmtHour(c.openHour)} – ${fmtHour(c.closeHour % 24)}`}</small></>}
    </ManagePage>
  );
}
