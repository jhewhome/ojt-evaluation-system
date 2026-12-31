"use server";

import { db } from "@/lib/db";
import { createSession, getSessionUser, hashPassword, verifyPassword } from "@/lib/auth";
import { isValidEmail } from "@/lib/validate";
import { formatOptionalPersonName, formatPersonName } from "@/lib/person-name";
import { logProcess, processActorRole } from "@/lib/process-log";
import { listName } from "@/lib/data";
import type { ActionResult } from "@/components/action-form";

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

export async function login(fd: FormData): Promise<ActionResult> {
  const username = str(fd, "username");
  const password = String(fd.get("password") ?? "");
  if (!username || !password) return { error: "Enter your username and password." };
  const user =
    (await db.user.findUnique({ where: { username } })) ??
    (await db.user.findUnique({ where: { username: username.toUpperCase() } })) ??
    (await db.user.findUnique({ where: { username: username.toLowerCase() } }));
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await logProcess({
      category: "LOGIN",
      action: "LOGIN_FAILED",
      actor: user
        ? { id: user.id, name: listName(user), username: user.username, role: processActorRole(user) }
        : { name: username, username, role: "ANONYMOUS" },
      detail: "Incorrect username or password.",
      success: false,
    });
    return { error: "Incorrect username or password." };
  }
  await createSession(user.id, user.role as "ADVISER" | "STUDENT");
  await logProcess({
    category: "LOGIN",
    action: "LOGIN_SUCCESS",
    actor: { id: user.id, name: listName(user), username: user.username, role: processActorRole(user) },
  });
  if (user.mustChangePassword) return { redirectTo: "/account" };
  return { redirectTo: user.role === "ADVISER" ? "/adviser" : "/student" };
}

export async function setupAdviser(fd: FormData): Promise<ActionResult> {
  if ((await db.user.count({ where: { role: "ADVISER" } })) > 0) {
    return { error: "An adviser account already exists. Log in instead." };
  }
  const setupToken = process.env.SETUP_TOKEN;
  if (process.env.NODE_ENV === "production" && !setupToken) {
    return { error: "Setup is disabled. Set SETUP_TOKEN on the server to create the first adviser account." };
  }
  if (setupToken && str(fd, "setupToken") !== setupToken) {
    return { error: "The setup code is incorrect." };
  }
  const email = str(fd, "email").toLowerCase();
  const firstName = str(fd, "firstName");
  const lastName = str(fd, "lastName");
  const password = String(fd.get("password") ?? "");
  if (!email || !firstName || !lastName) return { error: "Fill in your name and email." };
  if (!isValidEmail(email)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Use a password with at least 8 characters." };
  const user = await db.user.create({
    data: { role: "ADVISER", isAdmin: true, username: email, email, firstName, lastName, passwordHash: await hashPassword(password) },
  });
  await createSession(user.id, "ADVISER");
  await logProcess({
    category: "ACCOUNT",
    action: "ADVISER_SETUP",
    actor: { id: user.id, name: listName(user), username: user.username, role: processActorRole(user) },
    targetLabel: user.username,
  });
  return { redirectTo: "/adviser" };
}

export async function changePassword(fd: FormData): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { error: "Your session expired. Log in again." };
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const confirm = String(fd.get("confirm") ?? "");
  if (!(await verifyPassword(current, user.passwordHash))) return { error: "Your current password is incorrect." };
  if (next.length < 8) return { error: "Use a new password with at least 8 characters." };
  if (next.toUpperCase() === user.username.toUpperCase()) {
    return { error: "Choose a password different from your student number." };
  }
  if (next !== confirm) return { error: "The new passwords do not match." };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next), tempPassword: null, mustChangePassword: false } });
  await logProcess({
    category: "ACCOUNT",
    action: user.mustChangePassword ? "PASSWORD_SET" : "PASSWORD_CHANGED",
    actor: { id: user.id, name: listName(user), username: user.username, role: processActorRole(user) },
    studentNumber: user.role === "STUDENT" ? user.username : null,
    targetLabel: user.role === "STUDENT" ? `${listName(user)} (${user.username})` : user.username,
  });
  if (user.mustChangePassword) {
    return { redirectTo: user.role === "ADVISER" ? "/adviser" : "/student" };
  }
  return { ok: "Password updated." };
}

export async function updateMyName(fd: FormData): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { error: "Please log in again." };
  const formatNames = user.role === "STUDENT";
  const firstName = formatNames ? formatPersonName(str(fd, "firstName")) : str(fd, "firstName");
  const middleName = formatNames ? formatOptionalPersonName(str(fd, "middleName")) : str(fd, "middleName") || null;
  const lastName = formatNames ? formatPersonName(str(fd, "lastName")) : str(fd, "lastName");
  if (!firstName || !lastName) return { error: "First name and last name are required." };
  const oldFull = [user.firstName, user.middleName, user.lastName].filter(Boolean).join(" ");
  const oldShort = `${user.firstName} ${user.lastName}`.trim();
  const newFull = [firstName, middleName, lastName].filter(Boolean).join(" ");
  await db.user.update({ where: { id: user.id }, data: { firstName, middleName, lastName } });
  if (user.role === "ADVISER" && newFull !== oldFull) {
    await db.section.updateMany({
      where: { ownerId: user.id, adviserNames: { in: [oldFull, oldShort] } },
      data: { adviserNames: newFull },
    });
  }
  if (newFull !== oldFull) {
    await logProcess({
      category: "ACCOUNT",
      action: "NAME_UPDATED",
      actor: { id: user.id, name: newFull, username: user.username, role: processActorRole(user) },
      studentNumber: user.role === "STUDENT" ? user.username : null,
      detail: `Name changed from ${oldFull} to ${newFull}.`,
    });
  }
  return { ok: "Name updated." };
}
