import { Text, TextLink } from '@/components/ui';
import { useLanguage } from '@/i18n';

type Props =
  /** The servings changed, the amounts didn't: offers to scale them. */
  | { state: 'offer'; servings: number; onPress: () => void }
  /** The amounts were scaled from this many servings: offers to undo it. */
  | { state: 'scaled'; servings: number; onPress: () => void };

/**
 * One quiet line under the form's ingredients heading, once the servings differ from what the amounts are written for:
 * "Written for 8 · Scale amounts", and after scaling "Scaled from 8 servings · Undo". The servings stepper itself only
 * ever changes the number, so a count fixed afterwards never touches the amounts.
 */
export function ScaleAmountsLine({ state, servings, onPress }: Props) {
  const { t } = useLanguage();
  const one = servings === 1;
  return (
    <Text variant="hint">
      {state === 'offer'
        ? t(one ? 'form.scaleWrittenForOne' : 'form.scaleWrittenFor', { count: servings })
        : t(one ? 'form.scaleScaledFromOne' : 'form.scaleScaledFrom', { count: servings })}
      {' · '}
      <TextLink label={state === 'offer' ? t('form.scaleAmounts') : t('form.scaleUndo')} onPress={onPress} />
    </Text>
  );
}
