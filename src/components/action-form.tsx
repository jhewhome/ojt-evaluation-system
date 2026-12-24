"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";

export type ActionResult = { error?: string; ok?: string; redirectTo?: string } | void;

/**
 * Submits a form to a server action without React's automatic form reset,
 * so long evaluation forms keep their answers when the server reports an error.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  confirm,
  messagePosition = "bottom",
}: {
  action: (formData: FormData) => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
  messagePosition?: "top" | "bottom";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const banner = message && (
    <p
      role="status"
      className={`${messagePosition === "top" ? "mb-4" : "mt-3"} rounded-lg px-3 py-2 text-sm ${
        message.type === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
      }`}
    >
      {message.text}
    </p>
  );

  return (
    <form
      method="post"
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const form = e.currentTarget;
        const data = new FormData(form);
        setMessage(null);
        startTransition(async () => {
          const result = await action(data);
          if (result?.error) {
            setMessage({ type: "error", text: result.error });
            return;
          }
          if (result?.redirectTo) {
            router.push(result.redirectTo);
            return;
          }
          if (result?.ok) setMessage({ type: "ok", text: result.ok });
          if (resetOnSuccess) form.reset();
          router.refresh();
        });
      }}
    >
      {messagePosition === "top" && banner}
      <fieldset disabled={pending} className={className}>
        {children}
      </fieldset>
      {messagePosition === "bottom" && banner}
    </form>
  );
}
