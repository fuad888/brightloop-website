// IndexNow: https://www.indexnow.org/documentation — a single ping to the shared endpoint reaches
// every participating engine (Bing, Yandex, Seznam, ...), not just one. The key just has to be
// reachable at <siteUrl>/<key>.txt (see public/<key>.txt); it is not a secret.
export const INDEXNOW_KEY = "cb2f94dbb9f75c7b82f53aaafe47dbe6";

export async function submitIndexNow(siteUrl: string, urls: string[]): Promise<void> {
  if (!urls.length) return;
  const host = new URL(siteUrl).host;
  try {
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${siteUrl}/${INDEXNOW_KEY}.txt`, urlList: urls }),
    });
  } catch (err) {
    // Best-effort: a dropped ping just means slightly slower discovery, never worth failing a page request over.
    console.error("IndexNow submit failed", err);
  }
}
