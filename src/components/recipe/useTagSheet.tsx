// A tag's sheet and the toast after it, for every place a tag can be changed from: the Tags page in Settings, holding
// a tag in the overview's filters, holding a tag on a recipe page. The page puts `sheet` in and its own `Toast` with
// `toast` spread in, wherever its toasts go.
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { TagSheet } from '@/components/recipe/TagSheet';
import { roomTime, SheetPresence } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { useOnKnob } from '@/lib/knobs';
import { useOpened, WhenOpened } from '@/lib/useOpened';
import type { TagCount } from '@/lib/tags';
import { useTagChanges, useTagRecipes, type TagOutcome } from '@/lib/useTags';
import type { Recipe } from '@/types/recipe';
import { motion } from '@/theme';

type Options = {
  /** The page asks for the translations it shows itself (the overview, a recipe page): the sheet uses those it has. */
  kept?: boolean;
  /** A recipe whose set the tags are of (a recipe page); else the set the overview shows. */
  of?: Pick<Recipe, 'collectionId'>;
  /** After a change: what `from` is called now (null: gone), for a page that holds on to a tag. */
  onRenamed?: (from: string, to: string | null) => void;
  /** After Undo put the tags back: a page puts back what it held on to before the change. */
  onUndone?: () => void;
  /**
   * The page's knobs (src/lib/knobs.ts) for its tag sheet: `sheet` opens the sheet of `knobTag` (`merge`: with another
   * tag's name typed in), `changed` shows the toast after a merge. Missing where the page has none.
   */
  knobs?: { sheet?: string; changed?: string };
  /** The tag the knobs open, one of the made-up recipes' (src/lib/atlas/fixtures.ts). */
  knobTag?: string;
};

export type TagSheetState = {
  /** The tags with their counts, held still while a change is written; null while loading. */
  tags: TagCount[] | null;
  /** How many recipes the tags are of; null while loading. */
  recipeCount: number | null;
  /** False in a set the person may only view: no tag opens a sheet. */
  editable: boolean;
  /** The tag that just took the place of another (a rename, or its undo), for a list that shows it without arriving. */
  jump: string | null;
  /** Opens a tag's sheet (as shown); does nothing for a tag that isn't there or in a set only viewed. */
  open: (tag: string) => void;
  sheet: ReactNode;
  /** For the page's `Toast`: whether it shows, its title and its Undo. */
  toast: { visible: boolean; title: string; action: { label: string; onPress: () => void } };
};

export function useTagSheet({ kept = false, of, onRenamed, onUndone, knobs, knobTag = 'veggie' }: Options = {}): TagSheetState {
  const { t, language } = useLanguage();
  const { recipes, tags: current, collection, editable, reload } = useTagRecipes({ of, shown: kept ? 'kept' : true });
  const { change, undo } = useTagChanges(recipes, current);
  // While a change is written recipe by recipe, what shows the tags stays as it was, then takes the result in one step
  const [held, setHeld] = useState<TagCount[] | null>(null);
  const tags = held ?? current;
  const [jump, setJump] = useState<string | null>(null);
  // Which sheet is open, not state of the page: opening or closing one would render all of it again just as it should move
  const opened = useOpened<string>();
  const setOpen = opened.set;
  const [outcome, setOutcome] = useState<TagOutcome | null>(null);
  useEffect(() => setOpen(knobs?.sheet ? knobTag : null), [knobs?.sheet, knobTag, setOpen]);
  useOnKnob(knobs?.changed, (value) =>
    setOutcome(value === 'merged' ? { kind: 'merged', from: knobTag, to: language === 'de' ? 'vegetarisch' : 'vegetarian', applied: [] } : null),
  );
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      clearTimeout(hide.current ?? undefined);
      clearTimeout(settle.current ?? undefined);
    },
    [],
  );

  /** Writes a change (or an undo) with the tags held, then lets them take it in one step. */
  async function run<T>(work: () => Promise<T>, arriving: (result: T) => string | null): Promise<T> {
    setHeld(tags);
    try {
      const result = await work();
      await reload();
      setJump(arriving(result));
      clearTimeout(settle.current ?? undefined);
      settle.current = setTimeout(() => setJump(null), roomTime);
      return result;
    } finally {
      setHeld(null);
    }
  }

  async function apply(from: string, to: string | null) {
    const next = await run(
      () => change(from, to),
      (result) => (result?.kind === 'renamed' ? result.to : null),
    );
    setOpen(null);
    // Nothing written (each recipe changed meanwhile, by a sync): what shows the tags shows how things are, and no toast
    // says otherwise
    if (!next?.applied.length) return;
    onRenamed?.(next.from, next.to);
    setOutcome(next);
    clearTimeout(hide.current ?? undefined);
    hide.current = setTimeout(() => setOutcome(null), motion.toast);
  }

  return {
    tags,
    recipeCount: recipes?.length ?? null,
    editable,
    jump,
    open: (tag) => {
      if (editable && tags?.some((entry) => entry.tag === tag)) setOpen(tag);
    },
    sheet: (
      <WhenOpened opened={opened}>
        {(open) => {
          const entry = open && tags ? tags.find(({ tag }) => tag === open) : undefined;
          return (
            <SheetPresence>
              {entry && tags ? (
                <TagSheet
                  key={knobs?.sheet ?? 'real'}
                  tag={entry.tag}
                  count={entry.count}
                  tags={tags}
                  others={collection?.others ?? []}
                  initialName={knobs?.sheet === 'merge' && entry.tag === knobTag ? (language === 'de' ? 'vegetarisch' : 'vegetarian') : undefined}
                  onRename={(to) => apply(entry.tag, to)}
                  onDelete={() => apply(entry.tag, null)}
                  onClose={() => setOpen(null)}
                />
              ) : null}
            </SheetPresence>
          );
        }}
      </WhenOpened>
    ),
    toast: {
      visible: outcome !== null,
      title: outcome ? t(`tags.${outcome.kind}`) : '',
      action: {
        label: t('tags.undo'),
        onPress: () => {
          const done = outcome;
          clearTimeout(hide.current ?? undefined);
          setOutcome(null);
          if (!done) return;
          // Undoing a rename brings the old name back in its place the same way
          run(
            () => undo(done),
            () => (done.kind === 'renamed' ? done.from : null),
          ).then(() => onUndone?.());
        },
      },
    },
  };
}
