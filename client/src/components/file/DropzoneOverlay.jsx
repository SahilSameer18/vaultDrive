import { useEffect, useState } from "react";
import Icon from "../ui/Icon";
import "../../styles/dropzone.css";

export default function DropzoneOverlay({ onFileDropped, destinationLabel = "My files" }) {
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    let dragCounter = 0;
    const modalOwnsDrop = () => Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));

    function handleDragEnter(e) {
      if (modalOwnsDrop()) { setIsDragging(false); return; }
      e.preventDefault();
      dragCounter++;
      if (e.dataTransfer.types && Array.from(e.dataTransfer.types).includes("Files")) {
        setIsDragging(true);
      }
    }

    function handleDragLeave(e) {
      e.preventDefault();
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) {
        setIsDragging(false);
      }
    }

    function handleDragOver(e) {
      e.preventDefault();
    }

    function handleDrop(e) {
      e.preventDefault();
      dragCounter = 0;
      setIsDragging(false);

      if (modalOwnsDrop()) return;
      const files = e.dataTransfer.files;
      if (files && files.length > 0 && onFileDropped) {
        onFileDropped(files);
      }
    }

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("drop", handleDrop);

    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("drop", handleDrop);
    };
  }, [onFileDropped]);

  if (!isDragging) return null;

  return (
    <div className="vd-design vd-dropzone-overlay" role="status" aria-live="polite">
      <div className="vd-dropzone-overlay__boundary" aria-hidden="true" />
      <div className="vd-dropzone-overlay__card">
        <span className="vd-dropzone-overlay__icon"><Icon name="upload" size={32} /></span>
        <h2>Release to upload</h2>
        <p>Destination: {destinationLabel}. Files will be added to your upload queue.</p>
      </div>
    </div>
  );
}
