import { Brand } from "./foundations";
import Icon from "./Icon";
export default function VaultLoadingScreen({ message = "Loading...", headerTag, footerTag }) {
  return <div className="vd-design vd-loading-screen" role="status" aria-live="polite">
    <Brand /><p><Icon name="spinner" size={18} />{message}</p>
    {headerTag && <span className="vd-muted">{headerTag}</span>}
    {footerTag && <span className="vd-muted">{footerTag}</span>}
  </div>;
}
