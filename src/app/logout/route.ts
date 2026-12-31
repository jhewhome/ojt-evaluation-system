import { NextResponse, type NextRequest } from "next/server";
import { destroySession, getSessionUser } from "@/lib/auth";
import { listName } from "@/lib/data";
import { logProcess, processActorRole } from "@/lib/process-log";

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (user) {
    await logProcess({
      category: "LOGIN",
      action: "LOGOUT",
      actor: { id: user.id, name: listName(user), username: user.username, role: processActorRole(user) },
    });
  }
  await destroySession();
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
