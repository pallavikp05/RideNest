import { isClerkAPIResponseError, useSignIn, useSignUp, useSSO } from '@clerk/expo';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type FlowStep =
  | 'auth'
  | 'verify-signup'
  | 'verify-signin-mfa'
  | 'forgot-email'
  | 'forgot-code'
  | 'forgot-new-password';

export default function SignInScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { signIn, errors: signInErrors, fetchStatus: signInFetchStatus } = useSignIn();
  const { signUp, errors: signUpErrors, fetchStatus: signUpFetchStatus } = useSignUp();
  const { startSSOFlow } = useSSO();

  const [step, setStep] = useState<FlowStep>('auth');
  const [isExplicitSignUp, setIsExplicitSignUp] = useState(false);
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ssoPending, setSsoPending] = useState(false);

  const isBusy =
    signInFetchStatus === 'fetching' || signUpFetchStatus === 'fetching' || ssoPending;

  const navigateAfterAuth = ({
    session,
    decorateUrl,
  }: {
    session?: { currentTask?: { key: string } | null } | null;
    decorateUrl: (url: string) => string;
  }) => {
    if (session?.currentTask) {
      setStatusMessage(`Additional account task required: ${session.currentTask.key}`);
      return;
    }
    const url = decorateUrl('/');
    if (url.startsWith('http') && typeof window !== 'undefined') {
      window.location.href = url;
    } else {
      router.replace(url as Href);
    }
  };

  const formatError = (err: unknown, fallback: string) => {
    if (isClerkAPIResponseError(err)) {
      return err.errors[0]?.longMessage || err.errors[0]?.message || err.message || fallback;
    }
    if (err && typeof err === 'object' && 'longMessage' in err && typeof err.longMessage === 'string') {
      return err.longMessage;
    }
    if (err instanceof Error) {
      return err.message || fallback;
    }
    return fallback;
  };

  const handleStartSignUp = async (email: string, pwd: string) => {
    const { error } = await signUp.password({
      emailAddress: email,
      password: pwd,
      ...(firstName.trim() ? { firstName: firstName.trim() } : {}),
      ...(lastName.trim() ? { lastName: lastName.trim() } : {}),
    });
    if (error) {
      setErrorMessage(formatError(error, 'Could not create your account.'));
      return;
    }

    if (signUp.status === 'complete') {
      await signUp.finalize({ navigate: navigateAfterAuth });
      return;
    }

    const { error: sendError } = await signUp.verifications.sendEmailCode();
    if (sendError) {
      setErrorMessage(formatError(sendError, 'Could not send verification code.'));
      return;
    }

    if (
      signUp.status === 'missing_requirements' &&
      signUp.unverifiedFields.includes('email_address')
    ) {
      setCode('');
      setStatusMessage(`We sent a verification code to ${email}.`);
      setStep('verify-signup');
    }
  };

  const handleSubmitAuth = async () => {
    setErrorMessage(null);
    setStatusMessage(null);

    const trimmedEmail = emailAddress.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Enter both your email address and password.');
      return;
    }

    if (isExplicitSignUp) {
      await handleStartSignUp(trimmedEmail, password);
      return;
    }

    const { error } = await signIn.password({
      emailAddress: trimmedEmail,
      password,
    });

    if (error) {
      const notFound =
        error.code === 'form_identifier_not_found' ||
        (isClerkAPIResponseError(error) && error.errors[0]?.code === 'form_identifier_not_found');

      if (notFound) {
        await handleStartSignUp(trimmedEmail, password);
        return;
      }

      setErrorMessage(formatError(error, 'Sign-in failed. Please check your credentials.'));
      return;
    }

    if (signIn.status === 'complete') {
      await signIn.finalize({ navigate: navigateAfterAuth });
      return;
    }

    if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
      const emailFactor = signIn.supportedSecondFactors?.find((f) => f.strategy === 'email_code');
      if (emailFactor) {
        const { error: mfaError } = await signIn.mfa.sendEmailCode();
        if (mfaError) {
          setErrorMessage(formatError(mfaError, 'Could not send verification code.'));
          return;
        }
        setCode('');
        setStatusMessage(`Enter the verification code sent to ${trimmedEmail}.`);
        setStep('verify-signin-mfa');
        return;
      }
      setErrorMessage('Additional verification is required for this account.');
    }
  };

  const handleVerifySignUpCode = async () => {
    setErrorMessage(null);
    const { error } = await signUp.verifications.verifyEmailCode({ code: code.trim() });
    if (error) {
      setErrorMessage(formatError(error, 'Invalid verification code.'));
      return;
    }
    if (signUp.status === 'complete') {
      await signUp.finalize({ navigate: navigateAfterAuth });
    }
  };

  const handleVerifySignInMfa = async () => {
    setErrorMessage(null);
    const { error } = await signIn.mfa.verifyEmailCode({ code: code.trim() });
    if (error) {
      setErrorMessage(formatError(error, 'Invalid verification code.'));
      return;
    }
    if (signIn.status === 'complete') {
      await signIn.finalize({ navigate: navigateAfterAuth });
    }
  };

  const handleSendResetCode = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const trimmedEmail = emailAddress.trim();
    if (!trimmedEmail) {
      setErrorMessage('Enter your email address to reset your password.');
      return;
    }

    const { error: createError } = await signIn.create({ identifier: trimmedEmail });
    if (createError) {
      setErrorMessage(formatError(createError, 'Could not find an account for that email.'));
      return;
    }

    const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
    if (sendError) {
      setErrorMessage(formatError(sendError, 'Could not send password reset code.'));
      return;
    }

    setCode('');
    setStatusMessage(`Password reset code sent to ${trimmedEmail}.`);
    setStep('forgot-code');
  };

  const handleVerifyResetCode = async () => {
    setErrorMessage(null);
    const { error } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
    if (error) {
      setErrorMessage(formatError(error, 'Invalid reset code.'));
      return;
    }
    if (signIn.status === 'needs_new_password') {
      setNewPassword('');
      setStep('forgot-new-password');
    }
  };

  const handleSubmitNewPassword = async () => {
    setErrorMessage(null);
    if (!newPassword) {
      setErrorMessage('Enter a new password.');
      return;
    }
    const { error } = await signIn.resetPasswordEmailCode.submitPassword({
      password: newPassword,
    });
    if (error) {
      setErrorMessage(formatError(error, 'Could not update password.'));
      return;
    }
    if (signIn.status === 'complete') {
      await signIn.finalize({ navigate: navigateAfterAuth });
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setSsoPending(true);
    try {
      const { createdSessionId, setActive, signUp: ssoSignUp } = await startSSOFlow({
        strategy: 'oauth_google',
      });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace('/');
      } else if (ssoSignUp?.status === 'missing_requirements') {
        setErrorMessage('Additional account details are required to finish Google sign-up.');
      }
    } catch (err) {
      setErrorMessage(formatError(err, 'Google sign-in failed.'));
    } finally {
      setSsoPending(false);
    }
  };

  const handleResetFlow = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setCode('');
    setNewPassword('');
    await signIn.reset();
    await signUp.reset();
    setStep('auth');
  };

  const fieldError =
    errorMessage ||
    signInErrors.fields.identifier?.message ||
    signInErrors.fields.password?.message ||
    signInErrors.fields.code?.message ||
    signUpErrors.fields.emailAddress?.message ||
    signUpErrors.fields.password?.message ||
    signUpErrors.fields.code?.message ||
    signInErrors.global?.[0]?.message ||
    signUpErrors.global?.[0]?.message ||
    null;

  const inputStyle = [
    styles.input,
    {
      color: theme.text,
      backgroundColor: theme.background,
      borderColor: theme.backgroundSelected,
    },
  ];

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <ThemedText type="title">RideNest</ThemedText>
              <ThemedText type="small" themeColor="textSecondary" style={styles.subtitle}>
                {step === 'auth'
                  ? isExplicitSignUp
                    ? 'Create your RideNest account'
                    : 'Sign in or create an account to continue'
                  : step === 'verify-signup' || step === 'verify-signin-mfa'
                    ? 'Verify your email address'
                    : 'Reset your password'}
              </ThemedText>
            </View>

            <ThemedView type="backgroundElement" style={styles.card}>
              {statusMessage ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {statusMessage}
                </ThemedText>
              ) : null}

              {fieldError ? (
                <View style={styles.errorBox}>
                  <ThemedText type="small" style={styles.errorText}>
                    {fieldError}
                  </ThemedText>
                </View>
              ) : null}

              {step === 'auth' ? (
                <>
                  {isExplicitSignUp ? (
                    <View style={styles.nameRow}>
                      <TextInput
                        value={firstName}
                        onChangeText={setFirstName}
                        placeholder="First name (optional)"
                        placeholderTextColor={theme.textSecondary}
                        autoCapitalize="words"
                        style={[...inputStyle, styles.halfInput]}
                      />
                      <TextInput
                        value={lastName}
                        onChangeText={setLastName}
                        placeholder="Last name (optional)"
                        placeholderTextColor={theme.textSecondary}
                        autoCapitalize="words"
                        style={[...inputStyle, styles.halfInput]}
                      />
                    </View>
                  ) : null}

                  <TextInput
                    value={emailAddress}
                    onChangeText={setEmailAddress}
                    placeholder="Email address"
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    style={inputStyle}
                  />

                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password"
                    placeholderTextColor={theme.textSecondary}
                    secureTextEntry
                    textContentType={isExplicitSignUp ? 'newPassword' : 'password'}
                    style={inputStyle}
                  />

                  <Pressable
                    disabled={isBusy}
                    onPress={handleSubmitAuth}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <ThemedText type="smallBold" style={styles.primaryButtonText}>
                        {isExplicitSignUp ? 'Create account' : 'Continue'}
                      </ThemedText>
                    )}
                  </Pressable>

                  <View style={styles.dividerRow}>
                    <View style={[styles.dividerLine, { backgroundColor: theme.backgroundSelected }]} />
                    <ThemedText type="small" themeColor="textSecondary">
                      or
                    </ThemedText>
                    <View style={[styles.dividerLine, { backgroundColor: theme.backgroundSelected }]} />
                  </View>

                  <Pressable
                    disabled={isBusy}
                    onPress={handleGoogleSignIn}
                    style={({ pressed }) => [
                      styles.secondaryButton,
                      { backgroundColor: theme.background, borderColor: theme.backgroundSelected },
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    <ThemedText type="smallBold">Continue with Google</ThemedText>
                  </Pressable>

                  <View style={styles.linksRow}>
                    <Pressable onPress={() => setIsExplicitSignUp((prev) => !prev)}>
                      <ThemedText type="linkPrimary">
                        {isExplicitSignUp ? 'Have an account? Sign in' : 'Create account'}
                      </ThemedText>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setErrorMessage(null);
                        setStatusMessage(null);
                        setStep('forgot-email');
                      }}>
                      <ThemedText type="linkPrimary">Forgot password?</ThemedText>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {step === 'verify-signup' ? (
                <>
                  <TextInput
                    value={code}
                    onChangeText={setCode}
                    placeholder="Verification code"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="number-pad"
                    style={inputStyle}
                  />
                  <Pressable
                    disabled={isBusy}
                    onPress={handleVerifySignUpCode}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <ThemedText type="smallBold" style={styles.primaryButtonText}>
                        Verify email
                      </ThemedText>
                    )}
                  </Pressable>
                  <View style={styles.linksRow}>
                    <Pressable
                      disabled={isBusy}
                      onPress={() => signUp.verifications.sendEmailCode()}>
                      <ThemedText type="linkPrimary">Resend code</ThemedText>
                    </Pressable>
                    <Pressable onPress={handleResetFlow}>
                      <ThemedText type="linkPrimary">Start over</ThemedText>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {step === 'verify-signin-mfa' ? (
                <>
                  <TextInput
                    value={code}
                    onChangeText={setCode}
                    placeholder="Verification code"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="number-pad"
                    style={inputStyle}
                  />
                  <Pressable
                    disabled={isBusy}
                    onPress={handleVerifySignInMfa}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <ThemedText type="smallBold" style={styles.primaryButtonText}>
                        Verify sign-in
                      </ThemedText>
                    )}
                  </Pressable>
                  <View style={styles.linksRow}>
                    <Pressable disabled={isBusy} onPress={() => signIn.mfa.sendEmailCode()}>
                      <ThemedText type="linkPrimary">Resend code</ThemedText>
                    </Pressable>
                    <Pressable onPress={handleResetFlow}>
                      <ThemedText type="linkPrimary">Start over</ThemedText>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {step === 'forgot-email' ? (
                <>
                  <TextInput
                    value={emailAddress}
                    onChangeText={setEmailAddress}
                    placeholder="Email address"
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={inputStyle}
                  />
                  <Pressable
                    disabled={isBusy}
                    onPress={handleSendResetCode}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <ThemedText type="smallBold" style={styles.primaryButtonText}>
                        Send reset code
                      </ThemedText>
                    )}
                  </Pressable>
                  <Pressable onPress={handleResetFlow}>
                    <ThemedText type="linkPrimary">Back to sign in</ThemedText>
                  </Pressable>
                </>
              ) : null}

              {step === 'forgot-code' ? (
                <>
                  <TextInput
                    value={code}
                    onChangeText={setCode}
                    placeholder="Reset code"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="number-pad"
                    style={inputStyle}
                  />
                  <Pressable
                    disabled={isBusy}
                    onPress={handleVerifyResetCode}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <ThemedText type="smallBold" style={styles.primaryButtonText}>
                        Verify code
                      </ThemedText>
                    )}
                  </Pressable>
                  <View style={styles.linksRow}>
                    <Pressable
                      disabled={isBusy}
                      onPress={() => signIn.resetPasswordEmailCode.sendCode()}>
                      <ThemedText type="linkPrimary">Resend code</ThemedText>
                    </Pressable>
                    <Pressable onPress={handleResetFlow}>
                      <ThemedText type="linkPrimary">Cancel</ThemedText>
                    </Pressable>
                  </View>
                </>
              ) : null}

              {step === 'forgot-new-password' ? (
                <>
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="New password"
                    placeholderTextColor={theme.textSecondary}
                    secureTextEntry
                    textContentType="newPassword"
                    style={inputStyle}
                  />
                  <Pressable
                    disabled={isBusy}
                    onPress={handleSubmitNewPassword}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <ThemedText type="smallBold" style={styles.primaryButtonText}>
                        Update password
                      </ThemedText>
                    )}
                  </Pressable>
                  <Pressable onPress={handleResetFlow}>
                    <ThemedText type="linkPrimary">Cancel</ThemedText>
                  </Pressable>
                </>
              ) : null}

              <View nativeID="clerk-captcha" />
            </ThemedView>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.four,
  },
  header: {
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.four,
  },
  subtitle: {
    textAlign: 'center',
  },
  card: {
    width: '100%',
    maxWidth: Math.min(440, MaxContentWidth),
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.three,
  },
  nameRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  halfInput: {
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
  primaryButton: {
    backgroundColor: '#208AEF',
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
  },
  secondaryButton: {
    borderWidth: 1,
    paddingVertical: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  errorBox: {
    backgroundColor: 'rgba(220, 38, 38, 0.12)',
    padding: Spacing.two,
    borderRadius: Spacing.two,
  },
  errorText: {
    color: '#dc2626',
  },
  pressed: {
    opacity: 0.75,
  },
});
