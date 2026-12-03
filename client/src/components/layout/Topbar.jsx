import { useUploads } from "../../context/UploadContext";
import { Dialog } from "../ui/overlays";
import { Button } from "../ui/foundations";
import { useMenuKeyboard } from "../../hooks/useMenuKeyboard";
import { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useSearch } from "../../context/SearchContext";
import NotificationDropdown from "./NotificationDropdown";
import VaultLoadingScreen from "../ui/VaultLoadingScreen";
import { useToast } from "../ui/Toast";
import UserAvatar from "../ui/UserAvatar";
import Icon from "../ui/Icon";
import { Brand } from "../ui/foundations";

export default function Topbar({ onToggleMobileMenu, mobileMenuOpen = false }) {
  const { user, logout } = useAuth();
  const uploads = useUploads();
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const { addToast } = useToast();
  const { searchQuery, setSearchQuery } = useSearch();
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef(null);
  const searchRef = useRef(null);
  const mobileSearchTriggerRef = useRef(null);
  useMenuKeyboard(menuRef, profileOpen, setProfileOpen);

  useEffect(() => {
    const outside = (event) => {
      if (!menuRef.current?.contains(event.target)) setProfileOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  useEffect(() => {
    const keydown = (event) => {
      if (document.querySelector('[role="dialog"][aria-modal="true"]') || event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.matchMedia("(max-width: 767px)").matches) setMobileSearchOpen(true);
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, []);

  useEffect(() => { if (mobileSearchOpen) searchRef.current?.focus(); }, [mobileSearchOpen]);
  const closeSearch = () => { setMobileSearchOpen(false); mobileSearchTriggerRef.current?.focus(); };
  const handleLogout = async () => {
    setConfirmSignOut(false); uploads.stopSession();
    setProfileOpen(false); setLoggingOut(true);
    try {
      await logout();
    } catch {
      // AuthContext clears local user state even when server logout fails.
      addToast("The server could not confirm sign-out. Your local session was cleared.", "error");
    } finally {
      setLoggingOut(false);
    }
  };

  return <>
    <Dialog open={confirmSignOut} onClose={() => setConfirmSignOut(false)} title="Stop uploads and sign out?">
      <div className="vd-dialog-header"><h2>Stop uploads and sign out?</h2></div>
      <p className="vd-muted">There are unfinished uploads. Signing out stops transfers and clears this queue. A file already being confirmed may still be saved.</p>
      <div className="vd-dialog-actions"><Button variant="secondary" onClick={() => setConfirmSignOut(false)}>Stay</Button><Button variant="danger" onClick={handleLogout}>Stop uploads and sign out</Button></div>
    </Dialog>
    {loggingOut && createPortal(<VaultLoadingScreen message="Signing out…" />, document.body)}
    <header className={`vd-topbar ${mobileSearchOpen ? "vd-topbar--searching" : ""}`}>
      <div className="vd-topbar__mobile-brand">
        <button type="button" className="vd-topbar__navigation" aria-label="Toggle Navigation Menu" aria-expanded={mobileMenuOpen} aria-controls={mobileMenuOpen ? "vault-navigation-drawer" : undefined} onClick={onToggleMobileMenu}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <Link to="/dashboard" aria-label="VaultDrive home"><Brand /></Link>
      </div>
      <div className="vd-topbar__search-area">
        <div className="vd-topbar__search" role="search" aria-label="Vault search">
          <Icon name="search" />
          <input ref={searchRef} aria-label="Search files and folders" type="search" placeholder="Search files and folders" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => {
            if (event.key === "Escape") { event.stopPropagation(); setSearchQuery(""); if (mobileSearchOpen) closeSearch(); else event.currentTarget.blur(); }
          }} />
          {searchQuery ? <button className="vd-topbar__clear" type="button" aria-label="Clear search" onClick={() => { setSearchQuery(""); searchRef.current?.focus(); }}><Icon name="close" size={16} /></button> : <kbd aria-hidden="true">Ctrl / ⌘ K</kbd>}
        </div>
        {mobileSearchOpen && <button className="vd-topbar__cancel" type="button" onClick={closeSearch}>Done</button>}
      </div>
      <div className="vd-topbar__actions">
        {uploads.items.length > 0 && <button type="button" className="vd-topbar__search-toggle vd-topbar__uploads" style={{ display: "grid" }} aria-label={`Uploads: ${uploads.unsettled} unfinished`} onClick={() => uploads.setExpanded(true)}><Icon name="upload" /></button>}
        <button ref={mobileSearchTriggerRef} className="vd-topbar__search-toggle" type="button" aria-label="Search files" onClick={() => setMobileSearchOpen(true)}><Icon name="search" /></button>
        <div className="vd-topbar__notifications"><NotificationDropdown /></div>
        <div className="vd-topbar__profile" ref={menuRef}>
          <button className="vd-topbar__profile-trigger" type="button" aria-label="User Account Menu" aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}>
            <UserAvatar user={user} size="sm" />
            <span className="vd-topbar__username">{user?.username || "Your account"}</span>
            <Icon name="chevron" size={16} />
          </button>
          {profileOpen && <div className="vd-topbar__profile-menu">
            <div className="vd-topbar__account"><strong>{user?.username}</strong><span>{user?.email}</span></div>
            <Link to="/profile" onClick={() => setProfileOpen(false)}><Icon name="info" size={18} />Account settings</Link>
            <button type="button" className="vd-topbar__logout" onClick={() => { setProfileOpen(false); if (uploads.unsettled) setConfirmSignOut(true); else void handleLogout(); }}><Icon name="arrow" size={18} />Sign out</button>
          </div>}
        </div>
      </div>
    </header>
  </>;
}
