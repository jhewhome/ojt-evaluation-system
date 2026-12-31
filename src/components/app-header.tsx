"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { NotificationCenter, type ClientAlert } from "@/components/notification-center";

type NavItem = { href: string; label: string };

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold leading-none text-stone-900">
      {count}
    </span>
  );
}

function isActive(pathname: string, href: string) {
  if (href === "/adviser" || href === "/student" || href === "/adviser/admin") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppHeader({
  user,
  nav,
  unreadMessages = 0,
  messagesHref,
  newEvaluations = 0,
  submissionsHref,
  alertCount = 0,
  alertItems = [],
  alertsHref,
}: {
  user: { firstName: string; lastName: string; role: string; isAdmin?: boolean | null; isCoordinator?: boolean | null };
  nav: NavItem[];
  unreadMessages?: number;
  messagesHref?: string;
  newEvaluations?: number;
  submissionsHref?: string;
  alertCount?: number;
  alertItems?: ClientAlert[];
  alertsHref?: string;
}) {
  const pathname = usePathname();
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const roleLabel =
    user.role === "STUDENT" ? "Student" : user.isCoordinator ? "Coordinator" : user.isAdmin ? "Admin" : "Adviser";

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const menuLinks = (
    <>
      {nav.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={`rounded-md px-3 py-2.5 text-sm ${
            isActive(pathname, item.href) ? "bg-white/15 font-medium text-white" : "text-white/90 hover:bg-white/10"
          }`}
          onClick={() => setOpen(false)}
        >
          {item.label}
        </Link>
      ))}
      {submissionsHref && (
        <Link
          href={submissionsHref}
          className={`flex items-center justify-between gap-2 rounded-md px-3 py-2.5 text-sm ${
            isActive(pathname, submissionsHref) ? "bg-white/15 font-medium text-white" : "text-white/90 hover:bg-white/10"
          }`}
          onClick={() => setOpen(false)}
        >
          <span>Submissions</span>
          <Badge count={newEvaluations} />
        </Link>
      )}
      {alertsHref && (
        <Link
          href={alertsHref}
          className={`flex items-center justify-between gap-2 rounded-md px-3 py-2.5 text-sm ${
            isActive(pathname, alertsHref) ? "bg-white/15 font-medium text-white" : "text-white/90 hover:bg-white/10"
          }`}
          onClick={() => setOpen(false)}
        >
          <span>Alerts</span>
          <Badge count={alertCount} />
        </Link>
      )}
      {messagesHref && (
        <Link
          href={messagesHref}
          className={`flex items-center justify-between gap-2 rounded-md px-3 py-2.5 text-sm ${
            isActive(pathname, messagesHref) ? "bg-white/15 font-medium text-white" : "text-white/90 hover:bg-white/10"
          }`}
          onClick={() => setOpen(false)}
        >
          <span>Messages</span>
          <Badge count={unreadMessages} />
        </Link>
      )}
      <Link
        href="/account"
        className={`rounded-md px-3 py-2.5 text-sm ${
          pathname === "/account" ? "bg-white/15 font-medium text-white" : "text-white/90 hover:bg-white/10"
        }`}
        onClick={() => setOpen(false)}
      >
        {user.firstName} {user.lastName}
        <span className="ml-1 text-white/60">({roleLabel})</span>
      </Link>
      <form action="/logout" method="post">
        <button className="w-full rounded-md border border-white/30 px-3 py-2.5 text-left text-sm hover:bg-white/10">
          Log out
        </button>
      </form>
    </>
  );

  return (
    <header className="bg-brand text-white shadow">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-3 py-3 sm:px-4 md:gap-6">
        <Link href="/" className="flex min-w-0 flex-1 items-center gap-2.5 md:flex-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/ojt-logo.png" alt="" className="h-9 w-9 shrink-0 rounded-md sm:h-10 sm:w-10" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold">OJT Evaluation System</span>
            <span className="block truncate text-xs text-white/75">PUP Institute of Technology</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-md px-3 py-1.5 text-sm ${
                isActive(pathname, item.href) ? "bg-white/15 font-medium text-white" : "text-white/90 hover:bg-white/10"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-2 text-sm md:gap-3">
          {alertsHref && (
            <NotificationCenter
              key={`${alertCount}:${alertItems[0]?.id ?? "none"}`}
              initialCount={alertCount}
              initialItems={alertItems}
              alertsHref={alertsHref}
            />
          )}
          <div className="hidden min-w-0 items-center gap-3 md:flex">
            {submissionsHref && (
              <Link
                href={submissionsHref}
                className="flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
              >
                <span>Submissions</span>
                <Badge count={newEvaluations} />
              </Link>
            )}
            {messagesHref && (
              <Link
                href={messagesHref}
                className="flex items-center gap-1.5 rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20"
              >
                <span>Messages</span>
                <Badge count={unreadMessages} />
              </Link>
            )}
            <Link href="/account" className="max-w-none truncate text-white/90 hover:underline">
              {user.firstName} {user.lastName}
              <span className="ml-1 text-white/60">({roleLabel})</span>
            </Link>
            <form action="/logout" method="post" className="shrink-0">
              <button className="rounded-md border border-white/30 px-2.5 py-1 text-xs hover:bg-white/10">Log out</button>
            </form>
          </div>
        </div>

        <button
          type="button"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/30 md:hidden"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
          <span className="flex h-4 w-5 flex-col justify-between" aria-hidden="true">
            <span className={`block h-0.5 rounded bg-white transition ${open ? "translate-y-[7px] rotate-45" : ""}`} />
            <span className={`block h-0.5 rounded bg-white transition ${open ? "opacity-0" : ""}`} />
            <span className={`block h-0.5 rounded bg-white transition ${open ? "-translate-y-[7px] -rotate-45" : ""}`} />
          </span>
        </button>
      </div>

      {open && (
        <nav id={menuId} className="border-t border-white/15 px-3 py-3 md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">{menuLinks}</div>
        </nav>
      )}
    </header>
  );
}
