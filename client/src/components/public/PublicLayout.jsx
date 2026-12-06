import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import Icon from "../ui/Icon";
import "../../styles/public.css";

function PublicBrand() {
  return <Link className="vd-public-brand" to="/" aria-label="VaultDrive home"><Icon name="folder" size={29} /><span>VaultDrive</span></Link>;
}

export default function PublicLayout({ children, className = "" }) {
  const { user } = useAuth();
  return <div className={`vd-design vd-public ${className}`.trim()}>
    <a className="vd-public-skip" href="#public-main">Skip to content</a>
    <header className="vd-public-header">
      <PublicBrand />
      <nav className="vd-public-header__explore" aria-label="Explore VaultDrive"><Link to="/#workspace">Your workspace</Link><Link to="/#sharing">Sharing</Link></nav>
      <nav className="vd-public-header__account" aria-label="Account">
        {user ? <Link className="vd-public-button" to="/dashboard">Open my files</Link> : <><Link className="vd-public-signin" to="/login">Sign in</Link><Link className="vd-public-button" to="/register">Create account</Link></>}
      </nav>
    </header>
    {children}
    <footer className="vd-public-footer">
      <PublicBrand />
      <nav aria-label="Footer"><Link to="/">Home</Link><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link></nav>
      <p>© {new Date().getFullYear()} VaultDrive</p>
    </footer>
  </div>;
}
