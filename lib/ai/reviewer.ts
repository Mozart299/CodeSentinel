import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export interface FileChange {
  filename: string;
  patch: string;
  additions: number;
  deletions: number;
}

export interface ReviewComment {
  path: string;
  line: number;
  body: string;
  severity: "critical" | "warning" | "info";
}

export interface ReviewResult {
  summary: string;
  comments: ReviewComment[];
  tokensUsed: number;
}

const SYSTEM_PROMPT = `You are an expert code reviewer with deep expertise in security (OWASP Top 10, secrets detection, CVE awareness), performance, and code quality. You review pull request diffs.

Your review style:
- Be specific and actionable — cite exact lines
- Prioritize: security issues > bugs > performance > style
- Flag: hardcoded secrets, SQL injection, XSS, auth bypass, unsafe deserialization, sensitive data exposure
- Keep comments concise (2-4 sentences max per comment)
- Don't nitpick style unless it's a real readability issue

Output JSON with this shape:
{
  "summary": "1-3 sentence overall assessment",
  "comments": [
    {
      "path": "filename.ts",
      "line": 42,
      "body": "Comment text",
      "severity": "critical" | "warning" | "info"
    }
  ]
}`;

export async function reviewPullRequest(
  prTitle: string,
  prDescription: string,
  files: FileChange[],
  config: Record<string, unknown> = {}
): Promise<ReviewResult> {
  const focusAreas: string[] = [];
  if (config.checkSecrets) focusAreas.push("hardcoded secrets and API keys");
  if (config.checkOwasp) focusAreas.push("OWASP Top 10 vulnerabilities");
  if (config.securityFocus) focusAreas.push("authentication and authorization issues");

  const focusLine = focusAreas.length > 0
    ? `\nPay special attention to: ${focusAreas.join(", ")}.`
    : "";

  const diffContent = files
    .filter((f) => f.patch)
    .map((f) => `## File: ${f.filename}\n\`\`\`diff\n${f.patch}\n\`\`\``)
    .join("\n\n");

  const userPrompt = `PR Title: ${prTitle}
PR Description: ${prDescription || "(none)"}
${focusLine}

Files changed:
${diffContent}`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userPrompt }],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "{}";

  let parsed: { summary: string; comments: ReviewComment[] };
  try {
    // Extract JSON from potential markdown code block
    const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, text];
    parsed = JSON.parse(jsonMatch[1] ?? text);
  } catch {
    parsed = { summary: text, comments: [] };
  }

  return {
    summary: parsed.summary ?? "",
    comments: parsed.comments ?? [],
    tokensUsed: response.usage.input_tokens + response.usage.output_tokens,
  };
}
