import { Link } from "react-router-dom";
import Icon from "../ui/Icon";
import "../../styles/auth.css";

function AuthBrand({ mobile = false }) {
  return <Link className={`vd-auth__brand${mobile ? " vd-auth__brand--mobile" : ""}`} to="/" aria-label="VaultDrive home"><Icon name="folder" size={32} /><span>VaultDrive</span></Link>;
}

export default function AuthLayout({ mode = "login", children }) {
  const registering = mode === "register";
  return <main className={`vd-design vd-auth vd-auth--${registering ? "register" : "login"}`}>
    <a className="vd-auth__skip" href="#auth-form-content">Skip to form</a>
    <div className="vd-auth__shell">
      <aside className="vd-auth__story" aria-label="About VaultDrive">
        <AuthBrand />
        <div className="vd-auth__story-content">
          <h2>{registering ? <>Make room for<br />what matters.</> : <>A place for everything<br />you keep.</>}</h2>
          <p>Documents, ideas, and everyday files.<br />Together, thoughtfully.</p>
          <div className="vd-auth__art" aria-hidden="true"><img src="/images/auth/folders-still-life.jpg" width="1536" height="1024" alt="" decoding="async" onError={event => { event.currentTarget.hidden = true; }} /></div>
        </div>
        <p className="vd-auth__caption">Your workspace, a little clearer.</p>
      </aside>
      <section className="vd-auth__panel" aria-label={registering ? "Create your account" : "Sign in to your account"}>
        <AuthBrand mobile />
        <div className="vd-auth__panel-body">
          <Link to="/" className="vd-auth__back"><Icon name="arrow" size={17} />Back to home</Link>
          <div id="auth-form-content" className="vd-auth__content" tabIndex={-1}>{children}</div>
        </div>
        <footer className="vd-auth__footer"><nav aria-label="Legal"><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></nav></footer>
      </section>
    </div>
  </main>;
}
