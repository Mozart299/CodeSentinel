import { NextRequest, NextResponse } from "next/server";
import { getGithubApp } from "@/lib/github/app";
import { getDb, organizations, repositories } from "@/lib/db";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const installationId = searchParams.get("installation_id");
  const setupAction = searchParams.get("setup_action");

  if (!installationId || setupAction !== "install") {
    return NextResponse.redirect(new URL("/dashboard?error=install_failed", req.url));
  }

  try {
    const app = getGithubApp();
    const octokit = await app.getInstallationOctokit(parseInt(installationId));

    // Get installation info
    const { data: installation } = await octokit.request("GET /app/installations/{installation_id}", {
      installation_id: parseInt(installationId),
    });

    const db = getDb();
    const account = installation.account as { id?: number; login?: string; name?: string } | null;
    const githubOrgId = account?.id?.toString() ?? "";
    const githubOrgName = account?.login ?? account?.name ?? "";

    // Upsert organization
    const [org] = await db
      .insert(organizations)
      .values({
        githubOrgId,
        githubOrgName,
        installationId,
        plan: "free",
      })
      .onConflictDoUpdate({
        target: organizations.githubOrgId,
        set: { installationId, githubOrgName, updatedAt: new Date() },
      })
      .returning();

    // Sync repositories
    const { data: repos } = await octokit.request("GET /installation/repositories");
    for (const repo of repos.repositories) {
      await db
        .insert(repositories)
        .values({
          organizationId: org.id,
          githubRepoId: repo.id.toString(),
          githubRepoName: repo.name,
          fullName: repo.full_name,
          enabled: true,
        })
        .onConflictDoUpdate({
          target: repositories.githubRepoId,
          set: { enabled: true, fullName: repo.full_name },
        });
    }

    return NextResponse.redirect(new URL("/dashboard?installed=true", req.url));
  } catch (err) {
    console.error("GitHub callback error:", err);
    return NextResponse.redirect(new URL("/dashboard?error=install_failed", req.url));
  }
}
