import { colors } from '@/theme';

import { Text } from './Text';

type Props = { label: string };

/**
 * A quiet plum word after a label or heading ("Prep time · estimated"): RecipeBuddy filled in what is under it, so it is
 * easy to check. Goes with the dashed plum frame of a `TextField marked`. Only for that, never for a status.
 */
export function FilledMark({ label }: Props) {
  return (
    <Text variant="hint" color={colors.filled}>
      {/* The space never breaks, so the dot and the word go to a second line together */}
      <Text variant="hint">{'·\u00a0'}</Text>
      {label}
    </Text>
  );
}
