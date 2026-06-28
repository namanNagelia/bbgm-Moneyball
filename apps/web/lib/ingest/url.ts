export function normalizeDropboxUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }

  const isDropbox =
    parsed.hostname === "www.dropbox.com" ||
    parsed.hostname === "dropbox.com";

  if (!isDropbox) return url;

  parsed.searchParams.delete("dl");
  parsed.searchParams.delete("raw");
  parsed.searchParams.set("dl", "1");

  return parsed.toString();
}
