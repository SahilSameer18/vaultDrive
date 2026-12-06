import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Button, PasswordField, TextField } from "../ui/foundations";
import { authRequestError, validateAuthForm } from "../../utils/authForm";
import GoogleSignIn from "./GoogleSignIn";
import AuthLayout from "./AuthLayout";

export default function AuthForm({ mode }) {
  const registering = mode === "register";
  const { user, register, login, googleLogin } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState(() => ({ identifier: "", username: "", email: registering ? (params.get("email") || "").slice(0, 254) : "", password: "" }));
  const [fields, setFields] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(null);
  const requestLock = useRef(false);
  const mounted = useRef(false);
  const formRef = useRef(null);
  const errorRef = useRef(null);
  const focusRequested = useRef(false);
  const prefix = registering ? "register" : "login";

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => { if (user) navigate("/dashboard", { replace: true }); }, [user, navigate]);
  useEffect(() => {
    if (!focusRequested.current) return;
    focusRequested.current = false;
    if (Object.keys(fields).length) formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
    else if (error) errorRef.current?.focus();
  }, [fields, error]);

  function change(event) {
    const { name, value } = event.target;
    setForm(previous => ({ ...previous, [name]: value }));
    if (fields[name]) setFields(previous => { const next = { ...previous }; delete next[name]; return next; });
    if (error) setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (requestLock.current) return;
    const validation = validateAuthForm(mode, form);
    focusRequested.current = Object.keys(validation).length > 0;
    setFields(validation); setError("");
    if (Object.keys(validation).length) return;
    requestLock.current = true; setBusy("email");
    try {
      if (registering) await register({ username: form.username, email: form.email.trim(), password: form.password });
      else await login({ identifier: form.identifier.trim(), password: form.password });
      if (mounted.current) navigate("/dashboard", { replace: true });
    } catch (failure) {
      if (!mounted.current) return;
      const result = authRequestError(failure, mode);
      focusRequested.current = true;
      setFields(result.fields); setError(result.message);
    } finally {
      requestLock.current = false;
      if (mounted.current) setBusy(null);
    }
  }

  async function googleSuccess(response) {
    if (!mounted.current || requestLock.current) return;
    if (!response?.credential) { focusRequested.current = true; setError("Google sign-in did not finish. Try again or continue with email."); return; }
    requestLock.current = true; setBusy("google"); setFields({}); setError("");
    try {
      await googleLogin(response.credential);
      if (mounted.current) navigate("/dashboard", { replace: true });
    } catch (failure) {
      if (mounted.current) { focusRequested.current = true; setError(authRequestError(failure, "google").message); }
    } finally {
      requestLock.current = false;
      if (mounted.current) setBusy(null);
    }
  }

  return <AuthLayout mode={mode}>
    <h1 className="vd-auth__heading">{registering ? "Your vault starts here." : "Welcome back."}</h1>
    <p className="vd-auth__intro">{registering ? "Create your free account. 1 GB to get started." : "Sign in to your VaultDrive."}</p>
    <form ref={formRef} className="vd-auth__form" onSubmit={submit} noValidate aria-busy={Boolean(busy)}>
      {registering ? <>
        <TextField id="register-username" label="Username" placeholder="e.g. aanya_shah" name="username" value={form.username} onChange={change} required autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={30} helper="3–30 characters. Letters, numbers and underscores." error={fields.username} disabled={Boolean(busy)} />
        <TextField id="register-email" label="Email address" name="email" type="email" value={form.email} onChange={change} required autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="you@example.com" error={fields.email} disabled={Boolean(busy)} />
      </> : <TextField id="login-identifier" label="Email or username" name="identifier" value={form.identifier} onChange={change} required autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="you@example.com" error={fields.identifier} disabled={Boolean(busy)} />}
      <PasswordField id={`${prefix}-password`} label="Password" placeholder={registering ? "Create a password" : "Enter your password"} name="password" value={form.password} onChange={change} required autoComplete={registering ? "new-password" : "current-password"} helper={registering ? "At least 6 characters. Up to 72 UTF-8 bytes." : undefined} error={fields.password} disabled={Boolean(busy)} />
      {error && <div className="vd-auth__error" id={`${prefix}page-error`} role="alert" tabIndex={-1} ref={errorRef}>{error}</div>}
      <Button id={`${prefix}-submit`} className="vd-auth__submit" type="submit" loading={busy === "email"} loadingLabel={registering ? "Creating account" : "Signing in"} disabled={Boolean(busy)}>{busy === "email" ? (registering ? "Creating account…" : "Signing in…") : (registering ? "Create account" : "Sign in")}</Button>
      {registering && <p className="vd-auth__legal">By creating an account, you agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.</p>}
    </form>
    <div className="vd-auth__divider"><span>or</span></div>
    <div className="vd-auth__google" inert={Boolean(busy)} aria-busy={busy === "google" || undefined}>
      <GoogleSignIn onSuccess={googleSuccess} onError={() => { if (mounted.current && !requestLock.current) { focusRequested.current = true; setError("Google sign-in was cancelled or didn't finish. Try again or continue with email."); } }} theme="outline" shape="pill" size="large" text="continue_with" auto_select={false} />
    </div>
    {busy === "google" && <p className="vd-auth__google-status" role="status">Finishing Google sign-in…</p>}
    <p className="vd-auth__switch">{registering ? "Already have an account?" : "New to VaultDrive?"}{" "}<Link to={registering ? "/login" : "/register"}>{registering ? "Sign in" : "Create account"}</Link></p>
  </AuthLayout>;
}
