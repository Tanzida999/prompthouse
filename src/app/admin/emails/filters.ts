import { z } from "zod";

export const emailFilterSchema = z.object({
  consent: z.enum(["all", "yes"]).catch("all"),
});
export const parseEmailFilter = (sp: Record<string, string | string[] | undefined> | URLSearchParams) =>
  emailFilterSchema.parse({ consent: sp instanceof URLSearchParams ? sp.get("consent") : sp.consent });
