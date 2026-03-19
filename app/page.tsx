import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans">
      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-5 border-b border-zinc-800">
        <span className="text-lg font-semibold tracking-tight">
          <span className="text-white">Code</span>
          <span className="text-indigo-400">Sentinel</span>
        </span>
        <div className="flex items-center gap-6">
          <a href="#pricing" className="text-sm text-zinc-400 hover:text-white transition-colors">
            Pricing
          </a>
          <Link
            href="/login"
            className="text-sm bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-lg transition-colors"
          >
            Sign in with GitHub
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-4xl mx-auto px-8 pt-24 pb-20 text-center">
        <div className="inline-block text-xs font-medium bg-indigo-900/50 text-indigo-300 border border-indigo-700 rounded-full px-3 py-1 mb-6">
          Security-first AI code review
        </div>
        <h1 className="text-5xl font-bold tracking-tight leading-tight mb-6">
          Catch security bugs
          <br />
          <span className="text-indigo-400">before they ship</span>
        </h1>
        <p className="text-lg text-zinc-400 max-w-xl mx-auto mb-10 leading-relaxed">
          CodeSentinel reviews every pull request for OWASP vulnerabilities, hardcoded
          secrets, and logic bugs — automatically, before your team merges.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/login"
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-6 py-3 rounded-lg transition-colors"
          >
            Start for free — no credit card
          </Link>
          <a
            href="#how-it-works"
            className="border border-zinc-700 hover:border-zinc-500 text-zinc-300 hover:text-white font-medium px-6 py-3 rounded-lg transition-colors"
          >
            See how it works
          </a>
        </div>
      </section>

      {/* PR comment mockup */}
      <section className="max-w-2xl mx-auto px-8 pb-24">
        <div className="bg-zinc-900 border border-zinc-700 rounded-xl overflow-hidden text-sm">
          <div className="flex items-center gap-2 px-4 py-3 bg-zinc-800 border-b border-zinc-700">
            <div className="w-2 h-2 rounded-full bg-red-500" />
            <div className="w-2 h-2 rounded-full bg-yellow-500" />
            <div className="w-2 h-2 rounded-full bg-green-500" />
            <span className="ml-2 text-zinc-400 text-xs">GitHub Pull Request</span>
          </div>
          <div className="p-6">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-indigo-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                CS
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="font-semibold text-white">CodeSentinel</span>
                  <span className="text-xs text-zinc-500">just now</span>
                  <span className="text-xs bg-red-900/50 text-red-400 border border-red-700 rounded px-2 py-0.5">
                    Changes requested
                  </span>
                </div>
                <div className="text-zinc-300 mb-3">
                  <strong>🔴 Critical issues found</strong> — 2 security vulnerabilities
                  detected in this PR.
                </div>
                <div className="space-y-2 text-zinc-400 text-xs font-mono bg-zinc-950 rounded-lg p-3">
                  <div>
                    <span className="text-red-400">● auth/login.ts:47</span>
                    <span className="ml-2 text-zinc-300">SQL injection — user input concatenated directly into query string</span>
                  </div>
                  <div>
                    <span className="text-yellow-400">● config/env.ts:12</span>
                    <span className="ml-2 text-zinc-300">Potential secret exposure — API key assigned to exported variable</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="border-t border-zinc-800 py-24">
        <div className="max-w-4xl mx-auto px-8">
          <h2 className="text-3xl font-bold text-center mb-14">How it works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                step: "01",
                title: "Install the GitHub App",
                desc: "Connect CodeSentinel to your repos in one click. No code changes required.",
              },
              {
                step: "02",
                title: "Open a pull request",
                desc: "Every PR automatically triggers an AI review within seconds.",
              },
              {
                step: "03",
                title: "Get inline comments",
                desc: "Detailed findings posted directly to your PR — with severity, file, and line.",
              },
            ].map((item) => (
              <div key={item.step} className="flex flex-col gap-3">
                <span className="text-4xl font-bold text-indigo-700">{item.step}</span>
                <h3 className="font-semibold text-white">{item.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-zinc-800 py-24 bg-zinc-900/30">
        <div className="max-w-4xl mx-auto px-8">
          <h2 className="text-3xl font-bold text-center mb-14">What we check</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: "🔐", label: "OWASP Top 10 vulnerabilities" },
              { icon: "🔑", label: "Hardcoded secrets & API keys" },
              { icon: "💉", label: "SQL & command injection" },
              { icon: "🔒", label: "Auth & authorization bypass" },
              { icon: "⚠️", label: "Logic bugs & null-pointer risks" },
              { icon: "📦", label: "Unsafe deserialization" },
              { icon: "🌐", label: "XSS & CSRF vectors" },
              { icon: "🕵️", label: "Sensitive data exposure" },
            ].map((f) => (
              <div
                key={f.label}
                className="flex items-center gap-3 bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3"
              >
                <span className="text-xl">{f.icon}</span>
                <span className="text-sm text-zinc-300">{f.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-t border-zinc-800 py-24">
        <div className="max-w-3xl mx-auto px-8">
          <h2 className="text-3xl font-bold text-center mb-4">Simple pricing</h2>
          <p className="text-center text-zinc-400 mb-14">Start free, upgrade when you need more.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Free */}
            <div className="bg-zinc-900 border border-zinc-700 rounded-xl p-8">
              <h3 className="font-semibold text-lg mb-1">Free</h3>
              <div className="text-3xl font-bold mb-1">$0</div>
              <div className="text-sm text-zinc-500 mb-6">forever</div>
              <ul className="space-y-3 text-sm text-zinc-300 mb-8">
                {["1 repository", "50 reviews / month", "Security + bug checks", "GitHub comments"].map(
                  (f) => (
                    <li key={f} className="flex items-center gap-2">
                      <span className="text-green-400">✓</span> {f}
                    </li>
                  )
                )}
              </ul>
              <Link
                href="/login"
                className="block text-center border border-zinc-600 hover:border-zinc-400 text-zinc-300 hover:text-white px-4 py-2.5 rounded-lg text-sm transition-colors"
              >
                Get started
              </Link>
            </div>
            {/* Pro */}
            <div className="bg-indigo-950 border border-indigo-700 rounded-xl p-8 relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-500 text-white text-xs font-semibold px-3 py-1 rounded-full">
                Most popular
              </div>
              <h3 className="font-semibold text-lg mb-1">Pro</h3>
              <div className="text-3xl font-bold mb-1">$20</div>
              <div className="text-sm text-zinc-400 mb-6">per seat / month</div>
              <ul className="space-y-3 text-sm text-zinc-200 mb-8">
                {[
                  "Unlimited repositories",
                  "Unlimited reviews",
                  "Security + bug + style checks",
                  "Per-repo configuration",
                  "Review dashboard & analytics",
                  "Priority support",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <span className="text-green-400">✓</span> {f}
                  </li>
                ))}
              </ul>
              <Link
                href="/login"
                className="block text-center bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
              >
                Start free trial
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-zinc-800 py-10 text-center text-xs text-zinc-600">
        <span className="font-medium text-zinc-500">CodeSentinel</span> — AI-powered security code review
      </footer>
    </div>
  );
}
