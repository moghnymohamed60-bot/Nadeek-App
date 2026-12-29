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

/**
 * Whose training a member may look at: their own, or that of a child. The club confirms the family
 * link first, because a schedule tells where a child is.
 */
export async function trainingSubject(prisma: PrismaService, user: AuthUser, memberId?: string) {
  const own = requireMember(user);
  if (!memberId || memberId === own) return own;
  const link = await prisma.familyLink.findFirst({
    where: { clubId: user.clubId, ownerMemberId: own, memberId, relation: 'CHILD', guardianVerifiedAt: { not: null } },
  });
  if (!link) throw forbidden('You can only see your own training or your child’s');
  return memberId;
}

/** Players without a clearance on file are cleared. The newest entry decides. */
export async function holdsOf(prisma: PrismaService, clubId: string, playerIds: string[]) {
  const rows = await prisma.clearance.findMany({
    where: { clubId, playerId: { in: playerIds } },
    orderBy: { issuedAt: 'desc' },
    include: { doctor: { select: { fullName: true } } },
  });
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) if (!latest.has(row.playerId)) latest.set(row.playerId, row);
  return latest;
}
