// src/app/api/copilot/route.ts
import { NextRequest } from "next/server";
import { OpenAIStream, StreamingTextResponse } from "ai";
import OpenAI from "openai";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 30;

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const RequestSchema = z.object({
  mode: z.enum(["complete", "explain", "refactor", "fix", "generate", "test"]),
  code: z.string().max(8000),
  language: z.string().default("javascript"),
  instruction: z.string().optional(),
  cursorPosition: z.number().optional(),
});

const SYSTEM_PROMPTS: Record<string, string> = {
  complete: `You are an expert AI code completion engine.
Complete the code at the cursor position. Return ONLY the completion — no explanation, no markdown.
Match the existing code style, indentation, and patterns exactly.`,

  explain: `You are an expert software engineer.
Explain the provided code clearly and concisely. Structure your explanation as:
1. What it does (1-2 sentences)
2. How it works (step by step)  
3. Key concepts used
4. Potential improvements (if any)`,

  refactor: `You are a senior software engineer specializing in clean code.
Refactor the provided code to be more readable, efficient, and maintainable.
Return the refactored code with a brief comment above each change explaining why.`,

  fix: `You are an expert debugger.
Identify and fix all bugs in the provided code.
Return the fixed code. Add a comment above each fix: // FIX: <what was wrong>`,

  generate: `You are an expert software engineer.
Generate high-quality, production-ready code based on the instruction.
Include proper error handling, TypeScript types (if applicable), and brief comments.`,

  test: `You are a test-driven development expert.
Write comprehensive unit tests for the provided code.
Use the appropriate test framework for the language (Jest for JS/TS, pytest for Python).
Include edge cases, happy paths, and error scenarios.`,
};

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Check usage limits
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { subscription: true },
  });

  const plan = user?.subscription?.plan || "FREE";
  const limits = { FREE: 50, PRO: 2000, ENTERPRISE: Infinity };
  const monthlyUsage = await getMonthlyUsage(session.user.id);

  if (monthlyUsage >= limits[plan as keyof typeof limits]) {
    return Response.json(
      { error: "Monthly limit reached. Upgrade your plan.", code: "LIMIT_REACHED" },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const { mode, code, language, instruction } = RequestSchema.parse(body);

    const userMessage =
      mode === "generate"
        ? `Language: ${language}\n\nInstruction: ${instruction}`
        : `Language: ${language}\n\nCode:\n\`\`\`${language}\n${code}\n\`\`\`${instruction ? `\n\nAdditional instruction: ${instruction}` : ""}`;

    const response = await openai.chat.completions.create({
      model: plan === "ENTERPRISE" ? "gpt-4o" : "gpt-4o-mini",
      stream: true,
      temperature: mode === "complete" ? 0.1 : 0.3,
      max_tokens: mode === "complete" ? 256 : 2048,
      messages: [
        { role: "system", content: SYSTEM_PROMPTS[mode] },
        { role: "user", content: userMessage },
      ],
    });

    // Track usage async
    trackUsage(session.user.id, mode, language, code.length).catch(console.error);

    const stream = OpenAIStream(response);
    return new StreamingTextResponse(stream);
  } catch (err) {
    if (err instanceof z.ZodError) {
      return Response.json({ error: "Invalid request", details: err.errors }, { status: 400 });
    }
    throw err;
  }
}

async function getMonthlyUsage(userId: string): Promise<number> {
  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  return prisma.copilotUsage.count({
    where: { userId, createdAt: { gte: startOfMonth } },
  });
}

async function trackUsage(
  userId: string,
  mode: string,
  language: string,
  codeLength: number
): Promise<void> {
  await prisma.copilotUsage.create({
    data: { userId, mode, language, codeLength },
  });
}
