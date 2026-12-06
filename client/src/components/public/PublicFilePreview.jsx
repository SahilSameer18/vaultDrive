import { useEffect, useRef, useState } from "react";
import { fetchContent, readTextPreview } from "../../utils/content";
import { previewCategory } from "../../utils/preview";
import { Button } from "../ui/foundations";
import { Skeleton } from "../ui/feedback";
import Icon from "../ui/Icon";

export default function PublicFilePreview({ file, url, refreshUrl }) {
  const kind = previewCategory(file.name, file.mimeType);
  const [text, setText] = useState("");
  const [pdfUrl, setPdfUrl] = useState("");
  const [pending, setPending] = useState(kind !== "unsupported");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const mediaRequest = useRef(null);
  const failedMedia = useRef(false);
  const refresh = useRef(refreshUrl);
  useEffect(() => { refresh.current = refreshUrl; }, [refreshUrl]);
  useEffect(() => () => mediaRequest.current?.abort(), []);

  useEffect(() => {
    if (kind !== "text" && kind !== "pdf") return;
    const controller = new AbortController();
    const options = { signal: controller.signal, refreshUrl: () => refresh.current() };
    const work = kind === "text" ? readTextPreview(url, options) : fetchContent(url, { ...options, method: "HEAD" });
    work.then(result => {
      if (controller.signal.aborted) return;
      if (kind === "text") { setText(result); setPending(false); }
      else setPdfUrl(result.url);
    }).catch(async reason => {
      if (controller.signal.aborted) return;
      if ([401, 403, 404, 410].includes(reason.status)) await refresh.current();
      if (!controller.signal.aborted) { setError(reason.message || "Unable to preview this file."); setPending(false); }
    });
    return () => controller.abort();
  }, [url, kind, attempt]);

  async function mediaError() {
    if (failedMedia.current) return;
    failedMedia.current = true;
    mediaRequest.current?.abort();
    const controller = new AbortController(); mediaRequest.current = controller;
    try {
      await fetchContent(url, { method: "HEAD", signal: controller.signal, refreshUrl: () => refresh.current() });
      if (!controller.signal.aborted) setError("Your browser couldn't preview this format. You can download it instead.");
    } catch (reason) {
      if (!controller.signal.aborted && [401, 403, 404, 410].includes(reason.status)) await refresh.current();
      if (!controller.signal.aborted) setError(reason.message || "The file preview is unavailable.");
    } finally { if (!controller.signal.aborted) setPending(false); }
  }
  function retry() {
    mediaRequest.current?.abort(); failedMedia.current = false;
    setPending(true); setError(""); setPdfUrl(""); setAttempt(value => value + 1);
  }
  const mediaKey = `${url}:${attempt}`;
  return <div className="vd-surface vd-public-preview" data-surface="charcoal" aria-label="File preview" aria-busy={pending}>
    {pending && !error && <div className="vd-public-preview__loading"><Skeleton label="Loading preview" lines={3} /></div>}
    {error ? <div className="vd-public-preview__fallback" role="alert"><Icon name="warning" size={34} /><h2>Preview unavailable</h2><p>{error}</p><Button variant="secondary" onClick={retry}>Retry preview</Button></div>
      : kind === "image" ? <img key={mediaKey} src={url} alt={file.name} onLoad={() => setPending(false)} onError={mediaError} />
      : kind === "video" ? <video key={mediaKey} src={url} controls preload="metadata" onLoadedMetadata={() => setPending(false)} onError={mediaError} />
      : kind === "audio" ? <div className="vd-public-preview__audio"><Icon name="document" size={40} /><p>{file.name}</p><audio key={mediaKey} src={url} controls preload="metadata" onLoadedMetadata={() => setPending(false)} onError={mediaError} /></div>
      : kind === "text" ? !pending && <pre>{text || "This file is empty."}</pre>
      : kind === "pdf" ? <div className="vd-public-preview__pdf">{pdfUrl && <iframe src={pdfUrl} title={`Preview of ${file.name}`} onLoad={() => setPending(false)} onError={mediaError} />}<p>PDF not showing? Download it to open on your device.</p></div>
      : <div className="vd-public-preview__fallback"><Icon name="document" size={46} /><h2>Open this file on your device</h2><p>A browser preview is not available for this format. Use Download to open it.</p></div>}
  </div>;
}
