import Link from "next/link";

export const metadata = { title: "분류 기준과 개인정보 안내 · 리뷰 지킴이" };

export default function Guide() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8 leading-relaxed text-slate-900">
      <h1 className="mb-6 text-2xl font-bold">분류 기준과 개인정보 안내</h1>

      <h2 className="mb-2 text-lg font-bold">분류 기준</h2>
      <ul className="mb-6 list-disc space-y-1 pl-5">
        <li>
          <strong>신고 검토</strong>: 욕설·혐오 표현, 개인정보 노출, 광고·도배, 가게와 무관한 내용일 때만이에요.
        </li>
        <li>
          <strong>정당한 불만</strong>: “맛없어요”, “늦었어요”, “양이 적어요”처럼 손님의 경험에서 나온 불만이에요. 신고하지 않고 사과와 개선 답글을 추천해요.
        </li>
        <li>
          <strong>애매함</strong>: 기준에 확신이 없을 때예요. 리뷰가 사실과 다른 것 같아도 글만으로는 알 수 없어서, 주문 내역 같은 증거로 먼저 확인해 주세요.
        </li>
        <li>
          <strong>칭찬</strong>: 감사 답글 초안을 만들어요.
        </li>
      </ul>
      <p className="mb-8">
        리뷰 지킴이는 리뷰를 대신 지우거나 신고하지 않아요. 플랫폼에 올리고 신고하는 일은 모두 사장님이 직접 해요.
      </p>

      <h2 className="mb-2 text-lg font-bold">개인정보 안내</h2>
      <ul className="mb-8 list-disc space-y-1 pl-5">
        <li>붙여넣은 리뷰는 분석에만 쓰고, 이 서비스에 저장하지 않아요.</li>
        <li>
          분석을 위해 리뷰 내용을 해외에 있는 AI 서버(Anthropic, 미국)로 보내 처리해요.
        </li>
        <li>리뷰에 손님의 이름이나 연락처가 있다면 지우고 붙여넣어 주세요.</li>
      </ul>

      <Link href="/" className="underline">
        ← 처음으로
      </Link>
    </main>
  );
}
