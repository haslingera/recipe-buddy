import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Grid, GridCell } from '@/components/ui';
import { pagePadding, spacing } from '@/theme';

type Props = {
  left: ReactNode;
  right?: ReactNode;
  /** Beside each other, on the recipe form's twelve columns; one below the other on a phone. */
  wide: boolean;
  /** Beside each other, both as tall as the taller one. */
  stretch?: boolean;
};

/** The two halves every step of Just cook is set on, so their edges stay where they are from step to step. */
export function Halves({ left, right, wide, stretch }: Props) {
  if (!wide) {
    return (
      <View style={{ gap: pagePadding }}>
        {left}
        {right}
      </View>
    );
  }
  return (
    <Grid columns={12} middleGap={spacing.xxl}>
      <GridCell column={1} span={6} stretch={stretch}>
        {left}
      </GridCell>
      <GridCell column={7} span={6} stretch={stretch}>
        {right}
      </GridCell>
    </Grid>
  );
}
