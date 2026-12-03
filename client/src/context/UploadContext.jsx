import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "./AuthContext";
import { filesApi } from "../api/files.api";
import { createUploadCoordinator } from "../utils/uploadCoordinator";
import UploadPanel from "../components/file/UploadPanel";

const UploadContext = createContext(null);

export function UploadProvider({ children }) {
  const { user } = useAuth();
  return <UploadSession key={user?.id || "signed-out"} ownerId={user?.id}>{children}</UploadSession>;
}

function UploadSession({ ownerId, children }) {
  const [expanded, setExpanded] = useState(false);
  const [store] = useState(() => createUploadCoordinator({
    upload: (...args) => filesApi.uploadDirectToCloudinary(...args),
    confirm: (payload) => filesApi.confirmUpload(payload),
    onSaved: () => window.dispatchEvent(new CustomEvent("vault:files-changed")),
  }));
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const lifecycle = useRef(0);
  useEffect(() => {
    const generation = ++lifecycle.current;
    const expire = () => store.dispose();
    window.addEventListener("vault:session-expired", expire);
    return () => {
      window.removeEventListener("vault:session-expired", expire);
      // StrictMode immediately reattaches the same mounted session; real unmount does not.
      // This is a generation counter, not a DOM ref; read its latest value deliberately.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      queueMicrotask(() => { if (lifecycle.current === generation) store.dispose(); });
    };
  }, [store]);
  useEffect(() => {
    if (!snapshot.unsettled) return;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [snapshot.unsettled]);
  const value = {
    ...snapshot, expanded, setExpanded,
    admit(files, folderId, folderLabel) {
      if (!ownerId) return { error: "Sign in before uploading." };
      const result = store.admit(files, folderId, folderLabel);
      if (result.count) setExpanded(true);
      return result;
    },
    cancel: (id) => store.cancel(id), retry: (id, destination) => store.retry(id, destination),
    remove: (id) => store.remove(id), clearFinished: () => store.clearFinished(),
    cancelRemaining: () => store.cancelRemaining(), stopSession: () => store.dispose(),
  };
  return <UploadContext.Provider value={value}>{children}{ownerId && <UploadPanel />}</UploadContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useUploads() {
  const context = useContext(UploadContext);
  if (!context) throw new Error("useUploads must be inside UploadProvider");
  return context;
}
