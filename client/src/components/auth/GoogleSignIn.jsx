import { GoogleLogin } from "@react-oauth/google";
import { useLayoutEffect, useRef, useState } from "react";
import { googleClientId } from "../../utils/googleAuth";

export default function GoogleSignIn(props) {
  const host = useRef(null);
  const [width, setWidth] = useState(240);
  useLayoutEffect(() => {
    if (!host.current || !googleClientId) return;
    const measure = () => setWidth(Math.max(200, Math.min(400, Math.floor(host.current.getBoundingClientRect().width))));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  return googleClientId ? <div ref={host} className="vd-auth__google-button"><GoogleLogin {...props} width={width} /></div> : <p className="vd-auth__google-unavailable">Google sign-in is currently unavailable. You can continue with email.</p>;
}
