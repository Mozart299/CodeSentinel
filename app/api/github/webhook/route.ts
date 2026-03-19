import { NextRequest, NextResponse } from "next/server";
import { getGithubApp, getInstallationOctokit } from "@/lib/github/app";
import { reviewPullRequest } from "@/lib/ai/reviewer";
import { getDb, organizations, repositories, pullRequestReviews } from "@/lib/db";
import { eq, and } from "drizzle-orm";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = req.headers.get("x-hub-signature-256") ?? "";
  const event = req.headers.get("x-github-event") ?? "";

  // Verify webhook signature
  const app = getGithubApp();
  try {
    await app.webhooks.verify(body, signature);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const payload = JSON.parse(body) as Record<string, unknown>;

  if (event === "installation" || event === "installation_repositories") {
    void handleInstallationEvent(event, payload).catch(console.error);
  }

  if (event === "pull_request") {
    const action = (payload as unknown as WebhookPayload).action;
    if (action === "opened" || action === "synchronize") {
      void handlePullRequestOpened(payload as unknown as WebhookPayload).catch(console.error);
    }
  }

  return NextResponse.json({ ok: true });
}

interface InstallationPayload {
  action: string;
  installation: { id: number; account: { id: number; login: string } };
  repositories?: Array<{ id: number; name: string; full_name: string }>;
  repositories_added?: Array<{ id: number; name: string; full_name: string }>;
}

async function handleInstallationEvent(
  event: string,
  payload: Record<string, unknown>
) {
  const db = getDb();
  const p = payload as unknown as InstallationPayload;
  const installation = p.installation;
  const repos =
    event === "installation"
      ? (p.repositories ?? [])
      : (p.repositories_added ?? []);

  if (p.action === "created" || event === "installation_repositories") {
    const existing = await db
      .select()
      .from(organizations)
      .where(eq(organizations.githubOrgId, String(installation.account.id)))
      .limit(1);

    let orgId: string;
    if (existing.length > 0) {
      orgId = existing[0].id;
      await db
        .update(organizations)
        .set({ installationId: String(installation.id), updatedAt: new Date() })
        .where(eq(organizations.id, orgId));
    } else {
      const [newOrg] = await db
        .insert(organizations)
        .values({
          githubOrgId: String(installation.account.id),
          githubOrgName: installation.account.login,
          installationId: String(installation.id),
        })
        .returning({ id: organizations.id });
      orgId = newOrg.id;
    }

    for (const repo of repos) {
      const existingRepo = await db
        .select()
        .from(repositories)
        .where(eq(repositories.githubRepoId, String(repo.id)))
        .limit(1);
      if (existingRepo.length === 0) {
        await db.insert(repositories).values({
          organizationId: orgId,
          githubRepoId: String(repo.id),
          githubRepoName: repo.name,
          fullName: repo.full_name,
        });
      }
    }
  } else if (p.action === "deleted") {
    await db
      .update(organizations)
      .set({ plan: "free", updatedAt: new Date() })
      .where(eq(organizations.githubOrgId, String(installation.account.id)));
  }
}

interface WebhookPayload {
  action: string;
  installation: { id: number };
  repository: {
    id: number;
    name: string;
    full_name: string;
    owner: { login: string; id: number };
  };
  pull_request: {
    number: number;
    title: string;
    body: string;
    head: { sha: string };
  };
}

interface GithubFile {
  filename: string;
  patch?: string;
  additions: number;
  deletions: number;
}

async function handlePullRequestOpened(payload: WebhookPayload) {
  const db = getDb();
  const installationId = payload.installation.id.toString();
  const githubRepoId = payload.repository.id.toString();
  const githubOrgId = payload.repository.owner.id.toString();

  // Find the org
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.githubOrgId, githubOrgId))
    .limit(1);

  if (!org) {
    console.log(`Organization ${githubOrgId} not found, skipping review`);
    return;
  }

  // Find the repo config
  const [repo] = await db
    .select()
    .from(repositories)
    .where(
      and(
        eq(repositories.githubRepoId, githubRepoId),
        eq(repositories.enabled, true)
      )
    )
    .limit(1);

  if (!repo) {
    console.log(`Repository ${githubRepoId} not enabled, skipping review`);
    return;
  }

  const pr = payload.pull_request;

  // Create review record
  const [review] = await db
    .insert(pullRequestReviews)
    .values({
      repositoryId: repo.id,
      prNumber: pr.number,
      prTitle: pr.title,
      prSha: pr.head.sha,
      status: "in_progress",
    })
    .returning();

  try {
    const octokit = await getInstallationOctokit(installationId);
    const owner = payload.repository.owner.login;
    const repoName = payload.repository.name;

    // Get the PR diff using REST
    const { data: files } = await octokit.request("GET /repos/{owner}/{repo}/pulls/{pull_number}/files", {
      owner,
      repo: repoName,
      pull_number: pr.number,
    }) as { data: GithubFile[] };

    // Run AI review
    const result = await reviewPullRequest(
      pr.title,
      pr.body ?? "",
      files.map((f) => ({
        filename: f.filename,
        patch: f.patch ?? "",
        additions: f.additions,
        deletions: f.deletions,
      })),
      (repo.config as Record<string, unknown>) ?? {}
    );

    // Post review to GitHub
    const reviewBody = buildReviewBody(result.summary, result.comments);

    const { data: ghReview } = await octokit.request("POST /repos/{owner}/{repo}/pulls/{pull_number}/reviews", {
      owner,
      repo: repoName,
      pull_number: pr.number,
      commit_id: pr.head.sha,
      body: reviewBody,
      event: "COMMENT",
      comments: result.comments
        .filter((c) => c.line > 0)
        .map((c) => ({
          path: c.path,
          line: c.line,
          body: formatComment(c),
        })),
    }) as { data: { id: number } };

    // Update review record
    await db
      .update(pullRequestReviews)
      .set({
        status: "completed",
        githubReviewId: ghReview.id.toString(),
        tokensUsed: result.tokensUsed,
        findings: result.comments,
        completedAt: new Date(),
      })
      .where(eq(pullRequestReviews.id, review.id));
  } catch (err) {
    console.error("Review failed:", err);
    await db
      .update(pullRequestReviews)
      .set({ status: "failed" })
      .where(eq(pullRequestReviews.id, review.id));
  }
}

function formatComment(c: { severity: string; body: string }): string {
  const icon =
    c.severity === "critical" ? "🔴" : c.severity === "warning" ? "🟡" : "ℹ️";
  return `${icon} **${c.severity.toUpperCase()}**: ${c.body}`;
}

function buildReviewBody(
  summary: string,
  comments: Array<{ severity: string }>
): string {
  const critical = comments.filter((c) => c.severity === "critical").length;
  const warnings = comments.filter((c) => c.severity === "warning").length;

  const badge =
    critical > 0
      ? "🔴 Critical issues found"
      : warnings > 0
      ? "🟡 Warnings found"
      : "✅ Looks good";

  return `## AI Code Review — ${badge}

${summary}

${critical > 0 ? `**${critical} critical issue(s)** require attention before merging.` : ""}
${warnings > 0 ? `**${warnings} warning(s)** worth reviewing.` : ""}

---
*Reviewed by [CodeSentinel AI](${process.env.NEXT_PUBLIC_APP_URL ?? ""})*`;
}
