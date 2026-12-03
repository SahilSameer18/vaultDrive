import { useState } from "react";
import { Dialog } from "./overlays";
import { Button, IconButton } from "./foundations";

function Confirmation({ onClose, title, description, itemName, confirmText, isPermanent, onConfirm }) {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const close = () => { if (!processing) onClose(); };
  const handleConfirm = async () => {
    if (processing) return;
    setProcessing(true); setError(null);
    try { await onConfirm(); onClose(); }
    catch (error) { setError(error.response?.data?.message || error.message || "Unable to complete this action. Try again."); }
    finally { setProcessing(false); }
  };
  return <Dialog open onClose={close} title={title}>
    <div className="vd-dialog-header"><h2>{title}</h2><IconButton icon="close" label="Close dialog" onClick={close} disabled={processing} /></div>
    <div className="vd-stack">
      <p className="vd-muted text-sm">{description}</p>
      {itemName && <p className="vd-feedback break-all">{itemName}</p>}
      <p className="text-sm">{isPermanent ? "This cannot be undone." : "You can restore this from Trash until it is permanently deleted."}</p>
      {error && <p role="alert" className="vd-feedback vd-feedback--error">{error}</p>}
    </div>
    <div className="vd-dialog-actions"><Button variant="secondary" onClick={close} disabled={processing}>Cancel</Button><Button variant="danger" onClick={handleConfirm} loading={processing} loadingLabel={isPermanent ? "Deleting permanently" : "Moving to Trash"}>{processing ? (isPermanent ? "Deleting…" : "Moving…") : confirmText}</Button></div>
  </Dialog>;
}
export default function DeleteConfirmModal({
  isOpen, onClose, title = "Move to Trash",
  description = "This item will be moved to Trash. You can restore it until it is permanently deleted.",
  itemName = "", confirmText = "Move to Trash", isPermanent = false, onConfirm,
}) {
  return isOpen ? <Confirmation {...{ onClose, title, description, itemName, confirmText, isPermanent, onConfirm }} /> : null;
}
