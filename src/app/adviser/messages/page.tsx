import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdviser } from "@/lib/auth";
import { listName } from "@/lib/data";
import { PageHeader, Pill } from "@/components/ui";

function when(d: Date) {
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default async function AdviserMessagesPage() {
  const user = await requireAdviser();
  const interns = await db.intern.findMany({
    where: {
      section: { ownerId: user.id },
      messages: { some: {} },
    },
    include: {
      user: true,
      section: true,
      messages: { orderBy: { createdAt: "desc" } },
    },
  });

  const threads = interns
    .map((intern) => {
      const latest = intern.messages[0];
      const unreadCount = intern.messages.filter((m) => m.fromRole === "STUDENT" && !m.readAt).length;
      return { intern, latest, unreadCount };
    })
    .sort((a, b) => {
      if (a.unreadCount > 0 !== b.unreadCount > 0) return a.unreadCount > 0 ? -1 : 1;
      return b.latest.createdAt.getTime() - a.latest.createdAt.getTime();
    });

  return (
    <>
      <PageHeader
        back={{ href: "/adviser", label: "Sections" }}
        title="Student Messages"
        subtitle="Unread messages appear first. Open a student to read and reply."
      />

      {threads.length === 0 ? (
        <div className="card text-sm text-stone-600">No messages from students yet.</div>
      ) : (
        <div className="card divide-y divide-stone-100 p-0">
          {threads.map(({ intern, latest, unreadCount }) => (
            <Link
              key={intern.id}
              href={`/adviser/interns/${intern.id}#messages`}
              className={`block px-5 py-4 transition hover:bg-stone-50 ${unreadCount > 0 ? "bg-amber-50/40" : ""}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-stone-900">{listName(intern.user)}</span>
                  <span className="text-xs text-stone-500">
                    {intern.user.username} · {intern.section.name}
                  </span>
                  {unreadCount > 0 && <Pill tone="amber">{unreadCount} unread</Pill>}
                </div>
                <span className="text-xs text-stone-500">{when(latest.createdAt)}</span>
              </div>
              <p className="mt-1.5 line-clamp-2 text-sm text-stone-700">
                <span className="font-medium text-stone-500">
                  {latest.fromRole === "ADVISER" ? "You: " : `${intern.user.firstName}: `}
                </span>
                {latest.body}
              </p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
