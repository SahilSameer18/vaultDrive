import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { filesApi } from "../api/files.api";
import { useLatestRequest } from "../hooks/useLatestRequest";
import { formatBytes, formatDate } from "../utils/formatters";
import { handleFileDownload } from "../utils/download";
import { publicShareContentUrl, publicShareFailure } from "../utils/publicShare";
import { Button } from "../components/ui/foundations";
import { Skeleton } from "../components/ui/feedback";
import Icon from "../components/ui/Icon";
import PublicLayout from "../components/public/PublicLayout";
import PublicFilePreview from "../components/public/PublicFilePreview";
import FilePreviewModal from "../components/file/FilePreviewModal";
import "../styles/public-share.css";

export default function PublicSharePage() {
  const { shareToken } = useParams();
  // A token change must never display the previous file or retain its preview.
  return <SharedFile key={shareToken} token={shareToken} />;
}

function SharedFile({ token }) {
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const mounted = useRef(false);
  const downloadLock = useRef(false);
  const { run, cancel, loading, error } = useLatestRequest();
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const fetchMetadata = useCallback(async () => {
    const response = await run(async signal => {
      try {
        const result = await filesApi.getByShareToken(token, { signal });
        if (typeof result.data?.data?.file?.name !== "string") throw new Error("File details are unavailable.");
        publicShareContentUrl(result.data.data.contentUrl, token);
        return result;
      } catch (reason) {
        if (!signal.aborted) { setStatus(reason.response?.status || 0); setFile(null); setUrl(""); setPreviewOpen(false); }
        throw reason;
      }
    }, result => {
      setFile(result.data.data.file);
      setUrl(publicShareContentUrl(result.data.data.contentUrl, token));
      setStatus(0);
    });
    return response ? publicShareContentUrl(response.data.data.contentUrl, token) : null;
  }, [run, token]);
  useEffect(() => { fetchMetadata(); return cancel; }, [fetchMetadata, cancel]);

  async function download() {
    if (!url || !file || downloadLock.current) return;
    downloadLock.current = true; setDownloading(true); setDownloadError("");
    try { await handleFileDownload(url, file.name, { refreshUrl: fetchMetadata }); }
    catch (reason) {
      if (mounted.current && [401, 403, 404, 410].includes(reason.status)) await fetchMetadata();
      if (mounted.current) setDownloadError(reason.message || "Unable to start the download. Please try again.");
    }
    finally { downloadLock.current = false; if (mounted.current) setDownloading(false); }
  }
  const failure = publicShareFailure(status);
  return <PublicLayout className="vd-public-share">
    <main id="public-main" tabIndex={-1} className="vd-public-share__main">
      {loading && !file ? <section className="vd-public-share__skeleton" aria-labelledby="shared-loading-title"><h1 id="shared-loading-title">Opening your shared file</h1><Skeleton label="Loading shared file details" lines={3} /><div className="vd-public-share__skeleton-frame"><Skeleton label="Preparing file preview" lines={4} /></div></section>
        : error ? <section className="vd-public-share__unavailable" role="alert"><span className="vd-public-share__symbol"><Icon name="warning" size={34} /></span><h1>{failure.title}</h1><p>{failure.description}</p><div className="vd-public-share__actions"><Button onClick={fetchMetadata} loading={loading}>Try again</Button><Link className="vd-public-button vd-public-button--secondary" to="/">Back to home</Link></div></section>
        : file && <>
          <div className="vd-public-share__intro"><p>Shared with you</p><span>No account needed to preview or download.</span></div>
          <section className="vd-public-share__file" aria-labelledby="shared-file-title">
            <div className="vd-public-share__identity"><span className="vd-public-share__symbol"><Icon name="document" size={28} /></span><div><h1 id="shared-file-title">{file.name}</h1><p>{formatBytes(file.size)}{file.mimeType && <span> · {file.mimeType}</span>}</p></div></div>
            <div className="vd-public-share__actions"><Button variant="secondary" icon="eye" onClick={() => setPreviewOpen(true)}>Full preview</Button><Button icon="download" loading={downloading} loadingLabel="Starting download" onClick={download}>Download</Button></div>
          </section>
          {downloadError && <p className="vd-public-share__download-error" role="alert">{downloadError}</p>}
          <PublicFilePreview key={`${file.id}:${url}`} file={file} url={url} refreshUrl={fetchMetadata} />
          <div className="vd-public-share__metadata"><dl>{file.user?.username && <div><dt>Shared by</dt><dd>@{file.user.username}</dd></div>}{file.createdAt && <div><dt>Uploaded</dt><dd>{formatDate(file.createdAt)}</dd></div>}<div><dt>Access</dt><dd>Anyone with this active link</dd></div></dl><p>The owner can stop sharing this file. Copies already downloaded remain with the recipient.</p></div>
          <aside className="vd-public-share__invitation"><Icon name="folder" size={26} /><div><h2>A home for your own files.</h2><p>Organize your work and share it when you're ready.</p></div><Link className="vd-public-button vd-public-button--secondary" to="/">Explore VaultDrive</Link></aside>
        </>}
    </main>
    {file && <FilePreviewModal isOpen={previewOpen} onClose={() => setPreviewOpen(false)} file={{ ...file, url }} onRefreshUrl={fetchMetadata} />}
  </PublicLayout>;
}
