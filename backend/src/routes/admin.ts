import { Router } from "express";
import { prisma as dba } from "../prisma";
import { settleMonthly } from "../services/payout";

export const adminRouter = Router();

adminRouter.post("/seed", async (_req, res) => {
  await dba.claim.deleteMany({});
  await dba.pledge.deleteMany({});
  await dba.backer.deleteMany({});
  await dba.driver.deleteMany({});
  await dba.user.deleteMany({});

  const mkUser = async (email: string, name: string, role: "DRIVER" | "BACKER", wallet = 120_000) => {
    return dba.user.create({ data: { email, name, role, password: "noop", walletCents: wallet } });
  };

  const alice = await mkUser("alice@example.com", "Alice (Driver)", "DRIVER");
  const bob   = await mkUser("bob@example.com",   "Bob (Backer)",   "BACKER", 150_000);
  const cara  = await mkUser("cara@example.com",  "Cara (Backer)",  "BACKER", 90_000);

  const drv = await dba.driver.create({ data: {
    userId: alice.id, city: "San Diego", car: "2018 Honda Civic", age: 29, yearsLicensed: 10,
    violations: 0, priorClaims: 0, annualMileage: 9000, monthlyAskCents: 15000
  }});
  await dba.backer.create({ data: { userId: bob.id, riskPrefs: 65, bio: "Diversified micro-pools" } });
  await dba.backer.create({ data: { userId: cara.id, riskPrefs: 70, bio: "Prefers low mileage" } });

  await dba.pledge.create({ data: { driverId: drv.id, backerId: bob.id, pledgeCents: 6000 } });
  await dba.pledge.create({ data: { driverId: drv.id, backerId: cara.id, pledgeCents: 9000 } });

  return res.json({ ok: true });
});

adminRouter.post("/settle-monthly", async (_req, res) => {
  const result = await settleMonthly();
  return res.json(result);
});