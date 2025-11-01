import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma as pdb } from "../prisma";
import { issueToken } from "../middleware/auth";

export const authRouter = Router();

const SignUp = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(6),
  role: z.enum(["DRIVER", "BACKER", "BOTH"])
});

authRouter.post("/signup", async (req, res) => {
  const parse = SignUp.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });
  const { email, name, password, role } = parse.data;
  const hash = await bcrypt.hash(password, 10);
  try {
    const user = await pdb.user.create({ data: { email, name, password: hash, role, walletCents: 100_000 } });
    if (role === "DRIVER" || role === "BOTH") {
      await pdb.driver.create({ data: { userId: user.id, city: "", car: "", age: 25, yearsLicensed: 5, violations: 0, priorClaims: 0, annualMileage: 8000, monthlyAskCents: 15_000 } });
    }
    if (role === "BACKER" || role === "BOTH") {
      await pdb.backer.create({ data: { userId: user.id, riskPrefs: 60, bio: "" } });
    }
    const token = await issueToken(user.id);
    return res.json({ token });
  } catch (e: any) {
    return res.status(400).json({ error: e?.message || "Signup failed" });
  }
});

const Login = z.object({ email: z.string().email(), password: z.string().min(1) });

authRouter.post("/login", async (req, res) => {
  const parse = Login.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.flatten() });
  const { email, password } = parse.data;
  const user = await pdb.user.findUnique({ where: { email } });
  if (!user) return res.status(401).json({ error: "Invalid credentials" });
  const ok = await bcrypt.compare(password, user.password);
  if (!ok) return res.status(401).json({ error: "Invalid credentials" });
  const token = await issueToken(user.id);
  return res.json({ token });
});