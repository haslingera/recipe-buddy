import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { SignInSteps } from '@/components/account/SignInSteps';
import { Notice, PageHeader, Screen } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { CheckCircleIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';

/**
 * Signing in, in two steps on one page: the email, then the code sent to it. There is no password; a new address gets an
 * account. Recipes already on the device stay and are uploaded by sync once signed in.
 */
export default function SignInScreen() {
  const { t } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('signIn.title'));
  const repository = useRecipeRepository();
  const account = useAccount();
  const [recipeCount, setRecipeCount] = useState(0);

  useEffect(() => {
    repository.list().then((recipes) => setRecipeCount(recipes.length));
  }, [repository]);

  // Signed in (here, or already in another tab): back to where this page was opened from
  useEffect(() => {
    if (account.status !== 'signedIn') return;
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }, [account.status]);

  return (
    <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('signIn.title')} />}>
      <SignInSteps
        footer={
          recipeCount ? (
            <Notice
              icon={CheckCircleIcon}
              title={t('signIn.keptTitle')}
              text={recipeCount === 1 ? t('signIn.keptOne') : t('signIn.keptMany', { count: recipeCount })}
            />
          ) : null
        }
      />
    </Screen>
  );
}
