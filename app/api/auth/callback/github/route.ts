import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb, users } from "@/lib/db";
import { setSessionCookie } from "@/lib/auth";
import { eq } from "drizzle-orm";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const storedState = cookieStore.get("github_oauth_state")?.value;
  cookieStore.delete("github_oauth_state");

  if (!code || !state || state !== storedState) {
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_APP_URL}/login?error=invalid_state`
    );
  }

  // Exchange code for access token
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/callback/github`,
    }),
  });

  const tokenData = await tokenRes.json() as { access_token?: string; error?: string };
  if (!tokenData.access_token) {
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_APP_URL}/login?error=auth_failed`
    );
  }

  // Fetch GitHub user info
  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github.v3+json",
    },
  });
  const githubUser = await userRes.json() as {
    id: number;
    login: string;
    name?: string;
    avatar_url: string;
  };

  // Upsert user in DB
  const db = getDb();
  const existingUsers = await db
    .select()
    .from(users)
    .where(eq(users.githubId, String(githubUser.id)))
    .limit(1);

  let userId: string;
  if (existingUsers.length > 0) {
    userId = existingUsers[0].id;
    await db
      .update(users)
      .set({
        githubLogin: githubUser.login,
        githubName: githubUser.name ?? null,
        avatarUrl: githubUser.avatar_url,
        accessToken: tokenData.access_token,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  } else {
    const [newUser] = await db
      .insert(users)
      .values({
        githubId: String(githubUser.id),
        githubLogin: githubUser.login,
        githubName: githubUser.name ?? null,
        avatarUrl: githubUser.avatar_url,
        accessToken: tokenData.access_token,
      })
      .returning({ id: users.id });
    userId = newUser.id;
  }

  await setSessionCookie(userId);

  return NextResponse.redirect(`${process.env.NEXT_PUBLIC_APP_URL}/dashboard`);
}
