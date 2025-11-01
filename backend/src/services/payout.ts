import { prisma as db } from "../prisma";

export async function getDriverPool(driverId: string) {
  const pledges = await db.pledge.findMany({ where: { driverId } });
  const total = pledges.reduce((sum, p) => sum + p.pledgeCents, 0);
  return { pledges, total };
}

export async function resolveClaim(claimId: string, options?: { deductibleCents?: number }) {
  const deductibleCents = options?.deductibleCents ?? 50000; // $500
  const claim = await db.claim.findUnique({ where: { id: claimId } });
  if (!claim) throw new Error("Claim not found");
  if (claim.resolved) throw new Error("Claim already resolved");

  const driver = await db.driver.findUnique({ where: { id: claim.driverId }, include: { user: true } });
  if (!driver) throw new Error("Driver not found");

  const { pledges, total } = await getDriverPool(driver.id);
  const driverWallet = driver.user.walletCents;
  const driverPays = Math.min(driverWallet, Math.min(deductibleCents, claim.amountCents));

  let remaining = claim.amountCents - driverPays;
  const debits: Record<string, number> = {};
  if (driverPays > 0) debits[driver.userId] = driverPays;

  for (const p of pledges) {
    if (remaining <= 0) break;
    const share = total > 0 ? p.pledgeCents / total : 0;
    const owed = Math.floor(remaining * share);
    const backer = await db.user.findUnique({ where: { id: p.backerId } });
    const take = Math.min(backer?.walletCents ?? 0, owed);
    if (take > 0) {
      debits[p.backerId] = (debits[p.backerId] || 0) + take;
      remaining -= take;
    }
  }

  await db.$transaction(async (tx) => {
    for (const [userId, amt] of Object.entries(debits)) {
      await tx.user.update({ where: { id: userId }, data: { walletCents: { decrement: amt } } });
    }
    await tx.claim.update({ where: { id: claim.id }, data: { resolved: true, resolvedAt: new Date() } });
  });

  return { debits, unpaidCents: Math.max(0, remaining) };
}

export async function settleMonthly() {
  const pledges = await db.pledge.findMany();
  const driverAggregates = new Map<string, number>();
  for (const p of pledges) {
    driverAggregates.set(p.driverId, (driverAggregates.get(p.driverId) || 0) + p.pledgeCents);
  }

  await db.$transaction(async (tx) => {
    for (const p of pledges) {
      await tx.user.update({ where: { id: p.backerId }, data: { walletCents: { decrement: p.pledgeCents } } });
    }
    for (const [driverId, total] of driverAggregates) {
      const driver = await tx.driver.findUnique({ where: { id: driverId } });
      if (!driver) continue;
      await tx.user.update({ where: { id: driver.userId }, data: { walletCents: { increment: total } } });
    }
  });

  return { ok: true };
}