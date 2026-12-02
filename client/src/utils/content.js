import { filesApi } from "../api/files.api";

export async function refreshPrivateUrl(url) {
  const match = new URL(url, window.location.origin).pathname.match(/\/files\/([^/]+)\/content$/);
  if (!match) return null;
  const response = await filesApi.getById(decodeURIComponent(match[1]));
  return response.data.data.file.url;
}

export async function fetchContent(url, { refreshUrl, ...options } = {}) {
  let response = await fetch(url, options);
  if (response.status === 401 || response.status === 403) {
    await response.body?.cancel();
    const fresh = await (refreshUrl ? refreshUrl() : refreshPrivateUrl(url));
    if (fresh) { url = fresh; response = await fetch(url, options); }
  }
  if (!response.ok) { await response.body?.cancel(); throw new Error("File is unavailable or access has expired. Please retry."); }
  return { response, url };
}

export async function readTextPreview(url, { signal, refreshUrl, maxBytes = 10_000 } = {}) {
  const { response } = await fetchContent(url, { signal, refreshUrl, headers: { Range: `bytes=0-${maxBytes - 1}` } });
  if (!response.body) throw new Error("Text preview is unavailable");
  const reader = response.body.getReader();
  const decoder = new TextDecoder(); let text = "", bytes = 0;
  try {
    while (bytes < maxBytes) {
      const { value, done } = await reader.read();
      if (done) break;
      const take = value.subarray(0, maxBytes - bytes);
      text += decoder.decode(take, { stream: true }); bytes += take.byteLength;
    }
    // Avoid replacing a multibyte character clipped at the byte boundary.
    if (bytes < maxBytes) text += decoder.decode();
    return text + (bytes === maxBytes ? "\n[Preview limited to 10 KB. Download to read the complete file.]" : "");
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}
