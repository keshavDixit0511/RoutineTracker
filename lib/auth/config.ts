import { z } from "zod";

const origin = z
  .url({ protocol: /^https?$/ })
  .transform((value) => new URL(value).origin);
const schema = z.object({
  url: origin,
  key: z.string().trim().min(1),
  site: origin,
});

export function configuration() {
  const result = schema.safeParse({
    url: process.env.SUPABASE_URL,
    key: process.env.SUPABASE_PUBLISHABLE_KEY,
    site: process.env.SITE_URL,
  });
  return result.success ? result.data : null;
}
export const credentials = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
});
export const displayName = z.string().trim().min(1).max(60);
