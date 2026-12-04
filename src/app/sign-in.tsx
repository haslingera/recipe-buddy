import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Notice, PageHeader, Screen, Text, TextField, type TextFieldRef } from '@/components/ui';
import { CheckCircleIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { sendCode, useAccount, verifyCode, type SignInProblem } from '@/lib/account';
import { spacing } from '@/theme';

/** Supabase's email codes have this many digits (Authentication › Email › Email OTP Length). */
const codeLength = 6;

/**
 * Signing in, in two steps on one page: the email, then the code sent to it. There is no password; a new address gets an
 * account. Recipes already on the device stay and are uploaded by sync once signed in.
 */
export default function SignInScreen() {
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const account = useAccount();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<SignInProblem | null>(null);
  const [resent, setResent] = useState(false);
  const [recipeCount, setRecipeCount] = useState(0);
  const emailInput = useRef<TextFieldRef>(null);
  const codeInput = useRef<TextFieldRef>(null);

  useEffect(() => {
    repository.list().then((recipes) => setRecipeCount(recipes.length));
  }, [repository]);

  // Signed in (here, or already in another tab): back to where this page was opened from
  useEffect(() => {
    if (account.status !== 'signedIn') return;
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  }, [account.status]);

  useEffect(() => {
    if (!resent) return;
    const timer = setTimeout(() => setResent(false), 3000);
    return () => clearTimeout(timer);
  }, [resent]);

  async function submitEmail() {
    if (busy || !email.trim()) return;
    setBusy(true);
    setProblem(null);
    const result = await sendCode(email);
    setBusy(false);
    if (result) {
      setProblem(result);
      if (result === 'email') emailInput.current?.focus();
      return;
    }
    setCode('');
    setStep('code');
  }

  async function submitCode(value = code) {
    if (busy || value.length < codeLength) return;
    setBusy(true);
    setProblem(null);
    const result = await verifyCode(email, value);
    setBusy(false);
    // Signed in: the account changes and the effect above leaves the page
    if (result) {
      setProblem(result);
      codeInput.current?.focus();
    }
  }

  async function resend() {
    setProblem(null);
    setCode('');
    const result = await sendCode(email);
    if (result) setProblem(result);
    else setResent(true);
    codeInput.current?.focus();
  }

  // Problems that aren't about what was typed sit under the button
  const general = problem === 'tooMany' || problem === 'offline' || problem === 'failed' ? t(`signIn.${problem}`) : null;

  if (step === 'email') {
    return (
      <Screen>
        <PageHeader title={t('signIn.title')} />
        <View style={styles.blocks}>
          <Text>{t('signIn.emailLead')}</Text>
          <TextField
            ref={emailInput}
            label={t('signIn.email')}
            placeholder={t('signIn.emailPlaceholder')}
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (problem === 'email') setProblem(null);
            }}
            autofill="email"
            error={problem === 'email' ? t('signIn.emailInvalid') : null}
            note={problem === 'email' ? t('signIn.emailInvalidNote') : null}
            onEnter={submitEmail}
          />
          <View style={styles.action}>
            <Button label={t('signIn.sendCode')} onPress={submitEmail} busy={busy} disabled={!email.trim()} />
            {general ? <Text variant="error">{general}</Text> : null}
          </View>
          {recipeCount ? (
            <Notice
              icon={CheckCircleIcon}
              title={t('signIn.keptTitle')}
              text={recipeCount === 1 ? t('signIn.keptOne') : t('signIn.keptMany', { count: recipeCount })}
            />
          ) : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <PageHeader title={t('signIn.title')} />
      <View style={styles.blocks}>
        <Text>{t('signIn.codeLead', { email: email.trim() })}</Text>
        <TextField
          ref={codeInput}
          label={t('signIn.code')}
          value={code}
          onChangeText={(text) => {
            setCode(text);
            if (problem === 'codeWrong') setProblem(null);
            // The whole code signs in by itself, also when it is pasted or filled in from the email
            if (text.length === codeLength) submitCode(text);
          }}
          code
          maxLength={codeLength}
          autofill="one-time-code"
          autoFocus
          error={problem === 'codeWrong' ? t('signIn.codeWrong') : null}
          note={problem === 'codeWrong' ? t('signIn.codeWrongNote') : null}
          onEnter={() => submitCode()}
        />
        <View style={styles.action}>
          <Button label={t('signIn.signIn')} onPress={() => submitCode()} busy={busy} disabled={code.length < codeLength} />
          {general ? <Text variant="error">{general}</Text> : null}
        </View>
        <View style={styles.links}>
          <Button variant="text" label={resent ? t('signIn.resent') : t('signIn.resend')} onPress={resend} disabled={resent} />
          <Button
            variant="text"
            label={t('signIn.otherEmail')}
            onPress={() => {
              setProblem(null);
              setStep('email');
            }}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  action: { gap: spacing.m },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.l },
});
