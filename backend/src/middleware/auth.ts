import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../prisma";
import { JwtUser } from "../types";

const JWT_SECRET = process.env.JWT_SECRET || "devsecret";

export function requireAuth(req: Request & { user?: JwtUser }, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return res.status(401).json({ error: "Missing bearer token" });
  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, JWT_SECRET) as JwtUser;
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
}

export async function issueToken(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("User not found");
  const payload: JwtUser = { id: user.id, role: user.role } as JwtUser;
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}