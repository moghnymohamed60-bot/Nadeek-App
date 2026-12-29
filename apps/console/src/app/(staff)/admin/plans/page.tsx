'use client';

import { fmtEgp, PlanSchema } from '@sportex/shared';
import { ManagePage } from '@/components/manage';

interface Item { id: string; name: string; durationMonths: number; priceEgp: number; memberType: string; isActive: boolean }

export default function Plans() {
  return (
    <ManagePage<Item>
      title="Membership plans" intro="Members renew with the active plan of their member type" listPath="/admin/plans" savePath="/admin/plans" add="Add a plan" schema={PlanSchema}
      blank={{ durationMonths: 12, memberType: 'AFFILIATE', isActive: true }}
      fields={[
        { name: 'name', label: 'Name' }, { name: 'memberType', label: 'Member type', type: 'select', options: [['MAIN', 'Main member'], ['AFFILIATE', 'Affiliate member']] },
        { name: 'priceEgp', label: 'Price (EGP)', type: 'number' }, { name: 'durationMonths', label: 'Months', type: 'number' }, { name: 'description', label: 'Description (optional)', type: 'area' }, { name: 'isActive', label: 'Active', type: 'check' },
      ]}
    >
      {(p) => <><div className="row"><h3>{p.name}</h3><span className={`chip ${p.isActive ? 'ok' : 'off'}`}>{p.isActive ? 'Active' : 'Off'}</span></div><small>{`${p.memberType === 'MAIN' ? 'Main member' : 'Affiliate member'} • ${fmtEgp(p.priceEgp)} for ${p.durationMonths} months`}</small></>}
    </ManagePage>
  );
}
