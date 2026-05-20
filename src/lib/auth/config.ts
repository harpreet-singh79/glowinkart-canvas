export type Role = "ADMIN" | "CUSTOMER";

export const adminEmailSet = new Set(
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

export function roleFromEmail(email: string) {
  return adminEmailSet.has(email.toLowerCase()) ? "ADMIN" : "CUSTOMER";
}
