import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getDb, organizations, repositories, pullRequestReviews } from "@/lib/db";
import { eq, desc, count, and } from "drizzle-orm";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ upgraded?: string }>;
}) {
  const user = await getSession();
  if (!user) redirect("/login");

  const db = getDb();
  const params = await searchParams;

  // Find orgs the user could belong to (linked by GitHub login)
  const orgs = await db
    .select()
    .from(organizations)
    .where(eq(organizations.githubOrgName, user.githubLogin))
    .limit(10);

  // If no org found, show onboarding
  if (orgs.length === 0) {
    return <Onboarding username={user.githubLogin} />;
  }

  const org = orgs[0];

  // Fetch repos
  const repos = await db
    .select()
    .from(repositories)
    .where(eq(repositories.organizationId, org.id))
    .orderBy(desc(repositories.createdAt))
    .limit(20);

  // Fetch recent reviews
  const recentReviews = await db
    .select({
      id: pullRequestReviews.id,
      prNumber: pullRequestReviews.prNumber,
      prTitle: pullRequestReviews.prTitle,
      status: pullRequestReviews.status,
      findings: pullRequestReviews.findings,
      createdAt: pullRequestReviews.createdAt,
      repoFullName: repositories.fullName,
    })
    .from(pullRequestReviews)
    .innerJoin(repositories, eq(pullRequestReviews.repositoryId, repositories.id))
    .where(eq(repositories.organizationId, org.id))
    .orderBy(desc(pullRequestReviews.createdAt))
    .limit(10);

  // Stats
  const [totalReviews] = await db
    .select({ count: count() })
    .from(pullRequestReviews)
    .innerJoin(repositories, eq(pullRequestReviews.repositoryId, repositories.id))
    .where(
      and(
        eq(repositories.organizationId, org.id),
        eq(pullRequestReviews.status, "completed")
      )
    );

  const completedReviews = recentReviews.filter((r) => r.status === "completed");
  const totalFindings = completedReviews.reduce((sum, r) => {
    const findings = (r.findings as Array<{ severity: string }> | null) ?? [];
    return sum + findings.length;
  }, 0);
  const criticalFindings = completedReviews.reduce((sum, r) => {
    const findings = (r.findings as Array<{ severity: string }> | null) ?? [];
    return sum + findings.filter((f) => f.severity === "critical").length;
  }, 0);

  return (
    <div>
      {params.upgraded === "true" && (
        <div className="mb-6 bg-green-900/30 border border-green-700 rounded-lg px-4 py-3 text-sm text-green-300">
          🎉 Upgraded to Pro! All features are now unlocked.
        </div>
      )}

      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-zinc-400 mt-1">{org.githubOrgName}</p>
        </div>
        {org.plan === "free" && (
          <UpgradeButton orgId={org.id} />
        )}
        {org.plan === "pro" && (
          <span className="text-xs bg-indigo-900/50 text-indigo-300 border border-indigo-700 rounded-full px-3 py-1">
            Pro plan
          </span>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
        <StatCard label="Total reviews" value={String(totalReviews?.count ?? 0)} />
        <StatCard label="Issues found (recent)" value={String(totalFindings)} />
        <StatCard
          label="Critical issues (recent)"
          value={String(criticalFindings)}
          valueClass={criticalFindings > 0 ? "text-red-400" : undefined}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Repositories */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Repositories</h2>
            <span className="text-xs text-zinc-500">{repos.length} connected</span>
          </div>
          {repos.length === 0 ? (
            <EmptyState message="No repositories connected yet. Install the GitHub App on a repo to get started." />
          ) : (
            <div className="space-y-2">
              {repos.map((repo) => (
                <div
                  key={repo.id}
                  className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3"
                >
                  <div>
                    <span className="text-sm font-medium text-zinc-100">
                      {repo.fullName}
                    </span>
                  </div>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full ${
                      repo.enabled
                        ? "bg-green-900/40 text-green-400 border border-green-800"
                        : "bg-zinc-800 text-zinc-500 border border-zinc-700"
                    }`}
                  >
                    {repo.enabled ? "active" : "paused"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent reviews */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Recent reviews</h2>
          </div>
          {recentReviews.length === 0 ? (
            <EmptyState message="No reviews yet. Open a pull request on a connected repo to trigger your first review." />
          ) : (
            <div className="space-y-2">
              {recentReviews.map((review) => {
                const findings =
                  (review.findings as Array<{ severity: string }> | null) ?? [];
                const critical = findings.filter(
                  (f) => f.severity === "critical"
                ).length;
                const warnings = findings.filter(
                  (f) => f.severity === "warning"
                ).length;

                return (
                  <div
                    key={review.id}
                    className="bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs text-zinc-500 mb-0.5">
                          {review.repoFullName} #{review.prNumber}
                        </div>
                        <div className="text-sm text-zinc-200 truncate">
                          {review.prTitle}
                        </div>
                      </div>
                      <StatusBadge status={review.status} />
                    </div>
                    {review.status === "completed" && findings.length > 0 && (
                      <div className="flex gap-2 mt-2">
                        {critical > 0 && (
                          <span className="text-xs text-red-400">
                            🔴 {critical} critical
                          </span>
                        )}
                        {warnings > 0 && (
                          <span className="text-xs text-yellow-400">
                            🟡 {warnings} warnings
                          </span>
                        )}
                      </div>
                    )}
                    {review.status === "completed" && findings.length === 0 && (
                      <div className="mt-1 text-xs text-green-400">✅ No issues found</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  valueClass,
}: {
  label: string;
  value: string;
  valueClass?: string;
}) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl px-5 py-4">
      <div className="text-xs text-zinc-500 mb-1">{label}</div>
      <div className={`text-3xl font-bold ${valueClass ?? "text-white"}`}>{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    completed: "bg-green-900/40 text-green-400 border-green-800",
    in_progress: "bg-blue-900/40 text-blue-400 border-blue-800",
    failed: "bg-red-900/40 text-red-400 border-red-800",
    pending: "bg-zinc-800 text-zinc-400 border-zinc-700",
  };
  return (
    <span
      className={`text-xs px-2 py-0.5 rounded-full border flex-shrink-0 ${
        styles[status] ?? styles.pending
      }`}
    >
      {status}
    </span>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="bg-zinc-900 border border-zinc-800 border-dashed rounded-lg px-4 py-8 text-center text-sm text-zinc-500">
      {message}
    </div>
  );
}

function UpgradeButton({ orgId }: { orgId: string }) {
  return (
    <form
      action="/api/stripe/checkout"
      method="POST"
      onSubmit={async (e) => {
        e.preventDefault();
      }}
    >
      <Link
        href="#"
        onClick={async () => {
          const res = await fetch("/api/stripe/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ organizationId: orgId }),
          });
          const data = (await res.json()) as { url: string };
          if (data.url) window.location.href = data.url;
        }}
        className="text-sm bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg transition-colors"
      >
        Upgrade to Pro
      </Link>
    </form>
  );
}

function Onboarding({ username }: { username: string }) {
  const appUrl = process.env.GITHUB_APP_INSTALL_URL ?? "https://github.com/apps/codesentinel/installations/new";

  return (
    <div className="max-w-lg">
      <h1 className="text-2xl font-bold mb-2">Welcome to CodeSentinel!</h1>
      <p className="text-zinc-400 mb-8">
        You&apos;re one step away from automated security reviews on your PRs.
      </p>

      <div className="space-y-6">
        <Step
          number={1}
          title="Install the GitHub App"
          desc="Grant CodeSentinel access to your repositories. You can choose specific repos or all repos."
          action={
            <a
              href={appUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
            >
              Install GitHub App →
            </a>
          }
        />
        <Step
          number={2}
          title="Open a pull request"
          desc="Once the app is installed, any new PR on an enabled repo will automatically trigger a CodeSentinel review."
        />
        <Step
          number={3}
          title="Review your results"
          desc="Come back here to see review history, findings, and stats across all your repos."
        />
      </div>

      <div className="mt-8 p-4 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-zinc-400">
        After installing the app, refresh this page to see your dashboard.
      </div>
    </div>
  );
}

function Step({
  number,
  title,
  desc,
  action,
}: {
  number: number;
  title: string;
  desc: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-800 border border-indigo-600 flex items-center justify-center text-sm font-bold text-indigo-200">
        {number}
      </div>
      <div>
        <h3 className="font-semibold text-white mb-1">{title}</h3>
        <p className="text-sm text-zinc-400 mb-2">{desc}</p>
        {action}
      </div>
    </div>
  );
}
