import { router } from 'expo-router';
import { Platform, View } from 'react-native';

import { HeaderActions, IconButton } from '@/components/ui';
import { ArrowLeftIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { pagePadding } from '@/theme';

type HeaderLeftProps = { canGoBack?: boolean; label?: string };

/**
 * On the web the library's back button is a PNG arrow labelled in English ("…, back") with its own spacing, so it is
 * replaced by our icon button. It is always there (except on the tabs' pages): a page opened directly has nothing to
 * go back to, so the button leads to the list.
 */
function WebBackButton({ canGoBack, label }: HeaderLeftProps) {
  const { t } = useLanguage();
  return (
    <HeaderActions side="left">
      <IconButton
        icon={ArrowLeftIcon}
        label={canGoBack ? (label ? t('common.backTo', { title: label }) : t('common.back')) : t('common.backTo', { title: t('list.title') })}
        onPress={canGoBack ? router.back : () => router.replace('/')}
      />
    </HeaderActions>
  );
}

/** The bar's left end on a page deeper than a tab: our back button on the web, the native one on iOS and Android. */
export const backHeaderLeft = Platform.OS === 'web' ? (props: HeaderLeftProps) => <WebBackButton {...props} /> : undefined;

// Nothing to go back to on a tab's page. On the web the bar puts its title 4px after the left slot, so this slot is the
// rest of the way to the content's edge (pagePadding), and the title lines up with the cards
/** The bar's left end on a tab's page: no back button. */
export const tabHeaderLeft = Platform.OS === 'web' ? () => <View style={{ width: pagePadding - 4 }} /> : () => null;

/**
 * What a page's bar goes back to once a selection ends (`selectionBarOptions` sets Cancel and Select all in its place,
 * and a page's options are only ever merged, so they have to be set back).
 */
export const tabBarDefaults = { headerLeft: tabHeaderLeft, gestureEnabled: false };
export const pageBarDefaults = { headerLeft: backHeaderLeft, gestureEnabled: true };
