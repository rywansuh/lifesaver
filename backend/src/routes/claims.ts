import { Router } from "express";
import { z } from "zod";
import { prisma as dbc } from "../prisma";
import { requireAuth as auth2 } from "../middleware/auth";
import { cents as toCents } from "../types";
import { resolveClaim as settleClaim } from "../services/payout";

export const claimRouter = Router();

const FileClaim = z.object({ amount: z.number().min(1), description: z.string().min(3) });

claimRouter.post("/file", auth2, async (req: any, res) => {
  const parse = FileClaim.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });
  const drv = await dbc.driver.findUnique({ where: { userId: req.user!.id } });
  if (!drv) return res.status(403).json({ error: "Only drivers can file claims" });
  const claim = await dbc.claim.create({ data: { driverId: drv.id, description: parse.data.description, amountCents: toCents(parse.data.amount) } });
  return res.json({ id: claim.id });
});

claimRouter.post("/resolve/:id", auth2, async (req, res) => {
  try {
    const { id } = req.params as { id: string };
    const result = await settleClaim(id);
    return res.json({ ok: true, ...result });
  } catch (e: any) {
    return res.status(400).json({ error: e?.message || "Failed" });
  }
});

claimRouter.get("/", auth2, async (req: any, res) => {
  const showAll = req.query.all === "true";
  if (showAll) {
    const claims = await dbc.claim.findMany({ include: { driver: { include: { user: true } } }, orderBy: { createdAt: "desc" } });
    return res.json(claims.map(c => ({ id: c.id, driverId: c.driverId, driverName: c.driver.user.name, amountCents: c.amountCents, resolved: c.resolved, createdAt: c.createdAt })));
  }
  const drv = await dbc.driver.findUnique({ where: { userId: req.user!.id } });
  if (!drv) return res.json([]);
  const claims = await dbc.claim.findMany({ where: { driverId: drv.id }, orderBy: { createdAt: "desc" } });
  return res.json(claims.map(c => ({ id: c.id, amountCents: c.amountCents, resolved: c.resolved, createdAt: c.createdAt })));
});