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

  const payload = JSON.parse(body) as WebhookPayload;

  if (event === "pull_request" && payload.action === "opened") {
    // Fire and forget — don't block the webhook response
    void handlePullRequestOpened(payload).catch(console.error);
  }

  return NextResponse.json({ ok: true });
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
