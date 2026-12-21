import { siteConfig } from "@/config/site";

/**
 * Business details used by the legal pages. Replace every [PLACEHOLDER]
 * before launch (they're highlighted on the pages until you do), and have
 * the pages reviewed by a lawyer for your jurisdiction.
 */
export const legal = {
  updated: "2026-12-21",
  company: "[COMPANY NAME]",
  representative: "[REPRESENTATIVE NAME]",
  address: "[BUSINESS ADDRESS]",
  phone: "[PHONE NUMBER]",
  email: siteConfig.supportEmail,
  jurisdiction: "[COUNTRY / STATE]",
  refundWindowDays: 14,
} as const;

export const isPlaceholder = (v: string) => /^\[.*\]$/.test(v);
