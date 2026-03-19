import Link from "next/link";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="text-2xl font-semibold tracking-tight">
            <span className="text-white">Code</span>
            <span className="text-indigo-400">Sentinel</span>
          </Link>
          <p className="text-sm text-zinc-400 mt-2">
            AI-powered security code review
          </p>
        </div>

        {/* Card */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-8">
          <h1 className="text-lg font-semibold mb-1 text-center">Sign in</h1>
          <p className="text-sm text-zinc-400 text-center mb-6">
            Connect your GitHub account to get started
          </p>

          <a
            href="/api/auth/github"
            className="flex items-center justify-center gap-3 w-full bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white font-medium px-4 py-3 rounded-lg transition-colors"
          >
            <GitHubIcon />
            Continue with GitHub
          </a>

          <ErrorMessage searchParams={searchParams} />

          <p className="text-xs text-zinc-500 text-center mt-6">
            By signing in, you agree to our{" "}
            <span className="text-zinc-400">Terms of Service</span> and{" "}
            <span className="text-zinc-400">Privacy Policy</span>.
          </p>
        </div>

        <p className="text-center text-xs text-zinc-600 mt-6">
          <Link href="/" className="hover:text-zinc-400 transition-colors">
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}

async function ErrorMessage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  if (!params.error) return null;

  const messages: Record<string, string> = {
    invalid_state: "Authentication failed. Please try again.",
    auth_failed: "GitHub login failed. Please try again.",
  };

  return (
    <div className="mt-4 text-sm text-red-400 bg-red-950/30 border border-red-800 rounded-lg px-3 py-2 text-center">
      {messages[params.error] ?? "Something went wrong. Please try again."}
    </div>
  );
}

function GitHubIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
    </svg>
  );
}
