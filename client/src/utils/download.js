import { fetchContent } from "./content";

// The browser streams attachment bytes to disk; the app never buffers a full Blob.
export async function handleFileDownload(url, fileName = "download", { refreshUrl } = {}) {
  if (!url) throw new Error("Download URL is unavailable");
  const target = new URL(url, window.location.origin);
  target.searchParams.set("action", "download");
  const checked = await fetchContent(target.href, { method: "HEAD", refreshUrl });
  const attachment = new URL(checked.url, window.location.origin);
  attachment.searchParams.set("action", "download");
  const anchor = document.createElement("a");
  anchor.href = attachment.href; anchor.download = fileName;
  anchor.referrerPolicy = "no-referrer";
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
}
