'use client';

import { fmtDate } from '@sportex/shared';
import { ReviewPage } from '@/components/review';
import { Facts } from '@/components/ui';

interface Item { id: string; relation: string; ownerName: string; ownerNo: string; ownerBirthDate: string; memberName: string; memberNo: string; memberBirthDate: string }
const RELATION: Record<string, string> = { CHILD: 'child', SPOUSE: 'husband or wife', PARENT: 'parent', SIBLING: 'brother or sister' };

export default function Families() {
  return (
    <ReviewPage<Item> title="Family links" intro="Check the club records first. A confirmed parent can see the training and medical plan of a child under 18." path="/admin/families" tabs={false} name={(f) => `${f.ownerName} and ${f.memberName}`} approveLabel="Confirm link">
      {(f) => (
        <>
          <h2>{`${f.memberName} is the ${RELATION[f.relation] ?? 'relative'} of ${f.ownerName}`}</h2>
          <Facts items={[[f.ownerName, `${f.ownerNo}, born ${fmtDate(f.ownerBirthDate)}`], [f.memberName, `${f.memberNo}, born ${fmtDate(f.memberBirthDate)}`]]} />
        </>
      )}
    </ReviewPage>
  );
}
