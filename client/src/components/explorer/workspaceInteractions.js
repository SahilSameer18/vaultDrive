/** Keep touch opening, desktop inspection and batch selection independent. */
export function workspaceItemAction({ touch = false, narrow = false, selecting = false, modified = false, held = false, double = false } = {}) {
  if (held) return "ignore";
  if (double) return touch || narrow || selecting || modified ? "ignore" : "open";
  if (selecting || modified) return "toggle";
  return touch || narrow ? "open" : "inspect";
}
