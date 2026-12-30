"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { isValidEmail } from "@/lib/validate";
import type { ActionResult } from "@/components/action-form";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function createAdviser(fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const email = str(fd, "email").toLowerCase();
  const firstName = str(fd, "firstName");
  const lastName = str(fd, "lastName");
  const password = String(fd.get("password") ?? "");
  const isAdmin = fd.get("isAdmin") === "on";
  if (!email || !firstName || !lastName) return { error: "Fill in email, first name, and last name." };
  if (!isValidEmail(email)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Temporary password must be at least 8 characters." };
  if (await db.user.findUnique({ where: { username: email } })) {
    return { error: "An account with that email already exists." };
  }
  await db.user.create({
    data: {
      role: "ADVISER",
      isAdmin,
      username: email,
      email,
      firstName,
      lastName,
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
    },
  });
  revalidatePath("/adviser/admin");
  return { ok: `Adviser account created for ${email}. They will be asked to set their own password on first login.` };
}

export async function toggleAdviserAdmin(userId: string): Promise<ActionResult> {
  const me = await requireAdmin();
  if (me.id === userId) return { error: "You cannot remove your own admin access." };
  const target = await db.user.findFirst({ where: { id: userId, role: "ADVISER" } });
  if (!target) return { error: "Adviser not found." };
  await db.user.update({ where: { id: userId }, data: { isAdmin: !target.isAdmin } });
  revalidatePath("/adviser/admin");
  return { ok: target.isAdmin ? "Admin access removed." : "Admin access granted." };
}

export async function resetAdviserPassword(userId: string, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "Temporary password must be at least 8 characters." };
  const target = await db.user.findFirst({ where: { id: userId, role: "ADVISER" } });
  if (!target) return { error: "Adviser not found." };
  await db.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(password), mustChangePassword: true },
  });
  revalidatePath("/adviser/admin");
  return { ok: `Temporary password set for ${target.username}.` };
}

export async function updateAdviserName(userId: string, fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const firstName = str(fd, "firstName");
  const middleName = str(fd, "middleName") || null;
  const lastName = str(fd, "lastName");
  if (!firstName || !lastName) return { error: "First name and last name are required." };
  const target = await db.user.findFirst({ where: { id: userId, role: "ADVISER" } });
  if (!target) return { error: "Adviser not found." };
  await db.user.update({ where: { id: userId }, data: { firstName, middleName, lastName } });
  revalidatePath("/adviser/admin");
  revalidatePath("/account");
  return { ok: "Adviser name updated." };
}

export async function createCollege(fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const name = str(fd, "name");
  const shortName = str(fd, "shortName").toUpperCase();
  if (!name || !shortName) return { error: "Enter both the full college name and short name (e.g. ITECH)." };
  if (await db.college.findUnique({ where: { name } })) return { error: "That college already exists." };
  await db.college.create({ data: { name, shortName } });
  revalidatePath("/adviser/admin");
  revalidatePath("/adviser");
  return { ok: `Added ${name}.` };
}

export async function deleteCollege(collegeId: string): Promise<ActionResult> {
  await requireAdmin();
  if ((await db.college.count()) <= 1) return { error: "Keep at least one college in the system." };
  await db.college.delete({ where: { id: collegeId } });
  revalidatePath("/adviser/admin");
  revalidatePath("/adviser");
  return { ok: "College removed." };
}

export async function createProgram(fd: FormData): Promise<ActionResult> {
  await requireAdmin();
  const name = str(fd, "name");
  const shortName = str(fd, "shortName").toUpperCase() || null;
  const collegeId = str(fd, "collegeId");
  if (!name || !collegeId) return { error: "Choose a college and enter the full program name." };
  if (await db.program.findUnique({ where: { name } })) return { error: "That program already exists." };
  await db.program.create({ data: { name, shortName, collegeId } });
  revalidatePath("/adviser/admin");
  revalidatePath("/adviser");
  return { ok: `Added ${name}.` };
}

export async function deleteProgram(programId: string): Promise<ActionResult> {
  await requireAdmin();
  await db.program.delete({ where: { id: programId } });
  revalidatePath("/adviser/admin");
  revalidatePath("/adviser");
  return { ok: "Program removed." };
}
