import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { useAuth } from "../context/AuthContext";
import Icon from "../components/ui/Icon";
import SampleWorkspace from "../components/landing/SampleWorkspace";
import "../styles/landing.css";

// Resolving a signed-in upload session remounts its children. Keep the
// decorative entrance once per document, rather than replaying after auth.
let heroEntrancePlayed = false;

const faq = [
  [
    "How much storage do I get?",
    "Your account starts with 1 GB of storage. Files in Trash, upload reservations and profile assets also count towards that space. You can check the breakdown in Storage.",
  ],
  [
    "Does the recipient need an account?",
    "Anyone with an active public link can open and download the file. Sharing with an account gives access to the person signed in to that account.",
  ],
  [
    "Can I restore deleted files?",
    "Files and folders moved to Trash can be restored before permanent deletion. If the original folder is no longer available, restored items return to My files. Permanently deleted items cannot be restored.",
  ],
  [
    "What happens when I revoke access?",
    "Revoking a public link or removing an account's access stops future access through that method. Public links and account access are managed separately. Copies already downloaded remain with the recipient.",
  ],
];

function Brand() {
  return (
    <Link className="lp-brand" to="/" aria-label="VaultDrive home">
      <Icon name="folder" size={30} />
      <span>VaultDrive</span>
    </Link>
  );
}

function LandingHeader({ user }) {
  const menuRef = useRef(null);
  useEffect(() => {
    function closeOutside(event) {
      if (!menuRef.current?.contains(event.target))
        menuRef.current?.removeAttribute("open");
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);
  function closeMenu() {
    menuRef.current?.removeAttribute("open");
  }
  const anchors = (
    <>
      <a href="#workspace" onClick={closeMenu}>
        Your workspace
      </a>
      <a href="#sharing" onClick={closeMenu}>
        Sharing
      </a>
      <a href="#faq" onClick={closeMenu}>
        FAQ
      </a>
    </>
  );
  return (
    <header className="lp-header">
      <div className="lp-header-inner">
        <Brand />
        <nav className="lp-desktop-nav" aria-label="Page sections">
          {anchors}
        </nav>
        <div className="lp-header-actions">
          {!user && (
            <Link className="lp-signin" to="/login">
              Sign in
            </Link>
          )}
          <Link
            className="lp-button lp-button--primary lp-header-cta"
            to={user ? "/dashboard" : "/register"}
          >
            {user ? "Open my files" : "Create account"}
          </Link>
        </div>
        <details
          className="lp-mobile-menu"
          ref={menuRef}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              closeMenu();
              menuRef.current?.querySelector("summary")?.focus();
            }
          }}
        >
          <summary aria-label="Navigation menu">
            <Icon name="list" size={21} />
          </summary>
          <nav aria-label="Mobile page sections">
            {anchors}
            {!user && (
              <Link to="/login" onClick={closeMenu}>
                Sign in
              </Link>
            )}
          </nav>
        </details>
      </div>
    </header>
  );
}

function Organization({ reduced }) {
  return (
    <section
      className="lp-organization lp-section"
      aria-labelledby="organization-title"
    >
      <div className="lp-section-copy">
        <h2 id="organization-title">
          Everything has
          <br />
          its place.
        </h2>
        <p>
          Find it by name. Keep it in folders.
          <br />
          Star what matters.
        </p>
        <span className="lp-text-note">A little order, every day.</span>
      </div>
      <div className="lp-folder-tree" aria-label="Example folder organization">
        {[
          { name: "My files", depth: 0 },
          { name: "Work projects", depth: 1 },
          { name: "Design", depth: 2 },
          { name: "Personal", depth: 1 },
        ].map((folder, index) => (
          <motion.div
            key={folder.name}
            className={`lp-tree-row lp-tree-row--${folder.depth}`}
            initial={false}
            whileInView={reduced ? undefined : { x: [-(index * 3 + 5), 0] }}
            viewport={{ once: true, amount: 0.8 }}
            transition={{ duration: 0.4, delay: index * 0.055 }}
          >
            <Icon name="folder" size={26} />
            <span>{folder.name}</span>
            <Icon name="chevron" size={16} />
          </motion.div>
        ))}
        <div className="lp-tree-file">
          <span className="lp-file-icon">
            <Icon name="document" size={23} />
          </span>
          <span>
            <strong>Project proposal.pdf</strong>
            <small>2.4 MB · PDF</small>
          </span>
          <Icon name="star" size={20} />
        </div>
      </div>
    </section>
  );
}

function SharingStory() {
  const [mode, setMode] = useState("account");
  return (
    <section
      id="sharing"
      tabIndex={-1}
      className="lp-sharing lp-section"
      aria-labelledby="sharing-title"
    >
      <div className="lp-section-copy">
        <h2 id="sharing-title">
          Share a file.
          <br />
          Stay in control.
        </h2>
        <p>
          Send a link or share with a specific account. You decide who can
          access it.
        </p>
        <p className="lp-sharing-note">
          Revoking access stops future access.
          <br />
          Downloaded copies remain.
        </p>
      </div>
      <div className="lp-share-example" aria-label="Sample sharing options">
        <div className="lp-example-label">Example sharing options</div>
        <div
          className="lp-segment"
          role="group"
          aria-label="Example sharing method"
        >
          <button
            type="button"
            aria-pressed={mode === "link"}
            onClick={() => setMode("link")}
          >
            Public link
          </button>
          <button
            type="button"
            aria-pressed={mode === "account"}
            onClick={() => setMode("account")}
          >
            Share with account
          </button>
        </div>
        <div className="lp-share-file">
          <span className="lp-file-icon">
            <Icon name="document" size={25} />
          </span>
          <div>
            <strong>Project proposal.pdf</strong>
            <small>PDF · 2.4 MB</small>
          </div>
        </div>
        <div className="lp-share-person">
          <Icon name={mode === "link" ? "arrow" : "check"} size={18} />
          <span>
            {mode === "account"
              ? "rohan.mehta@example.com"
              : "Anyone with an active link"}
          </span>
          <span className="lp-access-tag">
            {mode === "account" ? "Account access" : "Public access"}
          </span>
        </div>
        <p className="lp-share-explanation" role="status">
          {mode === "account"
            ? "In your vault, grant access to an account and remove it whenever you need to."
            : "In your vault, create a link people can open without signing in. Revoke it to stop future access."}
        </p>
      </div>
    </section>
  );
}

function RecoveryStory() {
  const [restored, setRestored] = useState(false);
  return (
    <section className="lp-recovery" aria-labelledby="recovery-title">
      <div className="lp-recovery-copy">
        <span className="lp-recovery-icon">
          <Icon name={restored ? "check" : "trash"} size={26} />
        </span>
        <div>
          <h2 id="recovery-title">A second chance for deleted files.</h2>
          <p>
            Changed your mind? Restore from Trash before permanent deletion.
          </p>
        </div>
      </div>
      <div className="lp-recovery-file">
        <Icon name="document" size={25} />
        <span>
          <strong>Meeting notes.pdf</strong>
          <small role="status">
            {restored
              ? "Sample restored to My files"
              : "Sample file · In Trash"}
          </small>
        </span>
        <button
          type="button"
          className="lp-button lp-button--outline"
          onClick={() => setRestored((value) => !value)}
        >
          {restored ? "Reset example" : "Try restore"}
        </button>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const reduced = useReducedMotion();
  const [artFailed, setArtFailed] = useState(false);
  const [artEntering, setArtEntering] = useState(false);
  useEffect(() => {
    const target =
      window.location.hash &&
      document.getElementById(window.location.hash.slice(1));
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      target.scrollIntoView();
      target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const destination = user ? "/dashboard" : "/register";
  return (
    <div className="vd-design lp-page">
      <a className="lp-skip" href="#landing-main">
        Skip to content
      </a>
      <LandingHeader user={user} />
      <main id="landing-main" tabIndex={-1}>
        <section className="lp-hero" aria-labelledby="hero-title">
          <div className="lp-hero-copy">
            <h1 id="hero-title">
              Your files,
              <br />
              thoughtfully
              <br />
              organized.
            </h1>
            <p>
              A clear home for your documents, ideas,
              <br className="lp-desktop-break" /> and everyday files.
            </p>
            <div className="lp-hero-actions">
              <Link className="lp-button lp-button--primary" to={destination}>
                {user ? "Open my files" : "Create your vault"}
                <Icon name="arrow" size={17} />
              </Link>
              <a className="lp-button lp-button--outline" href="#workspace">
                Explore the workspace
              </a>
            </div>
            <p className="lp-hero-note">
              1 GB to get started. No card required.
            </p>
          </div>
          <div
            className={`lp-hero-art ${artFailed ? "lp-hero-art--failed" : ""}`}
            aria-hidden="true"
          >
            {!artFailed && (
              <img
                src="/images/landing/folders-still-life.jpg"
                srcSet="/images/landing/folders-still-life-small.jpg 768w, /images/landing/folders-still-life.jpg 1536w"
                sizes="(max-width: 700px) 100vw, 58vw"
                width="1536"
                height="1024"
                fetchPriority="high"
                alt=""
                className={artEntering && !reduced ? "lp-hero-image--enter" : undefined}
                onLoad={() => {
                  if (!heroEntrancePlayed) {
                    heroEntrancePlayed = true;
                    setArtEntering(true);
                  }
                }}
                onError={() => setArtFailed(true)}
              />
            )}
          </div>
        </section>
        <div id="workspace" tabIndex={-1} className="lp-workspace">
          <SampleWorkspace />
        </div>
        <Organization reduced={reduced} />
        <SharingStory />
        <RecoveryStory />
        <section
          id="faq"
          tabIndex={-1}
          className="lp-faq lp-section"
          aria-labelledby="faq-title"
        >
          <h2 id="faq-title">
            A few things,
            <br />
            answered.
          </h2>
          <div className="lp-faq-list">
            {faq.map(([question, answer], index) => (
              <details
                key={question}
                name="landing-faq"
                open={index === 0 ? true : undefined}
              >
                <summary>
                  {question}
                  <Icon name="chevron" size={20} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="lp-final" aria-labelledby="final-title">
          <h2 id="final-title">
            Make room for
            <br className="lp-mobile-break" /> what matters.
          </h2>
          <Link className="lp-button lp-button--primary" to={destination}>
            {user ? "Open my files" : "Create account"}
            <Icon name="arrow" size={18} />
          </Link>
        </section>
      </main>
      <footer className="lp-footer">
        <Brand />
        <nav aria-label="Footer">
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to={user ? "/dashboard" : "/login"}>
            {user ? "My files" : "Sign in"}
          </Link>
        </nav>
        <p>© {new Date().getFullYear()} VaultDrive</p>
      </footer>
    </div>
  );
}
