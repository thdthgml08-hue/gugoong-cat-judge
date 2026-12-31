"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BUSINESS_TYPES,
  CATEGORY_LABEL,
  MAX_REVIEWS,
  MAX_REVIEW_CHARS,
  splitReviews,
  type Category,
  type ReviewResult,
} from "@/lib/schema";

const BADGE_STYLE: Record<Category, string> = {
  complaint: "bg-amber-100 text-amber-900",
  praise: "bg-emerald-100 text-emerald-900",
  report: "bg-rose-100 text-rose-900",
  unclear: "bg-slate-200 text-slate-800",
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="shrink-0 rounded-md border border-slate-300 px-3 py-1 text-sm hover:bg-slate-100"
    >
      {copied ? "복사됨" : "복사"}
    </button>
  );
}

function ResultCard({ result, index }: { result: ReviewResult; index: number }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm text-slate-500">리뷰 {index + 1}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${BADGE_STYLE[result.category]}`}>
          {CATEGORY_LABEL[result.category]}
        </span>
      </div>
      <blockquote className="mb-3 whitespace-pre-wrap border-l-4 border-slate-200 pl-3 text-slate-700">
        {result.review}
      </blockquote>
      <p className="mb-4 text-sm text-slate-600">
        <strong className="text-slate-800">분류 이유: </strong>
        {result.reason}
      </p>

      <section className="mb-2">
        <div className="mb-1 flex items-center justify-between gap-2">
          <h3 className="font-semibold">답글 초안</h3>
          <CopyButton text={result.reply} />
        </div>
        <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-slate-800">{result.reply}</p>
      </section>

      {result.report && (
        <section className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3">
          <h3 className="mb-1 font-semibold text-rose-900">신고 검토</h3>
          <p className="text-sm">
            <strong>신고 사유: </strong>
            {result.report.reason}
          </p>
          <p className="mb-2 text-sm">
            <strong>근거 문장: </strong>“{result.report.evidence}”
          </p>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">신고서 초안</span>
            <CopyButton text={result.report.draft} />
          </div>
          <p className="whitespace-pre-wrap rounded bg-white p-2 text-sm">{result.report.draft}</p>
          <p className="mt-2 text-sm text-rose-900">
            신고는 플랫폼에서 사장님이 직접 눌러 주세요. 정말 기준에 맞는지 한 번 더 확인해 주세요.
          </p>
        </section>
      )}
    </article>
  );
}

export default function Home() {
  const [businessType, setBusinessType] = useState<string>(BUSINESS_TYPES[0]);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ReviewResult[]>([]);

  const reviews = splitReviews(text);
  const tooMany = reviews.length > MAX_REVIEWS;
  const tooLong = reviews.some((r) => r.length > MAX_REVIEW_CHARS);

  async function analyze() {
    setLoading(true);
    setError(null);
    setResults([]);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessType, reviews }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.results) {
        setError(data?.error ?? "분석에 실패했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      setResults(data.results);
    } catch {
      setError("인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 text-slate-900">
      <header className="mb-6">
        <h1 className="text-2xl font-bold">리뷰 지킴이</h1>
        <p className="mt-1 text-slate-600">
          가게 리뷰를 붙여넣으면 AI가 분류하고 답글 초안을 써 드려요.
        </p>
        <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-900">
          AI는 초안만 만들어요. 신고와 답글 등록은 사장님이 직접 해요.
        </p>
      </header>

      <section className="mb-6 space-y-4">
        <label className="block">
          <span className="mb-1 block font-semibold">가게 업종</span>
          <select
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white p-2"
          >
            {BUSINESS_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block font-semibold">리뷰 붙여넣기</span>
          <span className="mb-2 block text-sm text-slate-500">
            리뷰가 여러 개면 빈 줄로 구분해 주세요. (최대 {MAX_REVIEWS}개, 리뷰당 {MAX_REVIEW_CHARS.toLocaleString()}자)
          </span>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder={"음식이 식어서 왔어요. 아쉽네요.\n\n사장님 친절하시고 맛있어요!"}
            className="w-full rounded-lg border border-slate-300 bg-white p-3"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={analyze}
            disabled={loading || reviews.length === 0 || tooMany || tooLong}
            className="rounded-lg bg-slate-900 px-5 py-2.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "분석 중…" : `분석하기${reviews.length ? ` (${reviews.length}개)` : ""}`}
          </button>
          {tooMany && <span className="text-sm text-rose-700">리뷰는 최대 {MAX_REVIEWS}개까지예요.</span>}
          {tooLong && <span className="text-sm text-rose-700">{MAX_REVIEW_CHARS.toLocaleString()}자가 넘는 리뷰가 있어요.</span>}
        </div>
        {error && <p className="rounded-lg bg-rose-50 p-3 text-rose-800">{error}</p>}
      </section>

      {results.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">분석 결과</h2>
          {results.map((r, i) => (
            <ResultCard key={i} result={r} index={i} />
          ))}
        </section>
      )}

      <footer className="mt-10 border-t border-slate-200 pt-4 text-sm text-slate-500">
        <Link href="/guide" className="underline">
          분류 기준과 개인정보 안내
        </Link>
      </footer>
    </main>
  );
}
