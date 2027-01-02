import { useState } from 'react';

import { StarRating } from '@/components/ui';
import { useLanguage } from '@/i18n';

type Props = {
  /** The rating as stored. */
  value: number | null;
  /** Saves it; done once `value` is the new one (or saving failed). Without it the rating is only shown. */
  onSave?: (value: number | null) => Promise<void>;
};

/**
 * The person's own rating on the recipe page. The stars show what was pressed at once, in a state of their own, so
 * neither storage nor drawing the whole page again stands between the press and the stars.
 */
export function OwnRating({ value, onSave }: Props) {
  const { t } = useLanguage();
  // An object per press, so an earlier press that is done saving doesn't take away a later one
  const [pressed, setPressed] = useState<{ value: number | null } | null>(null);

  const save = (next: number | null) => {
    const press = { value: next };
    setPressed(press);
    void onSave?.(next).finally(() => setPressed((current) => (current === press ? null : current)));
  };

  return (
    <StarRating
      value={pressed ? pressed.value : value}
      onChange={onSave ? save : undefined}
      label={t('detail.rating')}
      starLabel={(count) => t('detail.ratingStar', { count })}
    />
  );
}
