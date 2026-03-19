# CodeSentinel — AI PR Code Review

Automated AI-powered pull request reviews with a security-first focus. Detects OWASP vulnerabilities, secrets, and code quality issues inline on every PR.

## Tech Stack

- **Frontend**: Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **AI**: Claude API (`claude-sonnet-4-6`) via Anthropic SDK
- **Database**: PostgreSQL via Drizzle ORM
- **Payments**: Stripe
- **GitHub Integration**: GitHub App (webhooks + Octokit)
- **Hosting**: Vercel (app) + Railway (PostgreSQL)

## Architecture

```
GitHub PR opened
    ↓
GitHub App webhook → /api/github/webhook
    ↓
Pull diff fetched via Octokit
    ↓
Claude AI review (security + quality)
    ↓
Inline review comments posted to PR
```

## Local Development

### Prerequisites

- Node.js 20+
- PostgreSQL (local or Docker)
- GitHub App credentials
- Anthropic API key

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```

3. Fill in `.env.local` with your credentials (see `.env.example`)

4. Push database schema:
   ```bash
   npm run db:push
   ```

5. Run dev server:
   ```bash
   npm run dev
   ```

6. Forward GitHub webhooks locally (requires [smee.io](https://smee.io) or ngrok):
   ```bash
   npx smee -u https://smee.io/YOUR_CHANNEL -t http://localhost:3000/api/github/webhook
   ```

## GitHub App Setup

1. Go to GitHub Developer Settings → GitHub Apps → New GitHub App
2. Set webhook URL: `https://your-domain.com/api/github/webhook`
3. Set callback URL: `https://your-domain.com/api/github/callback`
4. Permissions required:
   - Pull requests: Read & Write
   - Contents: Read
5. Subscribe to events: `pull_request`
6. Generate a private key and add to `.env.local`

## Deployment

### Vercel (App)

```bash
vercel --prod
```

Set all env vars from `.env.example` in Vercel project settings.

### Railway (Database)

1. Create a new Railway project
2. Add PostgreSQL service
3. Copy `DATABASE_URL` to Vercel env vars
4. Run migrations: `npm run db:push`

### CI/CD

GitHub Actions pipelines in `.github/workflows/`:
- **ci.yml**: Lint, type-check, and test on every PR
- **deploy.yml**: Run migrations and deploy to Vercel on push to `main`

Required GitHub secrets:
- `DATABASE_URL`, `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
- `GH_APP_ID`, `GH_APP_PRIVATE_KEY`, `GH_WEBHOOK_SECRET`
- `ANTHROPIC_API_KEY`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRO_PRICE_ID`
- `NEXT_PUBLIC_APP_URL`

## Pricing

| Plan | Price | Reviews/month |
|------|-------|---------------|
| Free | $0 | 50 |
| Pro  | $29/seat/mo | Unlimited |

## Database Schema

- `organizations` — GitHub orgs with installed app + Stripe subscription
- `repositories` — enabled repos with per-repo config
- `pull_request_reviews` — review history, findings, token usage
