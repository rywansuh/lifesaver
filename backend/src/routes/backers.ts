import { Router } from "express";
import { z } from "zod";
import { prisma as dbb } from "../prisma";
import { requireAuth as auth } from "../middleware/auth";
import { cents as toCents, dollars as toDollars } from "../types";

export const backerRouter = Router();

const PledgeBody = z.object({ driverId: z.string().cuid(), pledge: z.number().min(1).max(10000) });

backerRouter.post("/pledge", auth, async (req: any, res) => {
  const parse = PledgeBody.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });
  const { driverId, pledge } = parse.data;
  const backerId = req.user!.id;

  const existing = await dbb.pledge.findFirst({ where: { driverId, backerId } });
  if (existing) {
    const updated = await dbb.pledge.update({ where: { id: existing.id }, data: { pledgeCents: toCents(pledge) } });
    return res.json({ ok: true, id: updated.id });
  }
  const created = await dbb.pledge.create({ data: { driverId, backerId, pledgeCents: toCents(pledge) } });
  return res.json({ ok: true, id: created.id });
});

backerRouter.get("/pledges", auth, async (req: any, res) => {
  const pledges = await dbb.pledge.findMany({ where: { backerId: req.user!.id }, include: { driver: { include: { user: true } } } });
  return res.json(pledges.map(p => ({ id: p.id, driverId: p.driverId, driverName: p.driver.user.name, pledge: toDollars(p.pledgeCents) })));
});