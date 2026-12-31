import { z } from "zod";

export const CATEGORIES = ["complaint", "praise", "report", "unclear"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  complaint: "정당한 불만",
  praise: "칭찬",
  report: "신고 검토",
  unclear: "애매함",
};

export const BUSINESS_TYPES = ["음식점", "카페", "쇼핑몰", "기타"] as const;

export const MAX_REVIEWS = 20;
export const MAX_REVIEW_CHARS = 1000;

export const ReportSchema = z.object({
  reason: z.string(),
  evidence: z.string(),
  draft: z.string(),
});

export const ResultSchema = z.object({
  review: z.string(),
  category: z.enum(CATEGORIES),
  reason: z.string(),
  reply: z.string(),
  report: ReportSchema.nullable(),
});

export const AnalysisSchema = z.object({
  results: z.array(ResultSchema),
});

export type ReviewResult = z.infer<typeof ResultSchema>;

export const RequestSchema = z.object({
  businessType: z.enum(BUSINESS_TYPES),
  reviews: z
    .array(z.string().trim().min(1).max(MAX_REVIEW_CHARS))
    .min(1)
    .max(MAX_REVIEWS),
});

/** 붙여넣은 글을 빈 줄 기준으로 리뷰 여러 개로 나눈다. */
export function splitReviews(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
}
