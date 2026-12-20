import { siteConfig, ZERO_DECIMAL_CURRENCIES, type Currency } from "@/config/site";

/** Format an amount given in the currency's smallest unit. */
export function formatPrice(amount: number, currency: Currency = siteConfig.currency) {
  const major = ZERO_DECIMAL_CURRENCIES.has(currency) ? amount : amount / 100;
  return new Intl.NumberFormat(currency === "jpy" ? "ja-JP" : "en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: 0,
    maximumFractionDigits: ZERO_DECIMAL_CURRENCIES.has(currency) ? 0 : 2,
  }).format(major);
}

export function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(iso),
  );
}
