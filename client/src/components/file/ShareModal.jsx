import { useCallback, useEffect, useRef, useState } from "react";
import { filesApi } from "../../api/files.api";
import { useLatestRequest } from "../../hooks/useLatestRequest";
import { Dialog, Tabs } from "../ui/overlays";
import { Badge, Button, IconButton, TextField } from "../ui/foundations";
import { Skeleton } from "../ui/feedback";
import RequestError from "../ui/RequestError";
import Icon from "../ui/Icon";
import { formatBytes } from "../../utils/formatters";
import "../../styles/sharing.css";

export default function ShareModal({ isOpen, file, ...props }) {
  return isOpen && file ? (
    <ShareFile key={file.id} file={file} {...props} />
  ) : null;
}

function ShareFile({ file, onClose, onShareUpdate }) {
  const [token, setToken] = useState(file.shareToken || null);
  const [identifier, setIdentifier] = useState("");
  const [people, setPeople] = useState([]);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const mounted = useRef(false),
    locked = useRef(false);
  const { run, cancel, loading, error: peopleError } = useLatestRequest();
  const loadPeople = useCallback(
    () =>
      run(
        (signal) => filesApi.getSharedUsers(file.id, { signal }),
        (response) => setPeople(response.data.data.sharedUsers || []),
      ),
    [file.id, run],
  );
  useEffect(() => {
    mounted.current = true;
    loadPeople();
    return () => {
      mounted.current = false;
      cancel();
    };
  }, [loadPeople, cancel]);
  const close = () => {
    if (!locked.current) onClose();
  };
  const notify = (changes) => {
    onShareUpdate?.({
      ...file,
      isPublic: !!token,
      shareToken: token,
      ...changes,
    });
    window.dispatchEvent(new CustomEvent("vault:files-changed"));
    window.dispatchEvent(new CustomEvent("vault:notifications-changed"));
  };
  const action = async (key, operation) => {
    if (locked.current) return;
    locked.current = true;
    setPending(key);
    setError("");
    setSuccess("");
    try {
      await operation();
    } catch (reason) {
      if (mounted.current)
        setError(
          reason.response?.data?.message ||
            reason.message ||
            "This change could not be saved. Try again.",
        );
    } finally {
      locked.current = false;
      if (mounted.current) setPending("");
    }
  };
  const publicUrl = token ? `${window.location.origin}/share/${token}` : "";
  const generate = () =>
    action("link", async () => {
      const response = await filesApi.generateShareLink(file.id);
      if (!mounted.current) return;
      const nextToken = response.data.data.shareToken;
      setToken(nextToken);
      setSuccess("Public link created.");
      notify({ shareToken: nextToken, isPublic: true });
    });
  const revoke = () =>
    action("revoke", async () => {
      await filesApi.revokeShareLink(file.id);
      if (!mounted.current) return;
      setToken(null);
      setConfirmRevoke(false);
      setSuccess("Public link removed. Account access is unchanged.");
      notify({ shareToken: null, isPublic: false });
    });
  const grant = (event) => {
    event.preventDefault();
    if (!identifier.trim()) return;
    const target = identifier.trim();
    action("grant", async () => {
      await filesApi.shareWithUser(file.id, { targetIdentifier: target });
      if (!mounted.current) return;
      setIdentifier("");
      setSuccess(`Access granted to ${target}.`);
      loadPeople();
      notify({ accountShared: true });
    });
  };
  const remove = (person) =>
    action(`remove:${person.userId}`, async () => {
      await filesApi.unshareWithUser(file.id, person.userId);
      if (!mounted.current) return;
      const remaining = people.filter(
        (entry) => entry.userId !== person.userId,
      );
      setPeople(remaining);
      setSuccess(`Access removed for ${person.username || person.email}.`);
      notify({
        accountShared: remaining.length > 0,
        sharedWith: remaining.map((person) => ({ id: person.shareId, userId: person.userId, user: { id: person.userId, username: person.username, email: person.email } })),
      });
    });
  const copy = () =>
    action("copy", async () => {
      try {
        await navigator.clipboard.writeText(publicUrl);
      } catch {
        throw new Error("Couldn’t copy the link. Select it and copy manually.");
      }
      if (mounted.current) setSuccess("Link copied.");
    });
  const linkPanel = (
    <div className="vd-share-panel">
      <p className="vd-muted">
        Anyone with an active public link can open this file. Account access is
        managed separately.
      </p>
      {token ? (
        <>
          <div className="vd-share-link">
            <TextField
              label="Public share link"
              value={publicUrl}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button
              variant="secondary"
              onClick={copy}
              loading={pending === "copy"}
              disabled={!!pending}
            >
              Copy link
            </Button>
          </div>
          <div className="vd-share-link-status">
            <Badge tone="success">Link active</Badge>
            <Button
              variant="danger"
              size="sm"
              disabled={!!pending}
              onClick={() => setConfirmRevoke(true)}
            >
              Remove link
            </Button>
          </div>
        </>
      ) : (
        <div className="vd-share-link-empty">
          <Icon name="document" size={28} />
          <p>No public link is active.</p>
          <Button
            onClick={generate}
            loading={pending === "link"}
            disabled={!!pending}
          >
            Create link
          </Button>
        </div>
      )}
    </div>
  );
  const accountPanel = (
    <div className="vd-share-panel">
      <form onSubmit={grant} className="vd-share-grant">
        <TextField
          label="Account email or username"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          placeholder="name@example.com"
          required
          maxLength={254}
          disabled={!!pending}
          autoComplete="off"
        />
        <Button
          type="submit"
          loading={pending === "grant"}
          disabled={!!pending || !identifier.trim()}
        >
          Grant access
        </Button>
      </form>
      <p className="vd-muted">
        Grant access to an existing VaultDrive account. This does not send an
        email invitation.
      </p>
      <div className="vd-share-people">
        <h3>People with access {loading || peopleError ? "" : `(${people.length})`}</h3>
        <RequestError message={peopleError} onRetry={loadPeople} />
        {loading ? (
          <Skeleton label="Loading people with access" />
        ) : (
          !peopleError &&
          (people.length ? (
            <ul>
              {people.map((person) => (
                <li key={person.userId}>
                  <span className="vd-avatar" aria-hidden="true">
                    {(person.username || person.email || "U")
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                  <div>
                    <strong>{person.username || person.email}</strong>
                    <span>{person.email}</span>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => remove(person)}
                    disabled={!!pending}
                    loading={pending === `remove:${person.userId}`}
                    aria-label={`Remove access for ${person.username || person.email}`}
                  >
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vd-share-no-people">
              No account shares.{" "}
              {token
                ? "The public link is still active."
                : "Only you can access this file."}
            </p>
          ))
        )}
      </div>
    </div>
  );
  return (
    <>
      <Dialog open onClose={close} title="Share file">
        <div className="vd-dialog-header">
          <h2>Share file</h2>
          <IconButton
            label="Close dialog"
            icon="close"
            onClick={close}
            disabled={!!pending}
          />
        </div>
        <div className="vd-share-file">
          <Icon name="document" size={30} />
          <div>
            <strong>{file.name}</strong>
            <span>{formatBytes(file.size)}</span>
          </div>
        </div>
        {error && (
          <p role="alert" className="vd-feedback vd-feedback--error">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="vd-feedback vd-share-success">
            {success}
          </p>
        )}
        <Tabs
          label="Sharing method"
          items={[
            { label: "Public link", content: linkPanel },
            { label: "Share with account", content: accountPanel },
          ]}
        />
      </Dialog>
      <Dialog
        open={confirmRevoke}
        onClose={() => {
          if (!pending) setConfirmRevoke(false);
        }}
        title="Remove public link?"
      >
        <div className="vd-dialog-header">
          <h2>Remove public link?</h2>
        </div>
        <p className="vd-muted">
          Anyone using this public link will lose access. Account shares remain
          available. Copies already downloaded are unaffected.
        </p>
        {error && <p role="alert" className="vd-feedback vd-feedback--error">{error}</p>}
        <div className="vd-dialog-actions">
          <Button
            variant="secondary"
            onClick={() => setConfirmRevoke(false)}
            disabled={!!pending}
          >
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={revoke}
            loading={pending === "revoke"}
            disabled={!!pending}
          >
            Remove link
          </Button>
        </div>
      </Dialog>
    </>
  );
}
