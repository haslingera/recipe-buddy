import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Appear, Button, Divider, MediaRow, MediaRowSkeleton, RowList, Text } from '@/components/ui';
import { DishDrawing } from '@/components/ui/dishDrawings';
import { RestartIcon } from '@/components/ui/icons';
import { controlMetrics } from '@/components/ui/size';
import { useLanguage } from '@/i18n';
import { formatMinutes } from '@/lib/format';
import { ideasAtOnce } from '@/lib/justCook/ideas';
import type { IdeasState } from '@/lib/justCook/useIdeas';
import { motion, spacing } from '@/theme';

/** Step 4: a few dishes it could be, only by name. */
export function IdeasStep({ list, asking, problem, onStartOver }: IdeasState & { onStartOver: () => void }) {
  const { t } = useLanguage();
  return (
    <View style={styles.step}>
      {list.length || asking ? (
        <View>
          <RowList
            items={list}
            keyOf={(idea) => idea.id}
            renderItem={(idea) => (
              // They come in where the grey rows stood
              <Appear distance={0} duration={motion.base}>
                <MediaRow
                  wrap
                  title={idea.title}
                  description={t('justCook.ideas.about', { time: formatMinutes(idea.minutes, t), note: idea.savedId ? t('justCook.ideas.saved') : idea.note })}
                  onPress={() => router.push(`/cook/${idea.id}`)}
                  media={<DishDrawing kind={idea.kind} size={28} line={1.9} tone="reduced" />}
                />
              </Appear>
            )}
          />
          {list.length && asking ? <Divider tight /> : null}
          {asking ? (
            <Appear distance={0} duration={motion.base}>
              <MediaRowSkeleton rows={ideasAtOnce} label={t('justCook.ideas.asking')} />
            </Appear>
          ) : null}
        </View>
      ) : null}
      {/* Always there: a screen reader reads out what changes in it, not what comes with it */}
      <View role="status" accessibilityLiveRegion="polite">
        {problem ? (
          <Appear key={problem} distance={0} duration={motion.base}>
            <Text variant="hint">{t(`justCook.ideas.${problem}`)}</Text>
          </Appear>
        ) : null}
      </View>
      {list.length || !asking ? (
        <Appear distance={0} duration={motion.base} style={styles.over}>
          <Button variant="text" size="small" fit icon={RestartIcon} label={t('cook.startOver')} onPress={onStartOver} />
        </Appear>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { marginTop: spacing.l - spacing.xs, gap: spacing.m },
  // Its icon under the first letter of what is above; pressed, its field reaches out
  over: { alignItems: 'flex-start', marginStart: -controlMetrics('small').padding },
});
