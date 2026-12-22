import { Redirect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, DeviceFrame, Panes, Select, Text, Toggle, type SelectOption } from '@/components/ui';
import { useLanguage, type LanguagePreference } from '@/i18n';
import { breakpointOf } from '@/lib/atlas/breakpoints';
import { atlasGroups } from '@/lib/atlas/screens';
import { devHandleName, type DevHandle } from '@/lib/devBridge';
import { showDevTools } from '@/lib/devTools';
import { componentKnobs, type Knob, type KnobValues } from '@/lib/knobs';
import { browserStorage } from '@/lib/testProfile';
import { colors, spacing } from '@/theme';

/** The chip that sets a knob back to real (ChoiceChips' empty key would read as "none"). */
const realKey = '~real';
const recipeSets = ['mine', 'none', 'some', 'many'] as const;
type RecipeSet = (typeof recipeSets)[number];
const widths = ['fill', '390', '768', '1280'] as const;
type Width = (typeof widths)[number];

/** What the panel keeps between pages and reloads: the browser's own storage, whatever test profile the tab has. */
type Stored = { knobs: KnobValues; reduce: boolean; width: Width; recipes: RecipeSet };
const storageKey = 'recipebuddy.devPanel';
const start: Stored = { knobs: {}, reduce: false, width: 'fill', recipes: 'mine' };

function readStored(): Stored {
  try {
    return { ...start, ...(JSON.parse(browserStorage()?.getItem(storageKey) ?? 'null') as Partial<Stored> | null) };
  } catch {
    return start;
  }
}

function writeStored(stored: Stored) {
  try {
    browserStorage()?.setItem(storageKey, JSON.stringify(stored));
  } catch {
    // Not kept: the next page starts real
  }
}

const screens = atlasGroups.flatMap((group) => group.screens);

/** A screen's knobs or a component's, by its key. */
function ownerKnobs(owner: string): Knob[] {
  return screens.find((screen) => screen.key === owner)?.knobs ?? componentKnobs[owner] ?? [];
}

/** The page the frame shows, for a set of recipes: the made-up ones are filled in by the atlas's frame page first. */
function frameSrc(path: string, recipes: RecipeSet, ownProfile: string | null): string {
  if (recipes === 'mine') {
    const url = new URL(path, 'http://app');
    if (ownProfile) url.searchParams.set('testProfile', ownProfile);
    return `${url.pathname}${url.search}`;
  }
  return `/dev/frame?testProfile=dev-${recipes}&data=${recipes}&to=${encodeURIComponent(path)}`;
}

const noop = () => () => {};

/** A value of the app inside the frame, followed while it is there. */
function useFrameValue<T>(store: { get: () => T; subscribe: (listener: () => void) => () => void } | undefined, fallback: T): T {
  return useSyncExternalStore(store?.subscribe ?? noop, store?.get ?? (() => fallback), () => fallback);
}

/**
 * The dev panel (⇧D on any page, where the developer tools show; web only): the page in a frame on the left and,
 * beside it like a browser's developer tools, everything it can be switched to: the knobs of its screen and of the
 * components on it (src/lib/knobs.ts) with the atlas's states as ready-made sets of them, the recipes, the width, the
 * language and reduced motion. The line between them drags, so the page is tried at every width; the page stays live
 * and its knobs follow it from page to page. ⇧D goes back to the page alone.
 */
export default function DevPanel() {
  const { t } = useLanguage();
  const params = useLocalSearchParams<{ path?: string; profile?: string }>();
  const ownProfile = params.profile || null;
  const [stored, setStored] = useState(readStored);
  const [path, setPath] = useState(() => params.path || '/');
  // The frame's address, set when the panel opens and when the recipes change; the page inside moves on by itself
  const [src, setSrc] = useState(() => frameSrc(params.path || '/', readStored().recipes, ownProfile));
  const [handle, setHandle] = useState<DevHandle | undefined>(undefined);
  const [frameWidth, setFrameWidth] = useState(0);

  const update = useCallback((change: Partial<Stored>) => {
    setStored((current) => {
      const next = { ...current, ...change };
      writeStored(next);
      return next;
    });
  }, []);

  // Each load of the frame: wait for the app inside to offer its handle, then give it what is switched
  const onLoad = useCallback((inside: Window | null) => {
    setHandle(undefined);
    if (!inside) return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      let found: DevHandle | undefined;
      try {
        found = (inside as unknown as Record<string, DevHandle | undefined>)[devHandleName];
      } catch {
        found = undefined;
      }
      if (!found && tries < 300) return;
      clearInterval(timer);
      if (!found) return;
      const now = readStored();
      found.knobs.setAll(now.knobs);
      found.motion.set(now.reduce);
      setHandle(found);
    }, 100);
  }, []);

  // What is switched inside is kept, so the next page and a reload start the same way; and the page it is on, for the
  // recipes to change on it and for going back to it alone
  useEffect(() => {
    if (!handle) return;
    const keepKnobs = handle.knobs.subscribe(() => update({ knobs: handle.knobs.get() }));
    const followPath = () => {
      const now = handle.path.get();
      if (now && !now.startsWith('/dev/frame')) setPath(now);
    };
    followPath();
    const keepPath = handle.path.subscribe(followPath);
    return () => {
      keepKnobs();
      keepPath();
    };
  }, [handle, update]);
  const values = useFrameValue(handle?.knobs, stored.knobs);
  const shown = useFrameValue(handle?.knobs.shown, [] as string[]);
  const language = useFrameValue(handle?.language, 'system' as LanguagePreference);

  // ⇧D here, or in the frame (it asks the panel): the page alone, with the recipes it shows
  const leave = useCallback(() => {
    const url = new URL(path, window.location.origin);
    url.searchParams.set('testProfile', stored.recipes === 'mine' ? (ownProfile ?? '') : `dev-${stored.recipes}`);
    window.location.assign(`${url.pathname}${url.search}`);
  }, [path, stored.recipes, ownProfile]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as Partial<HTMLElement> | null;
      if (typeof target?.closest === 'function' && target.closest('input, textarea, [contenteditable="true"]')) return;
      if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || event.key.toLowerCase() !== 'd') return;
      event.preventDefault();
      leave();
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && (event.data as { type?: string } | null)?.type === 'recipebuddy-dev-leave') leave();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
    };
  }, [leave]);

  // Screens first (the last one is the page in front), then the components on it, each once
  const owners = useMemo(() => {
    const unique = [...new Set(shown)].filter((owner) => ownerKnobs(owner).length > 0);
    const isScreen = (owner: string) => screens.some((screen) => screen.key === owner);
    return [...unique.filter(isScreen).reverse(), ...unique.filter((owner) => !isScreen(owner))];
  }, [shown]);

  if (!showDevTools) return <Redirect href="/" />;

  const fixed = stored.width === 'fill' ? null : Number(stored.width);
  const panel = (
    <>
      {!handle ? <Text variant="hint">{t('devPanel.connecting')}</Text> : owners.length === 0 ? <Text variant="hint">{t('devPanel.noKnobs')}</Text> : null}
      {handle
        ? owners.map((owner) => <OwnerKnobs key={owner} owner={owner} values={values} handle={handle} />)
        : null}

      <View style={styles.owner}>
        <Text variant="bodyStrong">{t('devPanel.settings')}</Text>
        <View style={styles.lines}>
          <KnobLine
            name={t('devPanel.recipes')}
            options={recipeSets.map((set) => ({ key: set, label: t(`devPanel.sets.${set}`) }))}
            selected={stored.recipes}
            changed={stored.recipes !== 'mine'}
            onSelect={(key) => {
              const recipes = key as RecipeSet;
              update({ recipes });
              setSrc(frameSrc(path, recipes, ownProfile));
            }}
          />
          <KnobLine
            name={t('devPanel.width')}
            options={widths.map((width) => ({ key: width, label: width === 'fill' ? t('devPanel.fill') : `${width} px` }))}
            selected={stored.width}
            changed={stored.width !== 'fill'}
            onSelect={(key) => update({ width: key as Width })}
          />
          <KnobLine
            name={t('devPanel.language')}
            options={[
              { key: 'system', label: t('devPanel.device') },
              { key: 'en', label: 'English' },
              { key: 'de', label: 'Deutsch' },
            ]}
            selected={language}
            changed={language !== 'system'}
            onSelect={(key) => handle?.language.set(key as LanguagePreference)}
          />
        </View>
        <Toggle
          size="small"
          label={t('devPanel.reduceMotion')}
          value={stored.reduce}
          onChange={(reduce) => {
            update({ reduce });
            handle?.motion.set(reduce);
          }}
        />
        <Text variant="hint">{t('devPanel.recipesHint')}</Text>
      </View>
      <Text variant="hint">{t('devPanel.hint')}</Text>
    </>
  );

  return (
    <View style={styles.page}>
      <Panes storageKey="devPanel.panes" right={panel} rightLabel={t('devPanel.resize')}>
        <View style={styles.middle}>
          <View style={styles.size}>
            <Text variant="bodyStrong">{t('atlas.frameWidth', { width: frameWidth })}</Text>
            <Text variant="hint">{t(`atlas.breakpoints.${breakpointOf(frameWidth)}`)}</Text>
          </View>
          <View style={styles.stage}>
            <View
              style={[styles.frame, fixed ? { width: fixed, maxWidth: '100%', alignSelf: 'center' } : null]}
              onLayout={(event) => setFrameWidth(Math.round(event.nativeEvent.layout.width))}
            >
              <DeviceFrame key={src} src={src} title={t('devPanel.frame')} onLoad={onLoad} />
            </View>
          </View>
        </View>
      </Panes>
    </View>
  );
}

/** One screen's or component's knobs: a line for each, its name and a small dropdown, real first; grouped where the
 * knobs say so, and the atlas's states as ready-made sets of them on top. */
function OwnerKnobs({ owner, values, handle }: { owner: string; values: KnobValues; handle: DevHandle }) {
  const { t } = useLanguage();
  const screen = screens.find((item) => item.key === owner);
  const prefix = `${owner}.`;
  const mine = Object.fromEntries(Object.entries(values).filter(([key]) => key.startsWith(prefix)).map(([key, value]) => [key.slice(prefix.length), value]));
  const switched = Object.keys(mine).length > 0;
  // The atlas's states that are knobs only: picking one sets exactly its knobs (a component's too)
  const sets = (screen?.states ?? []).filter((state) => state.knobs && Object.keys(state.knobs).length > 0);
  const full = (knobs: Record<string, string>) => Object.fromEntries(Object.entries(knobs).map(([knob, value]) => [knob.includes('.') ? knob : `${owner}.${knob}`, value]));
  const matches = (knobs: Record<string, string>) => {
    const wanted = full(knobs);
    const owners = new Set([owner, ...Object.keys(wanted).map((key) => key.split('.')[0])]);
    const current = Object.entries(values).filter(([key]) => owners.has(key.split('.')[0]));
    return current.length === Object.keys(wanted).length && current.every(([key, value]) => wanted[key] === value);
  };
  const chosenSet = sets.find((state) => matches(state.knobs ?? {}))?.key ?? realKey;
  // Groups in the order their first knob comes; knobs without one first, under no heading
  const groups: { group?: string; knobs: Knob[] }[] = [];
  for (const knob of ownerKnobs(owner)) {
    const last = groups.find((item) => item.group === knob.group);
    if (last) last.knobs.push(knob);
    else groups.push({ group: knob.group, knobs: [knob] });
  }

  return (
    <View style={styles.owner}>
      <View style={styles.ownerTitle}>
        <Text variant="bodyStrong">{screen ? t(`atlas.screens.${owner}` as never) : t(`knobs.components.${owner}` as never)}</Text>
        {switched ? <Button label={t('devPanel.reset')} variant="text" size="small" fit onPress={() => handle.knobs.reset(owner)} /> : null}
      </View>
      {sets.length > 0 ? (
        <KnobLine
          name={t('devPanel.states')}
          options={[{ key: realKey, label: t('devPanel.real') }, ...sets.map((state) => ({ key: state.key, label: t(`atlas.states.${state.label}` as never) }))]}
          selected={chosenSet}
          changed={chosenSet !== realKey}
          onSelect={(key) => {
            const touched = new Set([owner, ...sets.flatMap((state) => Object.keys(full(state.knobs ?? {})).map((item) => item.split('.')[0]))]);
            const kept = Object.fromEntries(Object.entries(values).filter(([item]) => !touched.has(item.split('.')[0])));
            const state = sets.find((item) => item.key === key);
            handle.knobs.setAll(state?.knobs ? { ...kept, ...full(state.knobs) } : kept);
          }}
        />
      ) : null}
      {groups.map(({ group, knobs }) => (
        <View key={group ?? '~'} style={styles.lines}>
          {group ? <Text variant="groupTitle">{t(`knobs.groups.${group}` as never)}</Text> : null}
          {knobs.map((knob) => (
            <KnobLine
              key={knob.key}
              name={t(`knobs.names.${knob.key}` as never)}
              options={[{ key: realKey, label: t('devPanel.real') }, ...knob.options.map((option) => ({ key: option, label: t(`knobs.options.${option}` as never) }))]}
              selected={mine[knob.key] ?? realKey}
              changed={mine[knob.key] !== undefined}
              onSelect={(key) => handle.knobs.set(`${prefix}${knob.key}`, key === realKey ? undefined : key)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

/** One setting: its name, and beside it a small dropdown that stands out once it is changed. */
function KnobLine({ name, options, selected, changed, onSelect }: { name: string; options: SelectOption[]; selected: string; changed: boolean; onSelect: (key: string) => void }) {
  const { t } = useLanguage();
  return (
    <View style={styles.line}>
      <Text variant={changed ? 'label' : 'hint'} numberOfLines={1} style={styles.lineName}>
        {name}
      </Text>
      <Select size="small" changed={changed} label={name} closeLabel={t('common.close')} options={options} selected={selected} onSelect={onSelect} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  middle: { flex: 1, minHeight: 0 },
  size: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.s, paddingHorizontal: spacing.m, paddingVertical: spacing.s },
  stage: { flex: 1, minHeight: 0, alignItems: 'center', backgroundColor: colors.frame },
  frame: { flex: 1, alignSelf: 'stretch', minHeight: 0 },
  owner: { gap: spacing.m },
  ownerTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.s, minHeight: 36 },
  lines: { gap: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  lineName: { flex: 1 },
});
