/** Folders open directly; files retain desktop inspection and double-click opening. */
export function workspaceItemAction({ folder = false, touch = false, narrow = false, selecting = false, modified = false, held = false, double = false } = {}) {
  if (held) return "ignore";
  if (double) return folder || touch || narrow || selecting || modified ? "ignore" : "open";
  if (selecting || modified) return "toggle";
  return folder || touch || narrow ? "open" : "inspect";
}
