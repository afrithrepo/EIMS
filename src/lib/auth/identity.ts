/** Internal Supabase Auth identity for a user. Real emails are not globally unique across tenants, so auth uses this. */
export const authEmailFor = (userId: string) => `${userId}@${process.env.AUTH_EMAIL_DOMAIN}`;

/** Reserved institution code for Media Hive staff. Institutions may not register it (enforced at creation in M2). */
export const PLATFORM_CODE = "platform";
