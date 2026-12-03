import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDialog } from "../../hooks/useDialog";
import { fetchContent, readTextPreview } from "../../utils/content";
import { previewCategory } from "../../utils/preview";
import { formatBytes, formatDate } from "../../utils/formatters";
import { handleFileDownload } from "../../utils/download";
import { Button, IconButton } from "../ui/foundations";
import { Skeleton } from "../ui/feedback";
import Icon from "../ui/Icon";
import "../../styles/file-preview.css";

// A new file mounts a fresh frame so old reads/errors never appear in its preview.
export default function FilePreviewModal({ isOpen, file, ...props }) {
  return isOpen && file ? <PreviewFrame key={`${file.id}:${file.url}`} file={file} {...props} /> : null;
}

function PreviewFrame({ file, onClose, onRefreshUrl }) {
  const dialog = useDialog(true, onClose, `Preview: ${file.name}`);
  const category = previewCategory(file.name, file.mimeType);
  const [url, setUrl] = useState(file.url);
  const [text, setText] = useState("");
  const [pdfUrl, setPdfUrl] = useState(null);
  const [pending, setPending] = useState(category !== "unsupported");
  const [error, setError] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const refreshed = useRef(false);
  const mounted = useRef(false);
  const mediaCheck = useRef(null);
  const refresh = useRef(onRefreshUrl);
  useEffect(() => { refresh.current = onRefreshUrl; }, [onRefreshUrl]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; mediaCheck.current?.abort(); };
  }, []);

  useEffect(() => {
    if (category !== "text") return;
    const controller = new AbortController();
    readTextPreview(url, { signal: controller.signal, ...(refresh.current ? { refreshUrl: () => refresh.current() } : {}) })
      .then((value) => { if (!controller.signal.aborted) setText(value); })
      .catch((reason) => { if (!controller.signal.aborted) setError(reason.message || "Unable to read this file."); })
      .finally(() => { if (!controller.signal.aborted) setPending(false); });
    return () => controller.abort();
  }, [url, category, attempt]);

  useEffect(() => {
    if (category !== "pdf") return;
    const controller = new AbortController();
    // iframe load also fires for HTTP errors; validate the ticket before embedding.
    fetchContent(url, { method: "HEAD", signal: controller.signal, ...(refresh.current ? { refreshUrl: () => refresh.current() } : {}) })
      .then((result) => { if (!controller.signal.aborted) setPdfUrl(result.url); })
      .catch((reason) => { if (!controller.signal.aborted) { setError(reason.message || "This PDF is unavailable."); setPending(false); } });
    return () => controller.abort();
  }, [url, category, attempt]);

  const failMedia = useCallback(async () => {
    // Attempt one ticket refresh per user retry, never an endless failing-media loop.
    if (refreshed.current) { setPending(false); setError("This preview is unavailable. Try again or download the file."); return; }
    refreshed.current = true;
    mediaCheck.current?.abort();
    const controller = new AbortController();
    mediaCheck.current = controller;
    try {
      const result = await fetchContent(url, { method: "HEAD", signal: controller.signal, ...(refresh.current ? { refreshUrl: () => refresh.current() } : {}) });
      if (controller.signal.aborted) return;
      if (result.url !== url) { setUrl(result.url); return; }
      setError("Your browser could not preview this format. You can still download it.");
    } catch (reason) {
      if (controller.signal.aborted) return;
      setError(reason.message || "This file is unavailable or access has changed.");
    }
    setPending(false);
  }, [url]);

  const retry = () => {
    mediaCheck.current?.abort(); refreshed.current = false;
    setError(""); setPending(true); setPdfUrl(null); setAttempt((value) => value + 1);
  };
  const download = async () => {
    if (downloading) return;
    setDownloading(true); setDownloadError("");
    try { await handleFileDownload(url, file.name, { refreshUrl: onRefreshUrl }); }
    catch (reason) { if (mounted.current) setDownloadError(reason.message || "Unable to start download."); }
    finally { if (mounted.current) setDownloading(false); }
  };
  const loaded = () => { setPending(false); };
  const mediaKey = `${url}:${attempt}`;
  return createPortal(
    <div data-dialog-root className="vd-design vd-preview-root">
      <div className="vd-preview-backdrop" onClick={onClose} />
      <section {...dialog} className="vd-surface vd-preview" data-surface="charcoal">
        <header className="vd-preview__header">
          <Icon name="document" size={24} />
          <div className="vd-preview__title"><h2 title={file.name}>{file.name}</h2><p>{formatBytes(file.size)} · {formatDate(file.updatedAt || file.createdAt)}</p></div>
          <Button variant="secondary" icon="download" loading={downloading} onClick={download}>Download</Button>
          <IconButton label="Close preview" icon="close" onClick={onClose} />
        </header>
        {downloadError && <p className="vd-preview__error" role="alert">{downloadError}</p>}
        <div className="vd-preview__body" aria-busy={pending}>
          {pending && !error && <div className="vd-preview__loading"><Skeleton label="Loading file preview" lines={3} /></div>}
          {error ? <div className="vd-preview__fallback" role="alert"><Icon name="warning" size={32} /><h3>Preview unavailable</h3><p>{error}</p><Button variant="secondary" onClick={retry}>Try again</Button></div>
            : category === "image" ? <img key={mediaKey} src={url} alt={file.name} onLoad={loaded} onError={failMedia} className="vd-preview__image" />
            : category === "video" ? <video key={mediaKey} src={url} controls preload="metadata" onLoadedMetadata={loaded} onError={failMedia} className="vd-preview__video" />
            : category === "audio" ? <div className="vd-preview__audio"><Icon name="document" size={48} /><h3>{file.name}</h3><audio key={mediaKey} src={url} controls preload="metadata" onLoadedMetadata={loaded} onError={failMedia} /></div>
            : category === "pdf" ? <div className="vd-preview__pdf">{pdfUrl && <iframe key={`${pdfUrl}:${attempt}`} src={pdfUrl} title={file.name} onLoad={loaded} onError={failMedia} />}<p>PDF not showing? Use Download to open it on your device.</p></div>
            : category === "text" ? !pending && <pre className="vd-preview__text">{text || "This file is empty."}</pre>
            : <div className="vd-preview__fallback"><Icon name="document" size={48} /><h3>Open this file on your device</h3><p>A browser preview is not available for this format. Download the file to view it.</p><Button icon="download" loading={downloading} onClick={download}>Download file</Button></div>}
        </div>
        <footer className="vd-preview__footer"><span>File preview</span><span>Esc to close</span></footer>
      </section>
    </div>, document.body,
  );
}
