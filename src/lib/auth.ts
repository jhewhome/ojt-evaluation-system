import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { db } from "./db";

const COOKIE = "ojt_session";
const MAX_AGE = 60 * 60 * 24 * 7;

export type Role = "ADVISER" | "STUDENT";

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set in .env");
  return new TextEncoder().encode(s);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function newToken() {
  return randomBytes(24).toString("base64url");
}

export async function createSession(userId: string, role: Role) {
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getSessionUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    return db.user.findUnique({ where: { id: payload.sub } });
  } catch {
    return null;
  }
}

export async function requireAdviser() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADVISER") redirect("/login");
  return user;
}

export function hasAdminAccess(user: { isAdmin?: boolean | null; isCoordinator?: boolean | null }) {
  return Boolean(user.isAdmin || user.isCoordinator);
}

export async function requireAdmin() {
  const user = await requireAdviser();
  if (!hasAdminAccess(user)) redirect("/adviser");
  return user;
}

/** Coordinators and admins can review every adviser's sections. Advisers only see their own classes. */
export async function requireOversight() {
  return requireAdmin();
}

export async function requireStudent() {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT") redirect("/login");
  return user;
}
