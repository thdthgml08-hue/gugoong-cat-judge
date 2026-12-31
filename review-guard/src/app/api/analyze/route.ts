import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AnalysisSchema, RequestSchema } from "@/lib/schema";
import { SYSTEM_PROMPT, buildUserMessage } from "@/lib/prompt";
import { checkRateLimit } from "@/lib/rate-limit";

// API 키는 서버에서만 읽는다 (.env.local 의 ANTHROPIC_API_KEY).
const client = new Anthropic();

function fail(status: number, message: string) {
  return Response.json({ error: message }, { status });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail(400, "요청 형식이 올바르지 않아요.");
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return fail(400, "리뷰는 한 번에 최대 20개, 리뷰당 1,000자까지 넣을 수 있어요.");
  }
  const { businessType, reviews } = parsed.data;

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const limit = checkRateLimit(ip);
  if (!limit.ok) {
    return fail(429, "오늘 무료 분석 횟수를 다 썼어요. 내일 다시 이용해 주세요.");
  }

  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      // 안전 분류기가 거절하면 서버에서 다른 모델로 한 번 더 시도한다.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: betaZodOutputFormat(AnalysisSchema),
      },
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildUserMessage(businessType, reviews) }],
    });

    if (response.stop_reason === "refusal") {
      return fail(422, "이 리뷰는 AI가 분석할 수 없었어요. 내용을 확인하고 다시 시도해 주세요.");
    }
    const output = response.parsed_output;
    if (!output || output.results.length === 0) {
      return fail(502, "AI 답변을 읽지 못했어요. 잠시 후 다시 시도해 주세요.");
    }

    // 신고 검토가 아닌데 신고서가 붙어 오면 지운다 (규칙을 코드에서 한 번 더 지킨다).
    const results = output.results.map((r) =>
      r.category === "report" ? r : { ...r, report: null },
    );
    return Response.json({ results, remaining: limit.remaining });
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) {
      return fail(503, "지금 이용자가 많아요. 잠시 후 다시 시도해 주세요.");
    }
    if (error instanceof Anthropic.APIError) {
      console.error("Anthropic API error", error.status);
      return fail(502, "AI 서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.");
    }
    if (error instanceof Anthropic.CredentialsError) {
      // API 키가 설정되지 않은 경우다. 자세한 내용은 서버 로그에만 남긴다.
      console.error("Anthropic credentials missing");
      return fail(500, "서버 설정에 문제가 있어요. 운영자에게 알려 주세요.");
    }
    console.error("Unexpected error", error);
    return fail(500, "알 수 없는 문제가 생겼어요. 잠시 후 다시 시도해 주세요.");
  }
}
