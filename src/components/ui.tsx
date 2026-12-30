import Link from "next/link";
import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import type { FormStatus } from "@/lib/data";

const STATUS_STYLE: Record<FormStatus, { label: string; className: string }> = {
  NOT_STARTED: { label: "Not started", className: "bg-stone-100 text-stone-600" },
  SUBMITTED: { label: "Submitted", className: "bg-sky-100 text-sky-800" },
  SIGNED: { label: "Signed copy", className: "bg-emerald-100 text-emerald-800" },
};

export function StatusBadge({ status }: { status: FormStatus }) {
  const s = STATUS_STYLE[status];
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${s.className}`}>{s.label}</span>;
}

export function Pill({ children, tone = "stone" }: { children: ReactNode; tone?: "stone" | "amber" | "emerald" | "red" }) {
  const tones = {
    stone: "bg-stone-100 text-stone-700",
    amber: "bg-amber-100 text-amber-800",
    emerald: "bg-emerald-100 text-emerald-800",
    red: "bg-red-100 text-red-700",
  };
  return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6">
      {back && (
        <Link href={back.href} className="mb-1 inline-block text-sm text-stone-500 hover:text-brand">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-xl font-semibold text-stone-900 sm:text-2xl">{title}</h1>
          {subtitle && <div className="mt-1 break-words text-sm text-stone-600">{subtitle}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">{actions}</div>}
      </div>
    </div>
  );
}

export function AppShell({
  user,
  nav,
  unreadMessages = 0,
  messagesHref,
  newEvaluations = 0,
  submissionsHref,
  children,
}: {
  user: { firstName: string; lastName: string; role: string };
  nav: { href: string; label: string }[];
  unreadMessages?: number;
  messagesHref?: string;
  newEvaluations?: number;
  submissionsHref?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <AppHeader
        user={user}
        nav={nav}
        unreadMessages={unreadMessages}
        messagesHref={messagesHref}
        newEvaluations={newEvaluations}
        submissionsHref={submissionsHref}
      />
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-3 py-5 sm:px-4 sm:py-8">{children}</main>
    </div>
  );
}
