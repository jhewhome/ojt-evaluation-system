"use client";

import { useRouter } from "next/navigation";
import { useTransition, type ReactNode } from "react";
import type { ActionResult } from "./action-form";

/** A button that runs a server action, optionally after a confirmation prompt. */
export function ActionButton({
  action,
  children,
  className = "btn-secondary btn-sm",
  confirm,
}: {
  action: () => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
  confirm?: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={className}
      onClick={() => {
        if (confirm && !window.confirm(confirm)) return;
        start(async () => {
          const result = await action();
          if (result?.error) window.alert(result.error);
          else if (result?.redirectTo) router.push(result.redirectTo);
          else {
            if (result?.ok) window.alert(result.ok);
            router.refresh();
          }
        });
      }}
    >
      {pending ? "Working…" : children}
    </button>
  );
}

/** Opens an email draft in the default mail app, then records that it was sent. */
export function MailtoButton({
  href,
  children,
  onSent,
  className = "btn-primary btn-sm",
}: {
  href: string;
  children: ReactNode;
  onSent?: () => Promise<ActionResult>;
  className?: string;
}) {
  const router = useRouter();
  return (
    <a
      href={href}
      className={className}
      onClick={async () => {
        if (onSent) {
          await onSent();
          router.refresh();
        }
      }}
    >
      {children}
    </a>
  );
}

export function CheckboxAction({ checked, action, label }: { checked: boolean; action: (value: boolean) => Promise<ActionResult>; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs">
      <input
        type="checkbox"
        className="h-4 w-4 accent-[#7b1113]"
        checked={checked}
        disabled={pending}
        onChange={(e) => {
          const value = e.target.checked;
          start(async () => {
            await action(value);
            router.refresh();
          });
        }}
      />
      {label}
    </label>
  );
}
