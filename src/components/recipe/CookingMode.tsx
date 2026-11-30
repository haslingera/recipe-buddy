import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PanResponder, Platform, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import {
  Appear,
  Button,
  CheckRow,
  Divider,
  EmptyState,
  Grid,
  GridCell,
  haptics,
  IconButton,
  Sheet,
  StepProgress,
  TallSheet,
  Text,
  useTallSheetPadding,
} from '@/components/ui';
import { ArrowLeftIcon, ChecklistIcon, ChefHatIcon, XIcon } from '@/components/ui/icons';
import { useHasTouch } from '@/components/ui/interaction';
import { useLanguage } from '@/i18n';
import { formatQuantity } from '@/lib/ingredient';
import { useStayAwake } from '@/lib/useStayAwake';
import { colors, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

// From here all ingredients sit beside the step, as they do on the recipe page
const sideBySideFrom = 900;
// A sideways swipe this long moves to the next or the previous step
const swipeDistance = 60;
/** The position of the checklist that comes before the first step. */
const gather = -1;

type Ticks = Record<number, boolean>;

type Props = {
  recipe: Recipe;
  open: boolean;
  onClose: () => void;
};

/**
 * Cooking a recipe step by step, in a tall sheet over its page. The place and the ticked ingredients are kept while the
 * recipe page is open, so closing the sheet by accident loses nothing; after the last step it starts over.
 */
export function CookingMode({ recipe, open, onClose }: Props) {
  const first = recipe.ingredients.length ? gather : 0;
  const [position, setPosition] = useState(first);
  const [ticks, setTicks] = useState<Ticks>({});

  function close() {
    if (position >= recipe.steps.length) {
      setPosition(first);
      setTicks({});
    }
    onClose();
  }

  return open ? (
    <CookingSheet
      recipe={recipe}
      first={first}
      position={position}
      onMove={setPosition}
      ticks={ticks}
      onTick={(index, checked) => setTicks((current) => ({ ...current, [index]: checked }))}
      onClose={close}
    />
  ) : null;
}

type SheetProps = {
  recipe: Recipe;
  first: number;
  /** -1 for the checklist, then the index of the step, then the number of steps once done. */
  position: number;
  onMove: (position: number) => void;
  ticks: Ticks;
  onTick: (index: number, checked: boolean) => void;
  onClose: () => void;
};

/** The open sheet. The screen stays on for as long as it is. */
function CookingSheet({ recipe, first, position, onMove, ticks, onTick, onClose }: SheetProps) {
  const { t } = useLanguage();
  const sideBySide = useWindowDimensions().width >= sideBySideFrom;
  const side = useTallSheetPadding();
  const hasTouch = useHasTouch();
  const screenStaysOn = useStayAwake();
  const [list, setList] = useState(false);
  // What the sheet opened with simply comes up with it; only places moved to afterwards fade in
  const [moved, setMoved] = useState(false);
  const count = recipe.steps.length;
  const cooking = position >= 0 && position < count;
  const done = position >= count;

  const move = useCallback(
    (delta: 1 | -1) => {
      const next = Math.min(count, Math.max(first, position + delta));
      if (next === position) return;
      if (next === count) haptics.success();
      setMoved(true);
      onMove(next);
    },
    [count, first, position, onMove],
  );

  // Arrow keys move between the steps (web). Not under the ingredients sheet, which is on top then
  useEffect(() => {
    if (Platform.OS !== 'web' || list) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowRight') move(1);
      else if (event.key === 'ArrowLeft') move(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [list, move]);

  // With a finger, swiping sideways does the same. Capture, so it also works on top of the scroll view
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => hasTouch && Math.abs(dx) > 24 && Math.abs(dx) > 2 * Math.abs(dy),
        onPanResponderRelease: (_, { dx }) => {
          if (Math.abs(dx) > swipeDistance) move(dx < 0 ? 1 : -1);
        },
      }),
    [hasTouch, move],
  );

  const servings = recipe.servings
    ? `${t('form.servingsBefore')} ${recipe.servings} ${t(recipe.servings === 1 ? 'form.servingsAfterOne' : 'form.servingsAfter')}`
    : null;
  const ingredients = <Checklist recipe={recipe} ticks={ticks} onTick={onTick} />;
  const inset = { paddingHorizontal: side };

  const stepControls = (
    <View style={styles.controls}>
      {position > first ? <IconButton outlined icon={ArrowLeftIcon} label={t('cook.previous')} onPress={() => move(-1)} /> : null}
      <View style={sideBySide ? null : styles.grow}>
        <Button
          fit={sideBySide}
          label={position === count - 1 ? t('cook.finish') : t('cook.next')}
          hint={sideBySide && !hasTouch ? '→' : undefined}
          onPress={() => move(1)}
        />
      </View>
    </View>
  );

  return (
    <TallSheet
      title={recipe.title}
      closeLabel={t('cook.close')}
      onClose={onClose}
      actions={
        // Beside a step the list is already there from 900px, and the checklist before the first step is the list
        cooking && !sideBySide && recipe.ingredients.length ? (
          <IconButton icon={ChecklistIcon} label={t('cook.ingredients')} onPress={() => setList(true)} />
        ) : null
      }
    >
      {(close) => (
        <>
          {position >= 0 ? (
            <View style={[styles.progress, inset]}>
              <StepProgress
                current={Math.min(position + 1, count)}
                total={count}
                label={t('cook.progress', { number: Math.min(position + 1, count), count })}
              />
            </View>
          ) : null}

          {done ? (
            <ScrollView contentContainerStyle={styles.done}>
              <Appear>
                <EmptyState icon={ChefHatIcon} title={t('cook.doneTitle')} text={count === 1 ? t('cook.doneOne') : t('cook.doneMany', { steps: count })} />
              </Appear>
            </ScrollView>
          ) : (
            <View {...swipe.panHandlers} style={styles.grow}>
              {/* A new one for every place, so each starts at its top and fades in */}
              <ScrollView key={position} contentContainerStyle={[styles.body, inset]}>
                {!cooking ? (
                  <Arrive animate={moved}>
                    <Text variant="eyebrow" style={styles.eyebrow}>
                      {t('cook.eyebrow')}
                    </Text>
                    <Text variant="title">{t('cook.gatherTitle')}</Text>
                    <Text variant="hint" style={styles.gatherHint}>
                      {[servings, t('cook.gatherHint')].filter(Boolean).join(' · ')}
                    </Text>
                    {ingredients}
                  </Arrive>
                ) : sideBySide && recipe.ingredients.length ? (
                  <Grid columns={12} columnGap={spacing.xxl}>
                    <GridCell column={1} span={4}>
                      <Text variant="heading">{t('detail.ingredients')}</Text>
                      {servings ? (
                        <Text variant="hint" style={styles.servings}>
                          {servings}
                        </Text>
                      ) : null}
                      {ingredients}
                    </GridCell>
                    <GridCell column={5} span={8}>
                      <StepText recipe={recipe} position={position} large animate={moved} />
                      <View style={styles.wideControls}>{stepControls}</View>
                    </GridCell>
                  </Grid>
                ) : (
                  <>
                    <StepText recipe={recipe} position={position} large={sideBySide} animate={moved} />
                    {sideBySide ? <View style={styles.wideControls}>{stepControls}</View> : null}
                  </>
                )}
              </ScrollView>
            </View>
          )}

          {!cooking || !sideBySide ? (
            <View style={[styles.footer, inset, sideBySide && done && styles.centered]}>
              {done ? (
                <Button fit={sideBySide} label={t('cook.back')} onPress={close} />
              ) : cooking ? (
                stepControls
              ) : (
                <>
                  {screenStaysOn ? (
                    <Text variant="hint" style={styles.screenOn}>
                      {t('cook.screenOn')}
                    </Text>
                  ) : null}
                  <Button fit={sideBySide} label={t('cook.startStep')} onPress={() => move(1)} />
                </>
              )}
            </View>
          ) : null}

          {list && !sideBySide ? (
            <Sheet onClose={() => setList(false)} closeLabel={t('common.close')}>
              <View style={styles.listHeader}>
                <View style={styles.grow}>
                  <Text variant="heading">{t('detail.ingredients')}</Text>
                  {servings ? <Text variant="hint">{servings}</Text> : null}
                </View>
                <IconButton icon={XIcon} label={t('common.close')} onPress={() => setList(false)} />
              </View>
              <ScrollView style={styles.listScroll} contentContainerStyle={styles.listContent}>
                {ingredients}
              </ScrollView>
            </Sheet>
          ) : null}
        </>
      )}
    </TallSheet>
  );
}

function Arrive({ animate, style, children }: { animate: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return animate ? (
    <Appear distance={6} style={style}>
      {children}
    </Appear>
  ) : (
    <View style={style}>{children}</View>
  );
}

/** "Step 2 of 5" and what to do, in large type. */
function StepText({ recipe, position, large, animate }: { recipe: Recipe; position: number; large: boolean; animate: boolean }) {
  const { t } = useLanguage();

  return (
    <Arrive animate={animate} style={styles.step}>
      <Text variant="label" color={colors.muted}>{t('cook.progress', { number: position + 1, count: recipe.steps.length })}</Text>
      <Text variant={large ? 'cookStepLarge' : 'cookStep'}>{recipe.steps[position]?.text}</Text>
    </Arrive>
  );
}

/** Every ingredient, to tick off. */
function Checklist({ recipe, ticks, onTick }: { recipe: Recipe; ticks: Ticks; onTick: (index: number, checked: boolean) => void }) {
  const { language } = useLanguage();

  return (
    <View>
      {recipe.ingredients.map((ingredient, index) => (
        <Fragment key={index}>
          {index ? <Divider tight /> : null}
          <CheckRow
            value={formatQuantity(ingredient, language)}
            label={ingredient.name}
            checked={Boolean(ticks[index])}
            onChange={(checked) => onTick(index, checked)}
          />
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  progress: { paddingTop: spacing.xs },
  body: { paddingTop: spacing.xl, paddingBottom: spacing.l },
  eyebrow: { marginBottom: spacing.xs },
  gatherHint: { marginTop: spacing.xs, marginBottom: spacing.m },
  servings: { marginBottom: spacing.s },
  step: { gap: spacing.m },
  done: { flexGrow: 1, justifyContent: 'center' },
  footer: { paddingTop: spacing.m, paddingBottom: spacing.xl, gap: spacing.s },
  centered: { alignItems: 'center' },
  screenOn: { textAlign: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  wideControls: { marginTop: spacing.xxl },
  listHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  // The list scrolls once it is taller than the sheet may be
  listScroll: { flexGrow: 0, flexShrink: 1, marginHorizontal: -spacing.l },
  listContent: { paddingHorizontal: spacing.l },
});
