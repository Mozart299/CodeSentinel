import { pgTable, text, timestamp, boolean, integer, uuid, jsonb } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  githubId: text("github_id").unique().notNull(),
  githubLogin: text("github_login").notNull(),
  githubName: text("github_name"),
  avatarUrl: text("avatar_url"),
  accessToken: text("access_token").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  githubOrgId: text("github_org_id").unique().notNull(),
  githubOrgName: text("github_org_name").notNull(),
  installationId: text("installation_id").notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  plan: text("plan").notNull().default("free"), // free | pro
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const repositories = pgTable("repositories", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").references(() => organizations.id).notNull(),
  githubRepoId: text("github_repo_id").unique().notNull(),
  githubRepoName: text("github_repo_name").notNull(),
  fullName: text("full_name").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  config: jsonb("config").default({
    securityFocus: true,
    checkSecrets: true,
    checkOwasp: true,
    reviewStyle: "concise",
  }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const pullRequestReviews = pgTable("pull_request_reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  repositoryId: uuid("repository_id").references(() => repositories.id).notNull(),
  prNumber: integer("pr_number").notNull(),
  prTitle: text("pr_title").notNull(),
  prSha: text("pr_sha").notNull(),
  githubReviewId: text("github_review_id"),
  status: text("status").notNull().default("pending"), // pending | in_progress | completed | failed
  tokensUsed: integer("tokens_used"),
  findings: jsonb("findings"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});
