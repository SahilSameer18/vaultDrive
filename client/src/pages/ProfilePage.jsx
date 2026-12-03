import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useUploads } from "../context/UploadContext";
import { useToast } from "../components/ui/Toast";
import { useLatestRequest } from "../hooks/useLatestRequest";
import { Dialog } from "../components/ui/overlays";
import { Button, TextField, PasswordField, Badge } from "../components/ui/foundations";
import { Skeleton } from "../components/ui/feedback";
import RequestError from "../components/ui/RequestError";
import UserAvatar from "../components/ui/UserAvatar";
import DeleteConfirmModal from "../components/ui/DeleteConfirmModal";
import { authApi } from "../api/auth.api";
import { filesApi } from "../api/files.api";
import { formatDate, formatBytes } from "../utils/formatters";
import "../styles/account.css";

export default function ProfilePage() {
  const { user, logout, updateUser } = useAuth();
  const uploads = useUploads();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const alive = useRef(false);
  const avatarBusy = useRef(false);
  const fileInput = useRef(null);
  const [username, setUsername] = useState(user?.username || "");
  const [usernameError, setUsernameError] = useState("");
  const [savingUsername, setSavingUsername] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [stats, setStats] = useState(null);
  const { run, cancel, loading, error } = useLatestRequest();
  const loadStats = useCallback(() => run((signal) => filesApi.getStorageStats({ signal }), (res) => setStats(res.data.data)), [run]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { loadStats(); window.addEventListener("vault:files-changed", loadStats); return () => { cancel(); window.removeEventListener("vault:files-changed", loadStats); }; }, [loadStats, cancel]);
  useEffect(() => { setUsername(user?.username || ""); }, [user?.username]);

  const saveUsername = async (event) => {
    event.preventDefault();
    if (savingUsername || username.trim() === user?.username) return;
    if (!/^[a-zA-Z0-9_]{3,30}$/.test(username.trim())) { setUsernameError("Use 3–30 letters, numbers or underscores."); return; }
    setSavingUsername(true); setUsernameError("");
    try { const res = await authApi.updateProfile({ username: username.trim() }); if (alive.current) { updateUser(res.data.data.user); addToast("Username updated", "success"); } }
    catch (reason) { if (alive.current) setUsernameError(reason.response?.data?.message || "Couldn’t save your username. Try again."); }
    finally { if (alive.current) setSavingUsername(false); }
  };
  const uploadAvatar = async (event) => {
    const file = event.target.files?.[0]; event.target.value = "";
    if (!file || avatarBusy.current) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size <= 0 || file.size > 5 * 1024 ** 2) { setAvatarError("Choose a JPG, PNG or WebP image, larger than 0 bytes and up to 5 MiB."); return; }
    avatarBusy.current = true; setUploadingAvatar(true); setAvatarError("");
    try {
      const uploaded = await filesApi.uploadAvatarToCloudinary(file);
      if (!alive.current) return;
      if (!uploaded.publicId) throw new Error("The image upload did not finish. Please retry.");
      const res = await authApi.updateAvatar(uploaded);
      if (alive.current) { updateUser(res.data.data.user); addToast("Profile picture updated", "success"); window.dispatchEvent(new CustomEvent("vault:files-changed")); }
    } catch (reason) { if (alive.current) setAvatarError(reason.response?.data?.message || reason.message || "Couldn’t upload your picture."); }
    finally { avatarBusy.current = false; if (alive.current) setUploadingAvatar(false); }
  };
  const removeAvatar = async () => {
    if (avatarBusy.current) return;
    avatarBusy.current = true; setUploadingAvatar(true); setAvatarError("");
    try {
      const res = await authApi.updateAvatar({ avatarUrl: null });
      if (alive.current) { updateUser(res.data.data.user); addToast("Profile picture removed", "success"); window.dispatchEvent(new CustomEvent("vault:files-changed")); }
    } catch (reason) { const message = reason.response?.data?.message || "Couldn’t remove your picture. Try again."; if (alive.current) setAvatarError(message); throw new Error(message, { cause: reason }); }
    finally { avatarBusy.current = false; if (alive.current) setUploadingAvatar(false); }
  };
  const savePassword = async (event) => {
    event.preventDefault(); if (savingPassword) return;
    setPasswordError("");
    if (newPassword.length < 6) { setPasswordError("Use at least 6 characters."); return; }
    if (new TextEncoder().encode(newPassword).length > 72) { setPasswordError("Use a password up to 72 UTF-8 bytes. Some characters use more than one byte."); return; }
    if (newPassword !== confirmPassword) { setPasswordError("The passwords do not match."); return; }
    if (user?.hasPassword && !currentPassword) { setPasswordError("Enter your current password."); return; }
    setSavingPassword(true);
    try {
      const res = await authApi.changePassword({ newPassword, confirmPassword, ...(user?.hasPassword ? { currentPassword } : {}) });
      if (alive.current) { updateUser({ hasPassword: true }); setCurrentPassword(""); setNewPassword(""); setConfirmPassword(""); addToast(res.data.message || "Password saved", "success"); }
    } catch (reason) { if (alive.current) setPasswordError(reason.response?.data?.message || "Couldn’t save your password. Try again."); }
    finally { if (alive.current) setSavingPassword(false); }
  };
  const signOut = async () => {
    if (loggingOut) return;
    setConfirmSignOut(false); uploads.stopSession(); setLoggingOut(true);
    try { await logout(); navigate("/login"); }
    catch { addToast("The server could not confirm sign-out. Your local session was cleared.", "error"); }
    finally { if (alive.current) setLoggingOut(false); }
  };
  const copyEmail = async () => { try { await navigator.clipboard.writeText(user?.email || ""); addToast("Email copied", "success"); } catch { addToast("Couldn’t copy your email. You can select it below.", "error"); } };
  const quota = stats?.totalQuotaBytes || 1024 ** 3;
  const used = stats?.totalBytes || 0;
  const percent = Math.min(100, Math.max(0, used / quota * 100));
  return <div className="vd-design vd-management-page vd-account-page">
    <header className="vd-management-header"><div><h1 className="vd-title">Account settings</h1><p>Your profile, password and current session.</p></div></header>
    <div className="vd-account-layout">
      <nav className="vd-account-index" aria-label="Settings sections"><a href="#account-profile">Profile</a><a href="#account-password">Password</a><a href="#account-information">Account information</a><a href="#account-session">Session</a></nav>
      <div className="vd-account-sections">
        <section id="account-profile" className="vd-account-card" aria-labelledby="profile-heading">
          <div className="vd-account-section-heading"><h2 id="profile-heading">Profile</h2><Badge>Personal account</Badge></div>
          <div className="vd-account-identity"><UserAvatar user={user} size="xl" /><div><strong>{user?.username}</strong><span>{user?.email}</span><small>Member since {formatDate(user?.createdAt) || "—"}</small></div></div>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={uploadAvatar} aria-label="Profile picture file" />
          <div className="vd-inline"><Button variant="secondary" loading={uploadingAvatar} loadingLabel="Updating profile picture" onClick={() => fileInput.current?.click()}>{user?.avatarUrl ? "Change picture" : "Upload picture"}</Button>{user?.avatarUrl && <Button variant="quiet" disabled={uploadingAvatar} onClick={() => setRemoveOpen(true)}>Remove picture</Button>}</div>
          <p className="vd-account-helper">JPG, PNG or WebP · up to 5 MiB. Your picture changes after the upload is verified.</p>
          {avatarError && <p role="alert" className="vd-feedback vd-feedback--error">{avatarError}</p>}
          <form onSubmit={saveUsername} className="vd-account-form"><TextField id="username-input" label="Username" value={username} onChange={(event) => { setUsername(event.target.value); setUsernameError(""); }} helper="3–30 letters, numbers or underscores." error={usernameError} maxLength={30} autoComplete="username" required disabled={savingUsername} />{usernameError && <span className="sr-only" role="alert">{usernameError}</span>}<Button type="submit" loading={savingUsername} disabled={username.trim() === user?.username}>Save username</Button></form>
        </section>
        <section id="account-password" className="vd-account-card" aria-labelledby="password-heading"><div className="vd-account-section-heading"><h2 id="password-heading">{user?.hasPassword ? "Change password" : "Set a password"}</h2></div>
          <p className="vd-account-helper">{user?.hasPassword ? "Changing your password signs out your other active sessions." : "You currently sign in without a password. Set one to also sign in with your email or username."}</p>
          <form onSubmit={savePassword} className="vd-account-form">
            {user?.hasPassword && <PasswordField id="current-password" label="Current password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required disabled={savingPassword} />}
            <PasswordField id="new-password" label="New password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" helper="At least 6 characters and at most 72 UTF-8 bytes." required disabled={savingPassword} />
            <PasswordField id="confirm-password" label="Confirm new password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required disabled={savingPassword} />
            {passwordError && <p role="alert" className="vd-feedback vd-feedback--error">{passwordError}</p>}
            <Button type="submit" loading={savingPassword}>{user?.hasPassword ? "Save password" : "Set password"}</Button>
          </form>
        </section>
        <section id="account-information" className="vd-account-card" aria-labelledby="information-heading"><div className="vd-account-section-heading"><h2 id="information-heading">Account information</h2></div><dl className="vd-account-facts"><div><dt>Email</dt><dd>{user?.email || "—"}</dd></div><div><dt>Joined</dt><dd>{formatDate(user?.createdAt) || "—"}</dd></div><div><dt>Password sign-in</dt><dd>{user?.hasPassword ? "Enabled" : "Not set"}</dd></div></dl><Button variant="quiet" onClick={copyEmail}>Copy email</Button>
          <div className="vd-account-storage"><h3>Storage</h3><RequestError message={error} onRetry={loadStats} />{loading && !stats ? <Skeleton label="Loading storage usage" /> : stats && <><p><strong>{formatBytes(used)}</strong> of {formatBytes(quota)} used</p><progress max="100" value={percent} aria-label="Storage used" /><p className="vd-account-helper">Usage includes Trash and reserved uploads.</p></>}<Link to="/storage">View storage breakdown</Link></div>
        </section>
        <section id="account-session" className="vd-account-card" aria-labelledby="session-heading"><div className="vd-account-section-heading"><h2 id="session-heading">Current session</h2></div><p className="vd-account-helper">You are signed in on this browser. Sign out when you are finished on a shared device.</p><Button variant="secondary" loading={loggingOut} onClick={() => uploads.unsettled ? setConfirmSignOut(true) : void signOut()}>Sign out</Button></section>
      </div>
    </div>
    <Dialog open={confirmSignOut} onClose={() => setConfirmSignOut(false)} title="Stop uploads and sign out?"><div className="vd-dialog-header"><h2>Stop uploads and sign out?</h2></div><p className="vd-muted">There are unfinished uploads. Signing out stops transfers and clears this queue. A file already being confirmed may still be saved.</p><div className="vd-dialog-actions"><Button variant="secondary" onClick={() => setConfirmSignOut(false)}>Stay</Button><Button variant="danger" onClick={signOut}>Stop uploads and sign out</Button></div></Dialog>
    <DeleteConfirmModal isOpen={removeOpen} onClose={() => setRemoveOpen(false)} title="Remove profile picture" description="Your initials will be shown instead. Removing this picture does not change your files." confirmText="Remove picture" isPermanent onConfirm={removeAvatar} />
  </div>;
}
