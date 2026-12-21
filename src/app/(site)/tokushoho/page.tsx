import type { ReactNode } from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { legal } from "@/content/legal";
import { formatPrice } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { LegalPage, Ph } from "@/components/legal/LegalPage";

export const metadata = pageMetadata({
  title: "特定商取引法に基づく表記 (Commercial Disclosure)",
  description: "特定商取引法に基づく表記 — Legal disclosure under Japan’s Act on Specified Commercial Transactions.",
  path: "/tokushoho",
});

const DISCLOSE_JA = "請求があった場合に遅滞なく開示します";
const DISCLOSE_EN = "Will be disclosed without delay upon request";

/** Address and phone may be withheld until requested (as the law allows), unless filled in. */
const orDisclose = (v: string, fallback: string) => (v.startsWith("[") ? fallback : v);

function Table({ rows, caption }: { rows: [string, ReactNode][]; caption: string }) {
  return (
    <div className="mt-6 overflow-hidden rounded-lg border border-border">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <tbody className="divide-y divide-border">
          {rows.map(([k, v]) => (
            <tr key={k} className="flex flex-col sm:table-row">
              <th scope="row" className="bg-surface px-4 pb-1 pt-4 align-top font-medium text-fg sm:w-56 sm:py-4">
                {k}
              </th>
              <td className="px-4 pb-4 pt-1 align-top sm:py-4">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function TokushohoPage() {
  const single = formatPrice(siteConfig.pricing.singleDefault);
  const lifetime = formatPrice(siteConfig.pricing.lifetime);
  const mail = <a href={`mailto:${legal.email}`}>{legal.email}</a>;

  const ja: [string, ReactNode][] = [
    ["販売業者", <Ph key="c">{legal.company}</Ph>],
    ["運営統括責任者", <Ph key="r">{legal.representative}</Ph>],
    ["所在地", orDisclose(legal.address, DISCLOSE_JA)],
    ["電話番号", orDisclose(legal.phone, DISCLOSE_JA)],
    ["メールアドレス", mail],
    ["販売価格", <>各商品ページに表示（単品プロンプト {single}〜、Lifetime {lifetime}）。表示価格は税込です。</>],
    ["商品代金以外の必要料金", "なし（インターネット接続に必要な通信料はお客様のご負担となります）"],
    ["支払方法", "クレジットカード（Stripe による決済）"],
    ["支払時期", "ご注文時に即時決済されます"],
    ["商品の引渡時期", "決済完了後、ただちにアカウント上でご利用いただけます"],
    [
      "返品・キャンセル",
      <>
        デジタルコンテンツの性質上、購入後の返品・キャンセルはお受けしておりません。ただし、二重請求の場合、または商品が説明どおりに機能しない場合は、購入日から{legal.refundWindowDays}日以内にご連絡いただければ返金いたします（返金時はアクセス権が失効します）。詳しくは<Link href="/refunds">返金ポリシー</Link>をご覧ください。
      </>,
    ],
    ["動作環境", "Claude Code、Cursor などのAIコーディングツール、および最新のウェブブラウザ"],
  ];

  const en: [string, ReactNode][] = [
    ["Seller", <Ph key="c">{legal.company}</Ph>],
    ["Representative", <Ph key="r">{legal.representative}</Ph>],
    ["Address", orDisclose(legal.address, DISCLOSE_EN)],
    ["Phone", orDisclose(legal.phone, DISCLOSE_EN)],
    ["Email", mail],
    ["Price", <>Shown on each product page (single prompts from {single}, Lifetime {lifetime}). Prices include applicable taxes.</>],
    ["Additional fees", "None (internet connection costs are borne by the customer)"],
    ["Payment method", "Credit card (processed by Stripe)"],
    ["Payment timing", "Charged immediately when you order"],
    ["Delivery", "Available in your account immediately after payment"],
    [
      "Returns & cancellations",
      <>
        Due to the nature of digital content, purchases can’t be returned or cancelled. We refund duplicate charges, or
        a prompt that doesn’t work as described, if you contact us within {legal.refundWindowDays} days (access is
        removed on refund). See the <Link href="/refunds">refund policy</Link>.
      </>,
    ],
    ["System requirements", "An AI coding tool such as Claude Code or Cursor, and a modern web browser"],
  ];

  return (
    <LegalPage current="/tokushoho" title="特定商取引法に基づく表記" lang="ja">
      <Table rows={ja} caption="特定商取引法に基づく表記" />
      <section lang="en" aria-labelledby="en-heading">
        <h2 id="en-heading">Commercial disclosure (English)</h2>
        <p>Legal disclosure under Japan’s Act on Specified Commercial Transactions.</p>
        <Table rows={en} caption="Commercial disclosure" />
      </section>
    </LegalPage>
  );
}
