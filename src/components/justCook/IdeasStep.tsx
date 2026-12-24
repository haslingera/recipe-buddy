import { StyleSheet, View } from 'react-native';

import { Appear, MediaRow, MediaRowSkeleton, Text } from '@/components/ui';
import { DishDrawing } from '@/components/ui/dishDrawings';
import { useLanguage } from '@/i18n';
import { formatMinutes } from '@/lib/format';
import { ideasAtOnce } from '@/lib/justCook/ideas';
import type { IdeasState } from '@/lib/justCook/useIdeas';
import { motion, spacing } from '@/theme';

/** Step 4: a few dishes it could be, only by name. */
export function IdeasStep({ list, asking, problem }: IdeasState) {
  const { t } = useLanguage();
  return (
    <View style={styles.step}>
      {list.length || asking ? (
        <View>
          {list.map((idea) => (
            // They come in where the grey rows stood
            <Appear key={idea.title} distance={0} duration={motion.base}>
              <MediaRow
                wrap
                title={idea.title}
                description={t('justCook.ideas.about', { time: formatMinutes(idea.minutes, t), note: idea.note })}
                media={<DishDrawing kind={idea.kind} size={28} line={1.9} tone="reduced" />}
              />
            </Appear>
          ))}
          {asking ? <MediaRowSkeleton rows={ideasAtOnce} label={t('justCook.ideas.asking')} /> : null}
        </View>
      ) : null}
      {problem ? (
        <View role="status" accessibilityLiveRegion="polite">
          <Text variant="hint">{t(`justCook.ideas.${problem}`)}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { marginTop: spacing.l, gap: spacing.m },
});
