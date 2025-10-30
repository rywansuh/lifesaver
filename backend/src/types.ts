export type JwtUser = { id: string; role: "DRIVER" | "BACKER" | "BOTH" };
export const cents = (dollars: number) => Math.round(dollars * 100);
export const dollars = (cents: number) => cents / 100;