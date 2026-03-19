import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSession();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans flex flex-col">
      {/* Top nav */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950">
        <Link href="/dashboard" className="text-base font-semibold tracking-tight">
          <span className="text-white">Code</span>
          <span className="text-indigo-400">Sentinel</span>
        </Link>
        <div className="flex items-center gap-4">
          <span className="text-sm text-zinc-400">{user.githubLogin}</span>
          {user.avatarUrl && (
            <img
              src={user.avatarUrl}
              alt={user.githubLogin}
              className="w-7 h-7 rounded-full"
            />
          )}
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
            >
              Sign out
            </button>
          </form>
        </div>
      </nav>

      {/* Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">{children}</main>
    </div>
  );
}
