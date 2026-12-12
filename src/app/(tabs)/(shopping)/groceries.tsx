import { Stack, useFocusEffect } from "expo-router";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Keyboard, Platform, StyleSheet, View } from "react-native";
import { KeyboardEvents } from "react-native-keyboard-controller";

import {
  Appear,
  Card,
  CheckRow,
  DockedLine,
  EmptyState,
  FoldLine,
  foldLineMarkRoom,
  HeaderActions,
  IconButton,
  ListLine,
  type ListLineRef,
  Menu,
  PageHeader,
  Presence,
  quickRoomTime,
  roomCurve,
  roomTime,
  rowButtonGap,
  checkRowMarkRoom,
  type ControlSize,
  Screen,
  SwipeAway,
  Toast,
  useCompact,
  useKeyboardKind,
  useKeyboardShown,
  useLayoutReduceMotion,
  useRegisterFloatingStill,
  StillLayout,
} from "@/components/ui";
import {
  BasketIcon,
  CheckCircleIcon,
  CheckIcon,
  ClockIcon,
  PencilSimpleIcon,
  PlusIcon,
  TrashIcon,
  XIcon,
} from "@/components/ui/icons";
import { hoverGroup, useHasTouch } from "@/components/ui/interaction";
import { useLanguage } from "@/i18n";
import { atlasScene } from "@/lib/atlas/frame";
import { confirmDestructive } from "@/lib/confirm";
import {
  boughtBeforeFor,
  lineSuggestions,
  positionBetween,
  rowPosition,
  withSuggestion,
  type GroceryRow,
  type LineSuggestions,
  type WrittenLine,
} from "@/lib/groceries";
import { dictionaryIn } from "@/lib/groceryDictionary";
import {
  formatIngredientLine,
  groceryQuantity,
  parseIngredientLine,
} from "@/lib/ingredient";
import { shownIngredientName } from "@/lib/ingredientName";
import { useBoughtBefore, useGroceries } from "@/lib/useGroceries";
import { useStayAwake } from "@/lib/useStayAwake";
import { floating, motion, pagePadding, spacing } from "@/theme";
import { Animated } from "@/components/ui/animated";

/**
 * The grocery list, written like a note on the fridge: the rows still to buy, the newest first, then what was ticked off
 * behind a switch ("Show ticked off items"), its rows opening below it. The line to write the next thing in is docked at
 * the bottom of the window, just above the tab bar (`DockedLine`), on every device; the page opens at its top. Pressing
 * a row crosses it off; it stays where it is until the list is left, so a mis-tap is fixed on the spot. Holding a row
 * (with a mouse, its pencil) changes it in place. Swiping a row to the left (with a mouse, its cross) removes it, with
 * Undo. While a line is written on an on-screen keyboard, the docked line rides on it with suggestions as chips above
 * it; with a real keyboard the faint rest of a name shows in the line (Return adds what was typed, Tab the
 * suggestion). The screen stays on while it is open.
 */
export default function GroceriesScreen() {
  const compact = useCompact();
  const hasTouch = useHasTouch();
  const keyboard = useKeyboardKind();
  const keyboardUp = useKeyboardShown();
  const { t, language } = useLanguage();
  // Rows ticked during this visit stay where they were, crossed out, until the list is left
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        setKept(new Set());
      };
    }, []),
  );
  // Kept on while shopping: only while this page is the one in front
  useStayAwake(focused);
  // The tab bar, drawn outside the page, goes without motion here too
  useRegisterFloatingStill(focused && stillLayout);

  const {
    items,
    rows: listed,
    add,
    tick,
    edit,
    remove,
    restore,
  } = useGroceries({ order: "newestLast", keepInPlace: kept });
  // A row's key holds its name, so a changed line would come back as a different row: the old one fading out and a new
  // one in. A changed row keeps the key it had for the rest of the visit, so it stays the same row (unless the change
  // made it part of a row that was there already, which keeps its own)
  const [renamed, setRenamed] = useState<
    readonly { id: string; key: string; others: ReadonlySet<string> }[]
  >([]);
  useFocusEffect(useCallback(() => () => setRenamed([]), []));
  const rows = useMemo(() => {
    if (!listed || !renamed.length) return listed;
    // Never a key another row has now (one added later under the old name)
    const now = new Set(
      [...listed.open, ...listed.ticked].map((row) => row.key),
    );
    const section = (key: string) => key.split("|")[0];
    const keyOf = (row: GroceryRow) => {
      const kept = [...renamed].reverse().find(
        (entry) =>
          row.items.some((item) => item.id === entry.id) &&
          // Still in the part of the list it was changed in (ticked off and folded is another row)
          section(entry.key) === section(row.key) &&
          !entry.others.has(row.key) &&
          (entry.key === row.key || !now.has(entry.key)),
      );
      return kept ? { ...row, key: kept.key } : row;
    };
    return {
      ...listed,
      open: listed.open.map(keyOf),
      ticked: listed.ticked.map(keyOf),
    };
  }, [listed, renamed]);
  const history = useBoughtBefore();
  const dictionary = useMemo(() => dictionaryIn(language), [language]);

  // Which line is being written in: the empty one at the end ('new'), the new line under a row ('insert'), a row by its
  // key, or none
  const [active, setActive] = useState<string | null>(null);
  // The new line under a row (Return on a row being changed): under the row holding the first of these items that is
  // on the list (an item just added there comes first; until its row is listed, the line stays under the one before)
  const [insertAfter, setInsertAfter] = useState<readonly string[] | null>(
    () => null,
  );
  const [inserted, setInserted] = useState("");
  // Each opening is a line of its own: one closing still fades out while the next opens (and takes the focus)
  const [insertCount, setInsertCount] = useState(0);
  const insertLine = useRef<ListLineRef>(null);
  // What was ticked off is shown when its switch is on. Off whenever the list is opened
  const [tickedOpen, setTickedOpen] = useState(() => atlasScene("tickedOpen"));
  // The ticked rows that came in with the switch, in order (rows ticked later just show)
  const [unfolded, setUnfolded] = useState<readonly string[]>([]);
  // While folding: how many rows go one after the other before their room closes
  const [foldingRows, setFoldingRows] = useState(0);
  const folding = foldingRows > 0;
  useEffect(() => {
    if (!foldingRows) return;
    const timer = setTimeout(() => {
      setFoldingRows(0);
      setUnfolded([]);
    }, foldTime(foldingRows));
    return () => clearTimeout(timer);
  }, [foldingRows]);
  // The same, for a line's blur: a line left because the writing moved on (Return, the arrows, Escape) isn't saved again
  const activeNow = useRef<string | null>(null);
  const activate = (next: string | null) => {
    activeNow.current = next;
    setActive(next);
  };
  // The atlas's scenes: a few letters typed, or a name that is on the list already
  const [line, setLine] = useState(() =>
    atlasScene("typing")
      ? language === "de"
        ? "hafer"
        : "oa"
      : atlasScene("onList")
        ? language === "de"
          ? "Mil"
          : "mil"
        : "",
  );
  // A line just added, still shown until its row is there (see `addLine`); what it says isn't being written any more
  const [handedOver, setHandedOver] = useState<{
    text: string;
    items: number;
  } | null>(null);
  const writing = handedOver ? "" : line;
  const [change, setChange] = useState("");
  // How tall the docked line and the chips over it are, for the page to keep that room at its end
  const [dock, setDock] = useState({ line: 0, chips: 0 });
  // Counts up each time a line is added, which goes to the top of the list: the page glides there
  const [glides, setGlides] = useState(0);
  const newLine = useRef<ListLineRef>(null);
  // The docked line takes the focus when it first appears, only where there's a mouse and no touch screen: on a phone a
  // caret without a keyboard (and the tab bar stepping aside for it) would be in the way
  const focusOnArrival = useRef<boolean | null>(null);
  const placeNewLine = useCallback((node: ListLineRef | null) => {
    newLine.current = node;
    if (
      !node ||
      focusOnArrival.current === false ||
      Platform.OS !== "web" ||
      atlasScene("editing") ||
      atlasScene("inserting")
    )
      return;
    focusOnArrival.current = false;
    const media = window.matchMedia?.bind(window);
    if (
      media?.("(pointer: fine)").matches &&
      !media("(any-pointer: coarse)").matches
    )
      node.focus();
  }, []);
  const rowLine = useRef<ListLineRef>(null);

  // Removed, with Undo for a while
  const [removed, setRemoved] = useState<{ rows: GroceryRow[] } | null>(null);
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), motion.toast);
    return () => clearTimeout(timer);
  }, [removed]);

  const open = useMemo(() => rows?.open ?? [], [rows]);
  const lineKind = active === "new" || active === "insert" ? active : null;
  const editing =
    active && !lineKind
      ? ([...open, ...(rows?.ticked ?? [])].find((row) => row.key === active) ??
        null)
      : null;
  // A row that went (synced away, removed elsewhere) can't be written in any more
  if (active && !lineKind && rows && !editing) setActive(null);
  // The row the new line is under: the first of its items still on the list
  const insertedUnder = insertAfter
    ? (insertAfter
        .map((id) =>
          open.find((row) => row.items.some((item) => item.id === id)),
        )
        .find(Boolean) ?? null)
    : null;
  if (insertAfter && rows && !insertedUnder) setInsertAfter(null);

  // A row as the text it is written as ("500 g flour"), to change it in place
  // What the row shows, capital included, so changing a line starts from exactly that
  const rowText = (row: GroceryRow) =>
    formatIngredientLine(
      {
        amount: row.amount,
        unit: row.unit,
        name: shownIngredientName(row.name, row.amount !== null),
      },
      language,
    );
  // A name is saved as the list shows it: without an amount it starts with a capital, and keeps it for good
  const savedName = (name: string, amount: number | null) =>
    shownIngredientName(name, amount !== null);
  const written = (text: string): WrittenLine => {
    const parts = parseIngredientLine(text);
    return { text, amount: parts.amount, name: parts.name };
  };
  const suggestions: LineSuggestions = useMemo(() => {
    const empty = { rows: [], tab: null, ghost: "" };
    if (!items || !active) return empty;
    // With a real keyboard only the first longer name shows, as the faint rest of the line that Tab takes; the chips on
    // an on-screen keyboard show them all
    if (active === "new")
      return lineSuggestions(history, dictionary, written(writing), items);
    if (active === "insert")
      return lineSuggestions(history, dictionary, written(inserted), items);
    // A row being changed shows its completion as soon as the writing is in it; a crossed-off one shows none
    if (!editing || editing.ticked) return empty;
    return lineSuggestions(history, dictionary, written(change), items, {
      editing: editing.name,
    });
  }, [items, active, history, dictionary, writing, inserted, change, editing]);

  const typeIn = (next: string) => {
    // Typing on before the added row is there: the line takes only what was typed after the added text
    if (handedOver && active === "new") {
      setHandedOver(null);
      next = next.startsWith(handedOver.text)
        ? next.slice(handedOver.text.length)
        : next;
    }
    if (active === "new") setLine(next);
    else if (active === "insert") setInserted(next);
    else setChange(next);
  };

  // The keyboard put away without leaving the line (Android's back): the writing ends, and the line is saved
  useEffect(() => {
    if (keyboard !== "screen" || Platform.OS === "web") return;
    const hide = KeyboardEvents.addListener("keyboardDidHide", () => {
      newLine.current?.blur();
      rowLine.current?.blur();
      insertLine.current?.blur();
    });
    return () => hide.remove();
  }, [keyboard]);

  // Where the last line went, so the next goes before it even before its row is on the list
  const topEdge = useRef<string | null>(null);
  // (`handedOver`, above:) a line just added keeps showing what was written until its row is on the list (saving
  // takes a frame or two), and only then empties, so there is no frame where neither is there
  const itemCount = items?.length ?? 0;
  if (handedOver && itemCount > handedOver.items) {
    setHandedOver(null);
    setLine("");
  }
  useEffect(() => {
    if (!handedOver) return;
    // Never kept longer than a moment, whatever saving does
    const timer = setTimeout(() => {
      setHandedOver(null);
      setLine("");
    }, motion.base);
    return () => clearTimeout(timer);
  }, [handedOver]);
  // ---- Changing the list ----

  const addLine = (text: string) => {
    const parts = parseIngredientLine(text);
    if (!parts.name) return;
    // The new row goes to the top of the list, its room opening like any row's, and the page glides up there if it was
    // scrolled away, so the list never runs off from where one adds
    setHandedOver({ text, items: itemCount });
    setLine(text);
    setGlides((count) => count + 1);
    // Before the first row; quick additions before the one just added, even before its row is on the list
    const first = open.length ? rowPosition(open[0]) : null;
    const before =
      first !== null && (topEdge.current === null || first < topEdge.current)
        ? first
        : topEdge.current;
    const place = before !== null ? { after: "", before } : undefined;
    // Known at once (the same the list works out); the first on an empty list goes at about now
    topEdge.current = place
      ? positionBetween(place.after, place.before)
      : new Date().toISOString();
    add(
      [
        {
          name: savedName(parts.name, parts.amount),
          amount: parts.amount,
          unit: parts.unit,
          recipeId: null,
          recipeTitle: null,
        },
      ],
      place,
    );
  };
  // The new line under a row: what is written there goes between that row and the next, and the line moves under it
  const insertBelow = (row: GroceryRow) => {
    setInsertAfter([row.items[0].id]);
    setInserted("");
    setInsertCount((count) => count + 1);
    activate("insert");
  };
  const closeInsert = () => {
    setInsertAfter(null);
    setInserted("");
  };
  const addInserted = async (text: string, keepWriting: boolean) => {
    const parts = parseIngredientLine(text);
    const under = insertedUnder;
    if (!parts.name || !under) return;
    setInserted("");
    const at = open.findIndex((row) => row.key === under.key);
    const below = open[at + 1];
    const [made] = await add(
      [
        {
          name: savedName(parts.name, parts.amount),
          amount: parts.amount,
          unit: parts.unit,
          recipeId: null,
          recipeTitle: null,
        },
      ],
      {
        after: rowPosition(under),
        before: below ? rowPosition(below) : null,
      },
    );
    // Under the new row, once it is listed (until then under the row it went after)
    if (made && keepWriting)
      setInsertAfter((current) => (current ? [made.id, ...current] : current));
  };
  const removeRows = (gone: GroceryRow[]) => {
    if (!gone.length) return;
    remove(gone);
    // Removed while Undo still shows: it brings back both
    setRemoved((current) => {
      const earlier = (current?.rows ?? []).filter(
        (row) => !gone.some((next) => next.key === row.key),
      );
      return { rows: [...earlier, ...gone] };
    });
  };
  const undo = () => {
    if (!removed) return;
    restore(removed.rows);
    setRemoved(null);
  };
  const toggle = (row: GroceryRow, checked: boolean) => {
    tick(row, checked);
    // Ticked here: it stays in its place; unticked from the folded ones: it goes back up into the list
    if (checked)
      setKept(
        (current) => new Set([...current, ...row.items.map((item) => item.id)]),
      );
  };

  // ---- Moving between lines ----

  const startEditing = (row: GroceryRow) => {
    activate(row.key);
    setChange(rowText(row));
  };
  // The line being changed is saved as it is: emptied, it is removed, without a toast (the person just cleared it)
  // Lines emptied and removed: they close empty, as they were left, rather than showing their old name on the way out
  const [cleared, setCleared] = useState<ReadonlySet<string>>(() => new Set());
  const clearAway = (row: GroceryRow) => {
    setCleared((current) => new Set([...current, row.key]));
    remove([row]);
  };
  // What a changed row says until its save comes back: shown at once, so leaving the line (Tab on to the add line,
  // Return, the arrows) never shows the old words for a moment. Dropped as soon as the list changes, the save with it
  const [saving, setSaving] = useState<{
    items: typeof items;
    rows: ReadonlyMap<
      string,
      { name: string; amount: number | null; unit: string }
    >;
  } | null>(null);
  if (saving && saving.items !== items) setSaving(null);
  const saveChange = (text = change) => {
    if (!editing) return;
    const parts = parseIngredientLine(text);
    if (!parts.name) clearAway(editing);
    else if (text.trim() !== rowText(editing)) {
      // The row keeps its first item (`editGroceries`), and with it its key on screen
      const id = editing.items[0].id;
      const others = new Set(
        [...(listed?.open ?? []), ...(listed?.ticked ?? [])]
          .filter((row) => !row.items.some((item) => item.id === id))
          .map((row) => row.key),
      );
      setRenamed((current) => [...current, { id, key: editing.key, others }]);
      const name = savedName(parts.name, parts.amount);
      setSaving((current) => ({
        items,
        rows: new Map(current?.items === items ? current.rows : []).set(
          editing.key,
          { name, amount: parts.amount, unit: parts.unit },
        ),
      }));
      edit(editing, {
        name: savedName(parts.name, parts.amount),
        amount: parts.amount,
        unit: parts.unit,
      });
    }
  };
  // The rows one can move through with the arrows: every row of the list, those crossed off in place too (a crossed-off
  // row is changed like any other and keeps its check)
  const writable = open;
  const goTo = (target: GroceryRow | "new" | null) => {
    if (target === "new") {
      activate("new");
      newLine.current?.focus();
    } else if (target) startEditing(target);
  };
  const step = (direction: "up" | "down") => {
    if (active === "insert") {
      // Leaving the new line saves what is in it; an empty one closes
      const under = insertedUnder;
      const at = under
        ? writable.findIndex((row) => row.key === under.key)
        : -1;
      if (inserted.trim()) addInserted(inserted, false);
      closeInsert();
      goTo(
        direction === "up"
          ? (writable[at] ?? null)
          : (writable[at + 1] ?? "new"),
      );
      return;
    }
    if (active === "new") {
      // What was typed stays in the docked line for later; ↑ leads into the last row
      if (direction === "up") goTo(writable[writable.length - 1] ?? null);
      return;
    }
    if (!editing) return;
    const at = writable.findIndex((row) => row.key === editing.key);
    saveChange();
    // A ticked row being changed isn't among the lines to move through: the arrows just close it
    if (at < 0) {
      activate(null);
      return;
    }
    // The docked line is past the last row
    goTo(
      direction === "up"
        ? (writable[at - 1] ?? null)
        : (writable[at + 1] ?? "new"),
    );
  };

  // ---- Suggestions ----

  const shown = suggestions.rows;
  const take = (index: number) => {
    const entry = shown[index];
    if (!entry) return;
    if (active === "new") {
      if (entry.source === "typed") return addLine(line);
      // On the list already: added once more all the same, as a line of its own
      addLine(withSuggestion(written(line), entry.name, language));
      return;
    }
    // A row's line (changed, or new under a row): the suggestion goes into it, and the line stays open to go on
    if (active === "insert")
      setInserted(
        entry.source === "typed"
          ? inserted
          : withSuggestion(written(inserted), entry.name, language),
      );
    else
      setChange(
        entry.source === "typed"
          ? change
          : withSuggestion(written(change), entry.name, language),
      );
  };
  const onReturn = () => {
    if (active === "new") {
      // What was just added and is still shown while its row arrives counts as nothing written: Return again doesn't
      // add it twice
      if (!writing.trim()) {
        // Nothing written: the keyboard goes
        newLine.current?.blur();
        Keyboard.dismiss();
        return;
      }
      return addLine(writing);
    }
    if (active === "insert") {
      // Empty: the new line closes. Otherwise what was typed goes there, and the line moves under it to go on
      if (!inserted.trim()) {
        closeInsert();
        activate(null);
        insertLine.current?.blur();
        Keyboard.dismiss();
        return;
      }
      addInserted(inserted, true);
      return;
    }
    // A row being changed is saved, and a new line opens under it, the last row's too (the docked line adds at the top)
    if (!editing) return;
    const at = writable.findIndex((row) => row.key === editing.key);
    saveChange();
    if (at < 0) {
      activate(null);
      return;
    }
    // An emptied row goes; the new line then opens under the row above it
    const under = parseIngredientLine(change).name ? editing : writable[at - 1];
    if (under) insertBelow(under);
    else goTo("new");
  };
  const onTab = () => {
    if (suggestions.tab === null || !shown.length) return active !== "new";
    // On the empty line at the end Tab adds the name at once. In a row's line (a row being changed, or the new line
    // under a row) it only finishes the name; Return or leaving the line saves it
    take(suggestions.tab);
    return true;
  };
  const onFill = () => {
    const tab = suggestions.tab === null ? null : shown[suggestions.tab];
    if (!tab || tab.source === "typed") return;
    const filled = withSuggestion(
      written(
        active === "new" ? line : active === "insert" ? inserted : change,
      ),
      tab.name,
      language,
    );
    if (active === "new") setLine(filled);
    else if (active === "insert") setInserted(filled);
    else setChange(filled);
  };
  const onArrow = (direction: "up" | "down") => {
    step(direction);
    return true;
  };
  const onBackspaceEmpty = () => {
    if (active === "insert") {
      // The empty new line closes, and the caret goes to the end of the row above it
      const under = insertedUnder;
      closeInsert();
      goTo(under ?? null);
      return;
    }
    // On the empty docked line it does nothing: an empty field's Backspace is a common slip, and the last row may be far
    // out of view
    if (active === "new") return;
    if (!editing) return;
    // An emptied line goes, without a toast, and the caret moves to the end of the line above
    const at = writable.findIndex((row) => row.key === editing.key);
    clearAway(editing);
    goTo(writable[at - 1] ?? "new");
  };

  // The chips over the docked line while a line is written, on every device. On an on-screen keyboard they serve every
  // line, and with nothing typed they show what was bought before. With a real keyboard they serve the docked line only
  // (a row being changed is elsewhere on the page) and come once something is typed (the docked line has the focus as
  // the list opens there, which is no writing yet)
  const chipEntries = useMemo(() => {
    // Only with an on-screen keyboard: with a real one Tab completes the name in the line, and chips would say it twice
    if (!active || !items || !keyboardUp) return [];
    if (
      (active === "new" && !writing.trim()) ||
      (active === "insert" && !inserted.trim())
    ) {
      return boughtBeforeFor(history, "", items).map((entry) => ({
        name: entry.name,
        source: "history" as const,
        onList: false,
        typed: false,
      }));
    }
    // In a row's line (changed, or new under a row) what was typed is in the line already: no chip for it
    return shown
      .filter((entry) => active === "new" || entry.source !== "typed")
      .map((entry) => ({
        name: entry.name,
        source: entry.source,
        onList: entry.onList,
        typed: entry.source === "typed",
      }));
  }, [active, items, writing, inserted, history, shown, keyboardUp]);
  const onChip = (key: string) => {
    const index = Number(key);
    const entry = chipEntries[index];
    if (!entry) return;
    if (active === "new" && !line.trim()) return addLine(entry.name);
    // On the list already: added once more, like any other (its check only says it is there)
    take(index);
  };

  // ---- What is shown ----

  // The atlas's scenes that need the list: the second row crossed off in place, the second row removed with Undo,
  // every row ticked off as on a later visit (not kept in place)
  const [scenes, setScenes] = useState(() => ({
    crossedOff: atlasScene("crossedOff"),
    undo: atlasScene("undo"),
    allTicked: atlasScene("allTicked"),
  }));
  if ((scenes.crossedOff || scenes.undo || scenes.allTicked) && writable[1]) {
    setScenes({ crossedOff: false, undo: false, allTicked: false });
    if (scenes.crossedOff) toggle(writable[1], true);
    if (scenes.undo) removeRows([writable[1]]);
    // In one write, so the picture doesn't wait on a row at a time
    if (scenes.allTicked)
      tick(
        { ...writable[0], items: writable.flatMap((entry) => entry.items) },
        true,
      );
  }
  const swipeScene = atlasScene("swipeReady")
    ? "ready"
    : atlasScene("swipe")
      ? "held"
      : undefined;

  // The atlas's editing scene: the first row being changed, once there is a list
  const [shownEditing, setShownEditing] = useState(() => atlasScene("editing"));
  if (shownEditing && writable[0]) {
    setShownEditing(false);
    // Only for the picture: set without the blur bookkeeping, which can't be touched while drawing
    setActive(writable[0].key);
    setChange(`${rowText(writable[0]).slice(0, -2)}`);
  }

  // The atlas's scene with a new line under the second row, a few letters in it
  const [shownInserting, setShownInserting] = useState(() =>
    atlasScene("inserting"),
  );
  if (shownInserting && writable[1]) {
    setShownInserting(false);
    setInsertAfter([writable[1].items[0].id]);
    setInserted(language === "de" ? "Zwie" : "Oni");
    setActive("insert");
  }

  // What a row does, for the rows to call by their key: one function that never changes, so a row only renders again
  // when what it shows changes (not on every tick, fold or keyboard of the screen). The row is looked up when it is
  // pressed, so it is never one from an earlier render
  const latest = useRef({
    rows: [] as GroceryRow[],
    toggle,
    startEditing,
    removeRows,
  });
  useLayoutEffect(() => {
    latest.current = {
      rows: [...open, ...(rows?.ticked ?? [])],
      toggle,
      startEditing,
      removeRows,
    };
  });
  const act = useCallback((what: RowAction, key: string) => {
    const now = latest.current;
    const entry = now.rows.find((row) => row.key === key);
    if (!entry) return;
    if (what === "tick" || what === "untick")
      now.toggle(entry, what === "tick");
    else if (what === "edit") now.startEditing(entry);
    else now.removeRows([entry]);
  }, []);

  const row = (entry: GroceryRow) => {
    if (editing?.key === entry.key)
      return {
        key: entry.key,
        raised: true,
        node: (
          <View style={styles.writing}>
            <ListLine
              ref={rowLine}
              mark={entry.ticked ? "ticked" : "open"}
              size={rowSize}
              autoFocus
              value={change}
              onChangeText={typeIn}
              // A line being changed and emptied says nothing: it isn't a new line, and leaving it removes it
              placeholder=""
              label={t("groceries.edit", { name: entry.name })}
              ghost={
                keyboard === "physical"
                  ? suggestions.ghost || undefined
                  : undefined
              }
              tabLabel={t("groceries.keyTab")}
              onReturn={onReturn}
              onTab={onTab}
              onFill={onFill}
              onArrow={onArrow}
              onBackspaceEmpty={onBackspaceEmpty}
              // Escape leaves the line as it was
              onEscape={() => {
                activate(null);
                rowLine.current?.blur();
              }}
              onBlur={() => {
                // Leaving the line saves it, unless the writing already moved on (a press in its card keeps the focus)
                if (activeNow.current !== entry.key) return;
                saveChange();
                activate(null);
              }}
            />
          </View>
        ),
      };
    const shownAs = saving?.rows.get(entry.key) ?? entry;
    const amount = groceryQuantity(shownAs, language);
    return {
      key: entry.key,
      node: (
        <GroceryRowView
          rowKey={entry.key}
          value={cleared.has(entry.key) ? undefined : amount || undefined}
          label={
            cleared.has(entry.key)
              ? ""
              : shownIngredientName(shownAs.name, Boolean(amount))
          }
          name={entry.name}
          checked={entry.ticked}
          preview={
            swipeScene && writable[1]?.key === entry.key
              ? swipeScene
              : undefined
          }
          hasTouch={hasTouch}
          act={act}
        />
      ),
    };
  };

  if (!rows) return null;
  const any = open.length + rows.ticked.length > 0;
  // Writing on an on-screen keyboard: a line is being written and the keyboard came up for it (put away with Android's
  // back, the line keeps its focus while the page goes back to reading: the tab bar returns, the chips go). A real
  // keyboard, on a tablet too, brings none up: nothing moves, and the line shows the faint rest of a name instead
  const writingOnScreen = active !== null && keyboardUp;

  const menu = (
    <Menu
      label={t("detail.more")}
      closeLabel={t("common.close")}
      actions={[
        {
          label: t("groceries.removeAll"),
          icon: TrashIcon,
          destructive: true,
          onPress: async () => {
            const sure = await confirmDestructive({
              title: t("groceries.removeAllTitle"),
              message: t("groceries.removeAllText"),
              actionLabel: t("groceries.removeAll"),
              cancelLabel: t("common.cancel"),
            });
            if (sure) removeRows([...open, ...rows.ticked]);
          },
        },
      ]}
    />
  );

  const dockedLine = (
    <ListLine
      ref={placeNewLine}
      // With a real keyboard the list is ready to write in as it opens; on a phone it waits for a tap
      autoFocus={atlasScene("typing") || atlasScene("onList")}
      value={line}
      onChangeText={typeIn}
      placeholder={t("groceries.emptyLine")}
      noHover
      ghost={
        keyboard === "physical" && active === "new"
          ? suggestions.ghost || undefined
          : undefined
      }
      tabLabel={t("groceries.keyTab")}
      onFocus={() => {
        if (activeNow.current !== "new") activate("new");
      }}
      onBlur={() => {
        if (activeNow.current === "new") activate(null);
      }}
      onReturn={onReturn}
      onTab={onTab}
      onFill={onFill}
      onArrow={onArrow}
      onBackspaceEmpty={onBackspaceEmpty}
      onEscape={() => {
        activate(null);
        newLine.current?.blur();
      }}
    />
  );

  // The new line under a row: a row still to be written, with the row's own box and no words (not the empty line's
  // dashed plus). It opens its room under the row like any row arriving, and moves down with each one added there
  const insertItem = {
    key: `insert-${insertCount}`,
    raised: true,
    node: (
      <View style={styles.writing}>
        <ListLine
          ref={insertLine}
          mark="open"
          size={rowSize}
          autoFocus
          value={inserted}
          onChangeText={typeIn}
          placeholder=""
          label={t("groceries.newItem")}
          ghost={
            keyboard === "physical" && active === "insert"
              ? suggestions.ghost || undefined
              : undefined
          }
          tabLabel={t("groceries.keyTab")}
          onFocus={() => {
            if (activeNow.current !== "insert") activate("insert");
          }}
          onBlur={() => {
            // Left (a click elsewhere): what was written in it is added there, and it closes
            if (activeNow.current !== "insert") return;
            if (inserted.trim()) addInserted(inserted, false);
            closeInsert();
            activate(null);
          }}
          onReturn={onReturn}
          onTab={onTab}
          onFill={onFill}
          onArrow={onArrow}
          onBackspaceEmpty={onBackspaceEmpty}
          // Escape closes it without adding
          onEscape={() => {
            activate(null);
            closeInsert();
            insertLine.current?.blur();
          }}
        />
      </View>
    ),
  };

  const removedTitle = removed
    ? removed.rows.length === 1
      ? t("groceries.removedOne", {
          name: shownIngredientName(removed.rows[0].name, false),
        })
      : t("groceries.removed", { count: removed.rows.length })
    : "";
  const undoAction = { label: t("groceries.undo"), onPress: undo };

  // What was ticked off is behind a switch after the list, the ticked rows opening below it, the last ticked first. Their
  // room opens quickly and they come in one after the other from the switch down; folded, they go one after the
  // other from the far end, and only then their empty room closes
  const shownTicked = tickedOpen || folding ? rows.ticked : [];
  const tickedItems = shownTicked.map((entry, index) => {
    const item = row(entry);
    const at = unfolded.indexOf(entry.key);
    // Counted from the switch: coming in, the nearest first; going, the farthest first
    const delay =
      (folding ? shownTicked.length - 1 - index : at < 0 ? 0 : index) *
      unfoldStep;
    return {
      // Their room opens like any row's (quickly, as the list folds), so a list resting on the line rises with it
      ...item,
      node: (
        <Appear
          leaving={folding}
          delay={delay}
          distance={-4}
          duration={folding ? motion.quick : motion.fast}
        >
          {item.node}
        </Appear>
      ),
    };
  });
  const tickedLine = rows.ticked.length
    ? [
        {
          key: "ticked-line",
          node: (
            <View style={styles.tickedLine}>
              <FoldLine
                label={t("groceries.tickedOff", { count: rows.ticked.length })}
                open={tickedOpen}
                onToggle={() => {
                  if (tickedOpen && !stillLayout)
                    setFoldingRows(rows.ticked.length);
                  else {
                    setFoldingRows(0);
                    setUnfolded(rows.ticked.map((entry) => entry.key));
                  }
                  setTickedOpen(!tickedOpen);
                }}
                action={{
                  label: t("groceries.clearTicked"),
                  onPress: () => removeRows(rows.ticked),
                }}
              />
            </View>
          ),
        },
      ]
    : [];
  // Nothing on the list at all (once it is known): the card, which goes as the first item comes, its room closing as
  // that row's opens
  const emptyCard =
    items && items.length === 0
      ? [
          {
            key: "empty",
            node: (
              <View style={styles.empty}>
                <Card>
                  <EmptyState
                    icon={BasketIcon}
                    title={t("groceries.emptyTitle")}
                    text={t("groceries.emptyText")}
                  />
                </Card>
              </View>
            ),
          },
        ]
      : [];
  // Everything on the list ticked off (on a later visit: rows ticked now stay where they are): one quiet line says so
  // above the switch, and goes the same way as the empty card as soon as something is to buy again
  const doneLine =
    items && items.length > 0 && open.length === 0
      ? [
          {
            key: "done",
            node: (
              // As tall as a row, its check where a row's box is
              <View style={styles.doneLine}>
                <EmptyState
                  inline
                  icon={CheckCircleIcon}
                  title={t("groceries.allTicked")}
                />
              </View>
            ),
          },
        ]
      : [];
  // The list's end keeps the dock's room: the last mark (a row's box, or the fold line's switch when it is last) ends
  // the page's own side room (`pagePadding`) above the dock, so the list stands as far from it as from the window's
  // sides. The page's room for the tab bar ends with the air `useFloatingLayout().room` keeps (`spacing.xl`), which this
  // takes back. Undo floats over the list's end and keeps no room. The fold line's mark and a row's box sit a little
  // apart from their edges, so the room changes by that as the ticked rows come and go, with their room
  const foldLast = rows.ticked.length > 0 && shownTicked.length === 0;
  const foldMarkRoom = tickedLinePad + foldLineMarkRoom;
  const deepestMark = Math.max(foldMarkRoom, listMarkRoom);
  const list = (
    <>
      <Presence
        items={[
          ...doneLine,
          ...open.flatMap((entry) =>
            insertedUnder?.key === entry.key
              ? [row(entry), insertItem]
              : [row(entry)],
          ),
        ]}
      />
      <Presence items={[...tickedLine, ...tickedItems]} quick />
      {/* The docked line's room at the end (and the chips' over it while they show without an on-screen keyboard; on
          one, `Screen docked` keeps theirs) */}
      <EndRoom
        height={
          dock.line +
          floating.lineGap +
          pagePadding +
          (writingOnScreen ? 0 : dock.chips) -
          spacing.xl -
          deepestMark
        }
        known={dock.line > 0}
      />
      <EndRoom
        height={deepestMark - (foldLast ? foldMarkRoom : listMarkRoom)}
        time={quickRoomTime}
      />
    </>
  );

  return (
    <StillLayout.Provider value={stillLayout}>
      <Screen
        // A line added in the docked line goes to the top: the page glides there
        glideKey={glides}
        // On a touch screen a list with room to spare rests on the docked line, where the thumb and the writing are; a
        // longer one opens at its top as always. With a mouse it hangs from the title
        fillWindow={hasTouch}
        liftWithKeyboard
        // On the keyboard the page's end clears the chips and the line, with a step of air: beyond the line's own room
        // (kept at the end anyway), the chips, the keyboard's gap instead of the tab bar's, and what `Screen` takes back
        docked={
          writingOnScreen
            ? dock.chips +
              floating.keyboardGap -
              floating.lineGap +
              spacing.xs +
              2 * spacing.m
            : 0
        }
        floating="bar"
      >
        <Stack.Screen
          options={{
            // Beside the title where it is in the content; in the navigation bar on a phone
            headerRight:
              any && compact
                ? () => <HeaderActions>{menu}</HeaderActions>
                : undefined,
          }}
        />
        <PageHeader
          title={t("groceries.title")}
          trailing={any ? menu : undefined}
        />
        {/* With nothing on the list, the card is under the title; it goes as the first row arrives */}
        {/* One block of the page, without the page's gap between blocks, so nothing is left as the card goes: the
            card (with its own room below it) and the list, which on a touch screen rests at the block's end */}
        <View style={hasTouch && styles.fill}>
          <Presence items={emptyCard} />
          {/* Until the docked line is measured its room at the end isn't known: on a touch screen the list waits
              unseen rather than showing a frame too low */}
          <View
            style={
              hasTouch && [styles.atEnd, dock.line === 0 && styles.unmeasured]
            }
          >
            {list}
          </View>
        </View>
      </Screen>
      <DockedLine
        onKeyboard={writingOnScreen}
        // On the keyboard the row keeps its height while it has no chips, so nothing jumps; elsewhere it opens only for some
        chips={
          writingOnScreen || chipEntries.length
            ? {
                options: chipEntries.map((entry, index) => ({
                  key: String(index),
                  label: entry.typed
                    ? entry.name
                    : shownIngredientName(entry.name, false),
                  icon: entry.onList
                    ? CheckIcon
                    : entry.source === "history"
                      ? ClockIcon
                      : PlusIcon,
                })),
                onSelect: onChip,
              }
            : undefined
        }
        onPressPaper={() => newLine.current?.focus()}
        onHeight={setDock}
        // Undo rises above the line (and the chips over it)
        above={
          <Toast
            visible={removed !== null}
            inBar="row"
            title={removedTitle}
            action={undoAction}
          />
        }
      >
        {dockedLine}
      </DockedLine>
    </StillLayout.Provider>
  );
}

type RowAction = "tick" | "untick" | "edit" | "remove";

type GroceryRowViewProps = {
  rowKey: string;
  value: string | undefined;
  label: string;
  name: string;
  checked: boolean;
  preview: "ready" | "held" | undefined;
  hasTouch: boolean;
  act: (what: RowAction, key: string) => void;
};

/**
 * A row still to buy or ticked: a `CheckRow` to tick, hold or swipe away. Memoized on what it shows, so the screen
 * changing around it (another row ticked, the ticked ones folding, the keyboard) doesn't render every row again.
 */
const GroceryRowView = memo(function GroceryRowView({
  rowKey,
  value,
  label,
  name,
  checked,
  preview,
  hasTouch,
  act,
}: GroceryRowViewProps) {
  const { t } = useLanguage();
  return (
    <SwipeAway
      removeLabel={t("groceries.removeItem")}
      onRemove={() => act("remove", rowKey)}
      preview={preview}
    >
      <CheckRow
        size={rowSize}
        valueWeight="regular"
        value={value}
        label={label}
        checked={checked}
        onChange={(ticked) => act(ticked ? "tick" : "untick", rowKey)}
        onLongPress={() => act("edit", rowKey)}
        // With a mouse there is no holding or swiping: a pencil and a cross show while the row is hovered
        trailingSize="row"
        trailing={
          hasTouch ? undefined : (
            <View style={styles.rowButtons} {...hoverGroup.reveal}>
              <IconButton
                size="row"
                tone="muted"
                icon={PencilSimpleIcon}
                label={t("groceries.edit", { name })}
                onPress={() => act("edit", rowKey)}
              />
              <IconButton
                size="row"
                tone="muted"
                icon={XIcon}
                label={t("groceries.removeNamed", { name })}
                onPress={() => act("remove", rowKey)}
              />
            </View>
          )
        }
      />
    </SwipeAway>
  );
});

/**
 * The docked line's room at the list's end: it changes (the chips over the line coming and going) like a row's room.
 * Until the dock has measured itself (`known`) there is nothing to glide from: its first height is there at once, so a
 * list resting on the line doesn't move as the page opens.
 */
function EndRoom({
  height: wanted,
  time = roomTime,
  known = true,
}: {
  height: number;
  time?: number;
  known?: boolean;
}) {
  const reduce = useLayoutReduceMotion();
  const height = Math.max(0, wanted);
  const [room] = useState(() => new Animated.Value(height));
  const settled = useRef(known);
  useEffect(() => {
    const first = !settled.current;
    if (known) settled.current = true;
    if (reduce || first || !known) {
      room.setValue(height);
      return;
    }
    const change = Animated.timing(room, {
      toValue: height,
      duration: time,
      easing: roomCurve,
      useNativeDriver: false,
    });
    change.start();
    return () => change.stop();
  }, [height, time, known, reduce, room]);
  return <Animated.View style={{ height: room }} />;
}

// How long after the one nearer the switch each ticked row comes in as they unfold (and goes, from the far end, as they fold)
const unfoldStep = 10;
/** How long the ticked rows take to go one after the other, before their room closes. */
const foldTime = (rows: number) => rows * unfoldStep + motion.quick;

// Above and below the switch line
// The rows' size, and the room above and below their box
const rowSize: ControlSize = "default";
const listMarkRoom = checkRowMarkRoom(rowSize);
// Above and below the fold line: its switch's track as far from a box as one box is from the next (the rows' own step)
const tickedLinePad = listMarkRoom - foldLineMarkRoom;
// Trying the list without its own layout motion: rows, rooms, the page, the dock and the tab bar jump; a tick and the
// switch still move (`StillLayout`)
const stillLayout = true;

const styles = StyleSheet.create({
  // A line being written, with its card floating over what comes after it
  writing: { zIndex: 2 },
  // The pencil and the cross a row shows while hovered (with a mouse)
  rowButtons: { flexDirection: "row", gap: rowButtonGap },
  // The step between rows around the switch line: from the box above to the line, and from the line to the box below
  tickedLine: { paddingVertical: tickedLinePad },
  // On a touch screen the list rests at the page's end while there is room to spare (`Screen fillWindow`)
  fill: { flexGrow: 1 },
  // From an inline empty state's small row to a list row's height
  doneLine: { paddingVertical: listMarkRoom - checkRowMarkRoom("small") },
  atEnd: { marginTop: "auto" },
  unmeasured: { opacity: 0 },
  // What the page keeps above the docked line while Undo shows there: Undo and the dock's gap over it
  // The empty card, a step under the title (its room is what closes as the first row comes)
  empty: { paddingTop: spacing.xs },
});
