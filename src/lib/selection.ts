/**
 * Selecting several rows of a list (the overview, a cookbook, the cookbooks). A selection is kept while a search or a
 * tag hides some of its rows, so "Select all" works on what the list shows and adds to what was ticked before.
 */

/** Whether every row the list shows is selected (and it shows any). */
export function allShownSelected(selected: ReadonlySet<string>, shown: readonly string[]): boolean {
  return shown.length > 0 && shown.every((id) => selected.has(id));
}

/** "Select all" over what the list shows, or "Select none" of it once all of it is selected; the rest stays as it is. */
export function toggleShown(selected: ReadonlySet<string>, shown: readonly string[]): Set<string> {
  const next = new Set(selected);
  const none = allShownSelected(selected, shown);
  for (const id of shown) {
    if (none) next.delete(id);
    else next.add(id);
  }
  return next;
}

/** One row ticked or unticked. */
export function toggleOne(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** What is still there of a selection, once rows went away (deleted here, or by someone else meanwhile). */
export function stillThere(selected: ReadonlySet<string>, existing: readonly string[]): Set<string> {
  const ids = new Set(existing);
  return new Set([...selected].filter((id) => ids.has(id)));
}
