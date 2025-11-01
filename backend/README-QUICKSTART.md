# CrowdCover Backend — Quick Start

**Prototype only.** Operating something like this in production likely constitutes insurance and requires legal, regulatory, KYC/AML, actuarial, and capital controls.

## Setup
1. `cd backend`
2. Copy `.env.example` to `.env` and adjust as needed.
3. `npm i`
4. `npx prisma generate`
5. `npx prisma migrate dev --name init`
6. `npm run dev`

## Seed + Test
- Seed: `curl -X POST http://localhost:4000/admin/seed`
- List drivers: `curl http://localhost:4000/drivers`
- Sign up: `POST /auth/signup` → returns `{ token }`
- Pledge (auth): `POST /backers/pledge`
- Monthly settle: `POST /admin/settle-monthly`
- File claim (driver auth): `POST /claims/file`
- Resolve claim (auth): `POST /claims/resolve/:id`

Wallets are in **cents**. Deductible is `$500` in this demo.