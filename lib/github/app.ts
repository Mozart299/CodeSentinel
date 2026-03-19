import { App } from "@octokit/app";

let githubApp: App | null = null;

export function getGithubApp(): App {
  if (!githubApp) {
    githubApp = new App({
      appId: process.env.GITHUB_APP_ID!,
      privateKey: process.env.GITHUB_APP_PRIVATE_KEY!.replace(/\\n/g, "\n"),
      webhooks: {
        secret: process.env.GITHUB_WEBHOOK_SECRET!,
      },
    });
  }
  return githubApp;
}

export async function getInstallationOctokit(installationId: string) {
  const app = getGithubApp();
  return app.getInstallationOctokit(parseInt(installationId, 10));
}
