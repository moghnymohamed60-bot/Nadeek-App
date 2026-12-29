import { AuthUser } from '@sportex/shared';
import type { PrismaService } from '../prisma/prisma.service';
import { forbidden } from './errors';

/** The caller's member id. Staff accounts have none, so member routes must stop here. */
export function requireMember(user: AuthUser): string {
  if (!user.memberId) throw forbidden('Only members can do this');
  return user.memberId;
}

export function requireStaff(user: AuthUser): string {
  if (!user.staffId) throw forbidden('Only club staff can do this');
  return user.staffId;
}

/** Members act for themselves and for the relatives on their family membership. */
export async function assertCanActFor(prisma: PrismaService, user: AuthUser, memberIds: string[]) {
  const own = requireMember(user);
  const others = [...new Set(memberIds)].filter((id) => id !== own);
  if (others.length === 0) return;
  const links = await prisma.familyLink.count({
    where: { clubId: user.clubId, ownerMemberId: own, memberId: { in: others } },
  });
  if (links !== others.length) {
    throw forbidden('You can only do this for yourself or your family members');
  }
}
