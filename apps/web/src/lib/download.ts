/** Store links for the volunteer download page. They come from environment variables, so no link is ever made up:
 *  until the app is published and the links are set in Vercel, the page says it is coming soon. */
export type StoreLinks = { ios: string | null; android: string | null };

function storeUrl(value: string | undefined, host: string): string | null {
  if (!value) return null;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'https:' && u.hostname === host ? u.toString() : null;
  } catch {
    return null;
  }
}

export function storeLinks(env: Record<string, string | undefined> = process.env): StoreLinks {
  return { ios: storeUrl(env.APP_STORE_URL, 'apps.apple.com'), android: storeUrl(env.PLAY_STORE_URL, 'play.google.com') };
}
