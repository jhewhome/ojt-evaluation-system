import { ActionForm, type ActionResult } from "./action-form";

export type ThreadMessage = {
  id: string;
  fromRole: string; // STUDENT | ADVISER
  body: string;
  createdAt: Date;
};

function when(d: Date) {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function MessageThread({
  messages,
  viewerRole,
  send,
  placeholder,
  emptyText,
}: {
  messages: ThreadMessage[];
  viewerRole: "STUDENT" | "ADVISER";
  send: (fd: FormData) => Promise<ActionResult>;
  placeholder: string;
  emptyText: string;
}) {
  return (
    <div className="space-y-3">
      {messages.length === 0 ? (
        <p className="text-sm text-stone-500">{emptyText}</p>
      ) : (
        <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {messages.map((m) => {
            const mine = m.fromRole === viewerRole;
            return (
              <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                    mine ? "bg-[#7b1113] text-white" : "bg-stone-100 text-stone-900"
                  }`}
                >
                  <div className="whitespace-pre-wrap break-words">{m.body}</div>
                  <div className={`mt-1 text-[10px] ${mine ? "text-white/70" : "text-stone-500"}`}>
                    {mine ? "You" : m.fromRole === "ADVISER" ? "Adviser" : "Student"} · {when(m.createdAt)}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <ActionForm action={send} className="space-y-2" resetOnSuccess>
        <textarea name="body" rows={2} maxLength={1000} className="input" placeholder={placeholder} required />
        <button className="btn-secondary btn-sm">Send message</button>
      </ActionForm>
    </div>
  );
}
