import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { authRouter } from "./routes/auth";
import { driverRouter } from "./routes/drivers";
import { backerRouter } from "./routes/backers";
import { claimRouter } from "./routes/claims";
import { adminRouter } from "./routes/admin";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (_req, res) => res.json({ name: "CrowdCover API (demo)", version: "0.1.0" }));
app.use("/auth", authRouter);
app.use("/drivers", driverRouter);
app.use("/backers", backerRouter);
app.use("/claims", claimRouter);
app.use("/admin", adminRouter);

const port = Number(process.env.PORT || 4000);
app.listen(port, () => console.log(`CrowdCover API listening on :${port}`));