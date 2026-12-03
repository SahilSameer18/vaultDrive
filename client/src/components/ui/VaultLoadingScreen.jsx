import { Brand } from "./foundations";
import Icon from "./Icon";
export default function VaultLoadingScreen({ message = "Opening your vault…", headerTag, footerTag }) {
  return <div className="vd-design vd-loading-screen" role="status" aria-live="polite" aria-busy="true">
    <div className="vd-loading-screen__brand"><Brand /></div><p><Icon name="spinner" size={18} />{message}</p>
    {headerTag && <span className="vd-muted">{headerTag}</span>}
    {footerTag && <span className="vd-muted">{footerTag}</span>}
  </div>;
}
