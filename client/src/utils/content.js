import { filesApi } from "../api/files.api";

export async function refreshPrivateUrl(url) {
  const match = new URL(url, window.location.origin).pathname.match(/\/files\/([^/]+)\/content$/);
  if (!match) return null;
  const response = await filesApi.getById(decodeURIComponent(match[1]));
  return response.data.data.file.url;
}

async function contentErrorMessage(response) {
  const fallback = response.status === 401 || response.status === 403
    ? "Access has expired or changed. Please retry."
    : response.status === 404 ? "This file is no longer available."
    : response.status >= 500 ? "File delivery is unavailable. Please retry later."
    : "Unable to open this file. Please retry.";
  if (!response.headers.get("content-type")?.includes("application/json") || !response.body) {
    await response.body?.cancel(); return fallback;
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder(); let text = "", size = 0;
  try {
    while (size < 8192) {
      const { value, done } = await reader.read(); if (done) break;
      const chunk = value.subarray(0, 8192 - size);
      size += chunk.byteLength; text += decoder.decode(chunk, { stream: true });
    }
    const message = JSON.parse(text + decoder.decode()).message;
    return typeof message === "string" && message.length <= 500 ? message : fallback;
  } catch { return fallback; }
  finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

export async function fetchContent(url, { refreshUrl, ...options } = {}) {
  let response = await fetch(url, options);
  if (response.status === 401 || response.status === 403) {
    await response.body?.cancel();
    const fresh = await (refreshUrl ? refreshUrl() : refreshPrivateUrl(url));
    if (fresh) { url = fresh; response = await fetch(url, options); }
  }
  if (!response.ok && options.method?.toUpperCase() === "HEAD") {
    // HEAD has no error body. Read at most one requested byte to obtain the API's
    // actual failure reason; cancel immediately if a server ignores that range.
    await response.body?.cancel();
    const headers = new Headers(options.headers); headers.set("Range", "bytes=0-0");
    response = await fetch(url, { ...options, method: "GET", headers });
    if (response.ok) { await response.body?.cancel(); return { response, url }; }
  }
  if (!response.ok) throw Object.assign(new Error(await contentErrorMessage(response)), { status: response.status });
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
