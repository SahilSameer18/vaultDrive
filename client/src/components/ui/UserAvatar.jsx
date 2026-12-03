import { useState } from "react";
const SIZES = { xs: 24, sm: 32, md: 40, lg: 56, xl: 80, "2xl": 96 };
export default function UserAvatar({ user, size = "sm", className = "", showBorder = true }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const name = user?.username || user?.email || "VaultDrive user";
  const showImage = user?.avatarUrl && failedUrl !== user.avatarUrl;
  const pixels = SIZES[size] || SIZES.sm;
  return <span className={`vd-avatar ${className}`} style={{ width: pixels, height: pixels, border: showBorder ? "1px solid var(--vd-border)" : undefined }} role={showImage ? undefined : "img"} aria-label={showImage ? undefined : name}>
    {showImage ? <img key={user.avatarUrl} src={user.avatarUrl} alt={name} referrerPolicy="no-referrer" onError={() => setFailedUrl(user.avatarUrl)} /> : name.trim().charAt(0).toUpperCase()}
  </span>;
}
