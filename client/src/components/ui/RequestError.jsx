export default function RequestError({ message, onRetry }) {
  if (!message) return null;
  return <div role="alert" className="my-4 rounded-xl border border-rose-500/30 bg-[var(--theme-panel)] p-4 text-sm text-[var(--theme-text)]">
    <p>{message}</p>
    <button type="button" onClick={onRetry} className="mt-3 min-h-11 rounded-lg border border-[var(--theme-border)] px-4 font-semibold">Try again</button>
  </div>;
}
