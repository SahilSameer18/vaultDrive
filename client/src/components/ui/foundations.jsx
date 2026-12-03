import { useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import Icon from "./Icon";

function classes(...values) {
  return values.filter(Boolean).join(" ");
}

/** The caller owns async work and sets loading for its full lifetime. */
export function Button({
  children, variant = "primary", size = "md", loading = false, loadingLabel,
  icon, disabled = false, className, type = "button", onClick, ...props
}) {
  const buttonVariant = ["primary", "secondary", "quiet", "danger"].includes(variant) ? variant : "primary";
  const buttonSize = ["sm", "md", "lg"].includes(size) ? size : "md";
  return (
    <button
      {...props}
      type={type}
      className={classes("vd-button", `vd-button--${buttonVariant}`, `vd-button--${buttonSize}`, loading && "vd-button--loading", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-label={props["aria-label"] ?? (loading ? loadingLabel || (typeof children === "string" && children.trim()) || "Working" : undefined)}
      onClick={(event) => {
        if (disabled || loading) return;
        onClick?.(event);
      }}
    >
      {(icon || loading) && (
        <span className={classes("vd-button__icon", loading && !icon && "vd-button__icon--loading")} aria-hidden="true">
          {loading ? <Icon name="spinner" size={16} /> : typeof icon === "string" ? <Icon name={icon} size={18} /> : icon}
        </span>
      )}
      <span className="vd-button__label">{children}</span>
    </button>
  );
}

export function IconButton({ label, icon, className, ...props }) {
  if (!label?.trim()) throw new Error("IconButton requires an accessible label.");
  return (
    <Button
      variant="quiet"
      {...props}
      className={classes("vd-icon-button", className)}
      aria-label={label}
      title={props.title ?? label}
      icon={icon}
    />
  );
}

/** Draft stacked-folder mark; inherit foreground from the current surface. */
export function Brand({ compact = false, className, ...props }) {
  return (
    <span {...props} className={classes("vd-brand", className)} role={compact ? "img" : undefined} aria-label={compact ? "VaultDrive" : undefined}>
      <svg className="vd-brand__mark" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M6 4h5l2 2h7a1 1 0 0 1 1 1v9" />
        <path d="M3 8a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" />
      </svg>
      {!compact && <span className="vd-brand__wordmark">VaultDrive</span>}
    </span>
  );
}

export function TextField({
  label, helper, error, id, className, inputClassName, endAdornment,
  required, "aria-describedby": describedBy, "aria-invalid": invalid, ...props
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const helperId = helper ? `${fieldId}-helper` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const descriptions = classes(describedBy, helperId, errorId) || undefined;
  return (
    <div className={classes("vd-field", error && "vd-field--error", className)}>
      {label && <label className="vd-field__label" htmlFor={fieldId}>{label}{required && <span aria-hidden="true"> *</span>}</label>}
      <div className={classes("vd-field__control", endAdornment && "vd-field__control--adorned")}>
        <input
          {...props}
          id={fieldId}
          required={required}
          className={classes("vd-input", inputClassName)}
          aria-describedby={descriptions}
          aria-invalid={error ? true : invalid}
        />
        {endAdornment && <span className="vd-field__adornment">{endAdornment}</span>}
      </div>
      {helper && <p id={helperId} className="vd-field__helper">{helper}</p>}
      {error && <p id={errorId} className="vd-field__error">{error}</p>}
    </div>
  );
}

export function PasswordField({ autoComplete = "current-password", disabled, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      disabled={disabled}
      autoComplete={autoComplete}
      type={visible ? "text" : "password"}
      endAdornment={
        <IconButton
          label={visible ? "Hide password" : "Show password"}
          icon={visible ? "eye-off" : "eye"}
          aria-pressed={visible}
          disabled={disabled}
          onClick={() => setVisible((value) => !value)}
        />
      }
    />
  );
}

export function Checkbox({ label, helper, error, indeterminate = false, id, ref, className, "aria-describedby": describedBy, "aria-invalid": invalid, ...props }) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const inputRef = useRef(null);
  useImperativeHandle(ref, () => inputRef.current, []);
  useLayoutEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <div className={classes("vd-checkbox-field", error && "vd-checkbox-field--error", className)}>
      <label className="vd-checkbox" htmlFor={fieldId}>
        <input
          {...props}
          type="checkbox"
          id={fieldId}
          ref={inputRef}
          className="vd-checkbox__input"
          aria-describedby={classes(describedBy, helper && `${fieldId}-helper`, error && `${fieldId}-error`) || undefined}
          aria-invalid={error ? true : invalid}
        />
        <span className="vd-checkbox__label">{label}</span>
      </label>
      {helper && <p id={`${fieldId}-helper`} className="vd-field__helper">{helper}</p>}
      {error && <p id={`${fieldId}-error`} className="vd-field__error">{error}</p>}
    </div>
  );
}

export function Badge({ children, tone = "neutral", icon, className, ...props }) {
  const badgeTone = ["neutral", "accent", "success", "warning", "danger"].includes(tone) ? tone : "neutral";
  return (
    <span {...props} className={classes("vd-badge", `vd-badge--${badgeTone}`, className)}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </span>
  );
}
