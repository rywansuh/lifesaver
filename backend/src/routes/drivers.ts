import { Router } from "express";
import { z } from "zod";
import { prisma as dbd } from "../prisma";
import { requireAuth } from "../middleware/auth";
import { cents, dollars } from "../types";

export const driverRouter = Router();

driverRouter.get("/", async (_req, res) => {
  const drivers = await dbd.driver.findMany({ include: { user: true } });
  return res.json(drivers.map(d => ({
    id: d.id,
    userId: d.userId,
    name: d.user.name,
    city: d.city,
    car: d.car,
    age: d.age,
    yearsLicensed: d.yearsLicensed,
    violations: d.violations,
    priorClaims: d.priorClaims,
    annualMileage: d.annualMileage,
    monthlyAsk: dollars(d.monthlyAskCents),
    riskScore: pseudoRiskScore(d)
  })));
});

const UpdateDriver = z.object({
  city: z.string().optional(),
  car: z.string().optional(),
  age: z.number().int().min(16).max(100).optional(),
  yearsLicensed: z.number().int().min(0).max(80).optional(),
  violations: z.number().int().min(0).max(50).optional(),
  priorClaims: z.number().int().min(0).max(50).optional(),
  annualMileage: z.number().int().min(0).max(200_000).optional(),
  monthlyAsk: z.number().min(0).max(10_000).optional()
});

driverRouter.put("/me", requireAuth, async (req: any, res) => {
  const userId = req.user!.id;
  const parse = UpdateDriver.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });
  const d = await dbd.driver.findUnique({ where: { userId } });
  if (!d) return res.status(404).json({ error: "Driver profile not found" });
  const data: any = { ...parse.data };
  if (data.monthlyAsk !== undefined) { data.monthlyAskCents = cents(data.monthlyAsk); delete data.monthlyAsk; }
  const updated = await dbd.driver.update({ where: { id: d.id }, data });
  return res.json(updated);
});

function pseudoRiskScore(d: { age: number; yearsLicensed: number; violations: number; priorClaims: number; annualMileage: number; }) {
  const base = 50;
  const ageBoost = Math.max(0, Math.min(20, (d.age ?? 0) - 18));
  const yearsBoost = Math.min(15, (d.yearsLicensed ?? 0));
  const violationPenalty = (d.violations ?? 0) * 8;
  const mileagePenalty = Math.min(20, (d.annualMileage ?? 0) / 5000);
  const claimPenalty = (d.priorClaims ?? 0) * 10;
  const score = base + ageBoost + yearsBoost - violationPenalty - mileagePenalty - claimPenalty;
  return Math.max(0, Math.min(100, Math.round(score)));
}