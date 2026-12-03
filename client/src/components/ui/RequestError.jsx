import { Button } from "./foundations";
export default function RequestError({ message, onRetry }) {
  if (!message) return null;
  return <div role="alert" className="vd-design vd-feedback vd-feedback--error">
    <p>{message}</p>
    {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
  </div>;
}
