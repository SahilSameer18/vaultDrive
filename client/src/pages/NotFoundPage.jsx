import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Icon from "../components/ui/Icon";
import PublicLayout from "../components/public/PublicLayout";

export default function NotFoundPage() {
  const { user } = useAuth();
  return <PublicLayout>
    <main id="public-main" tabIndex={-1} className="vd-public-404">
      <div className="vd-public-404__art" aria-hidden="true"><div className="vd-public-404__folder"><Icon name="folder" size={150} /><span>404</span></div></div>
      <div className="vd-public-404__copy">
        <h1>Page not found.</h1>
        <p>This page may have moved, or the address may be incorrect. You can return home and find your way from there.</p>
        <div className="vd-public-404__actions"><Link className="vd-public-button" to="/">Back to home<Icon name="arrow" size={18} /></Link><Link className="vd-public-button vd-public-button--secondary" to={user ? "/dashboard" : "/register"}>{user ? "Open my files" : "Create account"}</Link></div>
      </div>
    </main>
  </PublicLayout>;
}
