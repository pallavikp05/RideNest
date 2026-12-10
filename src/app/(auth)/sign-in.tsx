import { isClerkAPIResponseError, useClerk, useSignIn, useSignUp, useSSO } from '@clerk/expo';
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
import { RIDE_OPTIONS, type RideTierId } from '@/constants/rides';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { RideNestApi } from '@/services/api';
import { useRideStore } from '@/store/ride-store';
import {
  saveDemoSession,
  savePendingDriverDraft,
  savePortalRolePreference,
} from '@/utils/portal-storage';

type FlowStep =
  | 'auth'
  | 'verify-signup'
  | 'verify-signin-mfa'
  | 'forgot-email'
  | 'forgot-code'
  | 'forgot-new-password';

type AuthWay = 'email_password' | 'mobile_otp';

export default function SignInScreen() {
  const router = useRouter();
  const theme = useTheme();
  const clerk = useClerk();
  const { signIn, errors: signInErrors, fetchStatus: signInFetchStatus } = useSignIn();
  const { signUp, errors: signUpErrors, fetchStatus: signUpFetchStatus } = useSignUp();
  const { startSSOFlow } = useSSO();

  const {
    intendedPortalRole,
    setUserRole,
    setDemoSession,
    setIntendedPortalRole,
    setPendingDriverRegistration,
  } = useRideStore();

  const [portalRole, setPortalRole] = useState<'rider' | 'driver'>(
    intendedPortalRole ?? 'rider'
  );
  const [step, setStep] = useState<FlowStep>('auth');
  const [isExplicitSignUp, setIsExplicitSignUp] = useState(false);
  const [authWay, setAuthWay] = useState<AuthWay>('email_password');

  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [mobileOtpInput, setMobileOtpInput] = useState('');
  const [mobileOtpSentInfo, setMobileOtpSentInfo] = useState<string | null>(null);
  const [isMobileOtpBusy, setIsMobileOtpBusy] = useState(false);

  const [vehicleType, setVehicleType] = useState<RideTierId>('auto');
  const [vehicleNumber, setVehicleNumber] = useState('KA 13 RN 4821');

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [dismissedClerkError, setDismissedClerkError] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ssoPending, setSsoPending] = useState(false);

  const isBusy =
    signInFetchStatus === 'fetching' ||
    signUpFetchStatus === 'fetching' ||
    ssoPending ||
    isMobileOtpBusy;

  const persistPortalSelection = (roleOverride?: 'rider' | 'driver') => {
    const activeRole = roleOverride ?? portalRole;
    setIntendedPortalRole(activeRole);
    savePortalRolePreference(activeRole);

    if (activeRole === 'driver') {
      const fullName =
        [firstName.trim(), lastName.trim()].filter(Boolean).join(' ') || 'RideNest Driver';
      const draft = {
        name: fullName,
        phone: mobileNumber.trim() || '+91 98450 11223',
        vehicleType,
        vehicleNumber: vehicleNumber.trim().toUpperCase() || 'KA 13 RN 4821',
      };
      setPendingDriverRegistration(draft);
      savePendingDriverDraft(draft);
    } else {
      setPendingDriverRegistration(null);
      savePendingDriverDraft(null);
    }
  };

  const enterDemoSession = (
    payload: {
      token: string;
      userId: string;
      email: string;
      fullName: string;
      role: 'rider' | 'driver' | 'both';
      mode: string;
    },
    targetPortal: 'rider' | 'driver'
  ) => {
    setDemoSession(payload);
    saveDemoSession(payload);
    setUserRole(targetPortal);
    persistPortalSelection(targetPortal);
    router.replace((targetPortal === 'driver' ? '/(home)/driver' : '/(home)/home') as Href);
  };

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
    persistPortalSelection();
    const targetPath = portalRole === 'driver' ? '/(home)/driver' : '/(home)/home';
    const url = decorateUrl(portalRole === 'driver' ? '/driver' : '/home');
    if (url.startsWith('http') && typeof window !== 'undefined') {
      window.location.href = url;
    } else {
      router.replace(targetPath as Href);
    }
  };

  const formatError = (err: unknown, fallback: string) => {
    if (isClerkAPIResponseError(err)) {
      return err.errors[0]?.longMessage || err.errors[0]?.message || err.message || fallback;
    }
    if (
      err &&
      typeof err === 'object' &&
      'longMessage' in err &&
      typeof err.longMessage === 'string'
    ) {
      return err.longMessage;
    }
    if (err instanceof Error && err.message) {
      return err.message;
    }
    return fallback;
  };

  const validateEmailFormat = (email: string): string | null => {
    if (!email.includes('@')) {
      return "Your email is missing '@'. Enter a full email like name@gmail.com.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Enter a valid email address (for example, name@gmail.com).';
    }
    return null;
  };

  const handleSendMobileOtp = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setIsMobileOtpBusy(true);
    try {
      const res = await RideNestApi.sendMobileOtp(mobileNumber.trim());
      setMobileOtpSentInfo(res.message);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not send mobile OTP.');
    } finally {
      setIsMobileOtpBusy(false);
    }
  };

  const handleVerifyMobileOtpAndContinue = async () => {
    setErrorMessage(null);
    setStatusMessage(null);

    if (portalRole === 'driver' && !vehicleNumber.trim()) {
      setErrorMessage('Enter your vehicle registration number.');
      return;
    }
    if (!mobileOtpInput.trim()) {
      setErrorMessage('Enter the 6-digit OTP.');
      return;
    }

    const fullName =
      [firstName.trim(), lastName.trim()].filter(Boolean).join(' ') ||
      (portalRole === 'driver' ? 'RideNest Driver' : 'RideNest Rider');

    setIsMobileOtpBusy(true);
    try {
      const res = await RideNestApi.verifyMobileOtp(mobileNumber.trim(), mobileOtpInput.trim(), {
        name: fullName,
        role: portalRole,
      });
      if (!res.demoSessionToken || !res.user) {
        setErrorMessage('Mobile OTP verified, but session could not be created.');
        return;
      }
      enterDemoSession(
        {
          token: res.demoSessionToken,
          userId: res.user.id,
          email: res.user.email,
          fullName: res.user.fullName,
          role: res.user.role,
          mode: res.mode,
        },
        portalRole
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid mobile OTP.');
    } finally {
      setIsMobileOtpBusy(false);
    }
  };

  const fallbackToDemoEmailSession = async (email: string, pwd: string) => {
    const fullName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ') || undefined;
    const demo = await RideNestApi.createDemoEmailSession({
      email,
      password: pwd,
      fullName,
      role: 'rider',
    });
    if (!demo.demoSessionToken || !demo.user) {
      throw new Error('Could not start demo session.');
    }
    enterDemoSession(
      {
        token: demo.demoSessionToken,
        userId: demo.user.id,
        email: demo.user.email,
        fullName: demo.user.fullName,
        role: demo.user.role,
        mode: demo.mode,
      },
      'rider'
    );
  };

  const handleStartSignUp = async (email: string, pwd: string) => {
    persistPortalSelection('rider');
    const { error } = await signUp.password({
      emailAddress: email,
      password: pwd,
      ...(firstName.trim() ? { firstName: firstName.trim() } : {}),
      ...(lastName.trim() ? { lastName: lastName.trim() } : {}),
    });

    if (error) {
      const msg = formatError(error, 'Could not create your account.');
      // When Clerk instance enforces 15+ char or HIBP rules on a demo password, use server-verified demo mode cleanly
      if (msg.toLowerCase().includes('15 characters') || msg.toLowerCase().includes('breach')) {
        setDismissedClerkError(true);
        setErrorMessage(null);
        await signUp.reset();
        try {
          await fallbackToDemoEmailSession(email, pwd);
        } catch (demoErr) {
          setErrorMessage(demoErr instanceof Error ? demoErr.message : msg);
        }
        return;
      }
      setErrorMessage(msg);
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
      setDismissedClerkError(true);
      setErrorMessage(null);
      setStatusMessage(`We sent a confirmation OTP to ${email}.`);
      setStep('verify-signup');
    }
  };

  const handleRiderEmailPasswordSubmit = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setDismissedClerkError(false);

    const trimmedEmail = emailAddress.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Enter both your email address and password.');
      return;
    }

    const emailValidationError = validateEmailFormat(trimmedEmail);
    if (emailValidationError) {
      setErrorMessage(emailValidationError);
      return;
    }

    persistPortalSelection('rider');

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
        setDismissedClerkError(true);
        setErrorMessage(null);
        await signIn.reset();
        // Check if this email already has a Demo Mode session or needs registration
        try {
          await handleStartSignUp(trimmedEmail, password);
        } catch {
          await fallbackToDemoEmailSession(trimmedEmail, password);
        }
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

  const handleQuickDemoRiderLogin = async () => {
    setErrorMessage(null);
    setStatusMessage('Signing into Demo Rider account…');
    setDismissedClerkError(true);
    setIsMobileOtpBusy(true);
    try {
      await fallbackToDemoEmailSession('rider.demo@ridenest.app', 'Ride@2026');
    } catch (err) {
      setStatusMessage(null);
      setErrorMessage(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setIsMobileOtpBusy(false);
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
    setDismissedClerkError(false);
    const trimmedEmail = emailAddress.trim();
    if (!trimmedEmail) {
      setErrorMessage('Enter your email address to reset your password.');
      return;
    }
    const emailValidationError = validateEmailFormat(trimmedEmail);
    if (emailValidationError) {
      setErrorMessage(emailValidationError);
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
    setStatusMessage('Connecting to Google…');
    setDismissedClerkError(false);
    setSsoPending(true);
    persistPortalSelection('rider');
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const origin = window.location.origin;
        if (clerk.loaded && clerk.client?.signIn) {
          await clerk.client.signIn.authenticateWithRedirect({
            strategy: 'oauth_google',
            redirectUrl: `${origin}/sso-callback`,
            redirectUrlComplete: `${origin}/home`,
          });
          return;
        }
        const { error } = await signIn.sso({
          strategy: 'oauth_google',
          redirectUrl: `${origin}/home`,
          redirectCallbackUrl: `${origin}/sso-callback`,
        });
        if (error) {
          setStatusMessage(null);
          setErrorMessage(formatError(error, 'Google sign-in failed.'));
        }
        return;
      }

      const { createdSessionId, setActive, signUp: ssoSignUp } = await startSSOFlow({
        strategy: 'oauth_google',
      });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace('/(home)/home');
      } else if (ssoSignUp?.status === 'missing_requirements') {
        setStatusMessage(null);
        setErrorMessage('Additional account details are required to finish Google sign-up.');
      } else {
        setStatusMessage(null);
      }
    } catch (err) {
      setStatusMessage(null);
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

  const clerkFieldError = dismissedClerkError
    ? null
    : signInErrors.fields.identifier?.message ||
      signInErrors.fields.password?.message ||
      signInErrors.fields.code?.message ||
      signUpErrors.fields.emailAddress?.message ||
      signUpErrors.fields.password?.message ||
      signUpErrors.fields.code?.message ||
      signInErrors.global?.[0]?.message ||
      signUpErrors.global?.[0]?.message ||
      null;

  const fieldError = errorMessage || clerkFieldError;
  const accentColor = portalRole === 'driver' ? '#059669' : '#208AEF';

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
                {portalRole === 'driver'
                  ? 'Driver Registration (Mobile Number + OTP)'
                  : 'Rider Login & Registration'}
              </ThemedText>
            </View>

            <ThemedView type="backgroundElement" style={styles.card}>
              {step === 'auth' ? (
                <View style={styles.portalSwitchRow}>
                  {(['rider', 'driver'] as const).map((role) => {
                    const active = portalRole === role;
                    return (
                      <Pressable
                        key={role}
                        accessibilityRole="button"
                        onPress={() => {
                          setPortalRole(role);
                          setErrorMessage(null);
                          setStatusMessage(null);
                          setDismissedClerkError(true);
                        }}
                        style={[
                          styles.portalTab,
                          {
                            borderColor: active
                              ? role === 'driver'
                                ? '#059669'
                                : '#208AEF'
                              : theme.backgroundSelected,
                            backgroundColor: active
                              ? role === 'driver'
                                ? 'rgba(5, 150, 105, 0.16)'
                                : 'rgba(32, 138, 239, 0.16)'
                              : theme.background,
                          },
                        ]}>
                        <ThemedText type="smallBold" style={{ textAlign: 'center' }}>
                          {role === 'rider' ? 'Rider' : 'Driver'}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {statusMessage ? (
                <View style={styles.infoBox}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {statusMessage}
                  </ThemedText>
                </View>
              ) : null}

              {fieldError ? (
                <View style={styles.errorBox}>
                  <ThemedText type="small" style={styles.errorText}>
                    {fieldError}
                  </ThemedText>
                </View>
              ) : null}

              {/* DRIVER PORTAL: Mobile Number + OTP ONLY (No Email & Password) */}
              {step === 'auth' && portalRole === 'driver' ? (
                <>
                  <View style={styles.nameRow}>
                    <TextInput
                      value={firstName}
                      onChangeText={setFirstName}
                      placeholder="Driver Name"
                      placeholderTextColor={theme.textSecondary}
                      autoCapitalize="words"
                      style={[...inputStyle, styles.halfInput]}
                    />
                    <TextInput
                      value={lastName}
                      onChangeText={setLastName}
                      placeholder="Last Name (opt)"
                      placeholderTextColor={theme.textSecondary}
                      autoCapitalize="words"
                      style={[...inputStyle, styles.halfInput]}
                    />
                  </View>

                  <View style={styles.nameRow}>
                    <TextInput
                      value={mobileNumber}
                      onChangeText={setMobileNumber}
                      placeholder="Mobile number (10 digits)"
                      placeholderTextColor={theme.textSecondary}
                      keyboardType="phone-pad"
                      style={[...inputStyle, { flex: 1 }]}
                    />
                    <Pressable
                      disabled={isBusy}
                      onPress={handleSendMobileOtp}
                      style={[styles.otpActionBtn, { backgroundColor: '#059669' }]}>
                      <ThemedText type="smallBold" style={{ color: '#fff', fontSize: 12 }}>
                        {isMobileOtpBusy ? '…' : 'Send OTP'}
                      </ThemedText>
                    </Pressable>
                  </View>

                  {mobileOtpSentInfo ? (
                    <View style={styles.infoBox}>
                      <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 12 }}>
                        {mobileOtpSentInfo}
                      </ThemedText>
                    </View>
                  ) : null}

                  <TextInput
                    value={mobileOtpInput}
                    onChangeText={setMobileOtpInput}
                    placeholder="Enter 6-digit OTP"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="number-pad"
                    style={inputStyle}
                  />

                  <View style={styles.channelRow}>
                    {RIDE_OPTIONS.map((opt) => {
                      const selected = vehicleType === opt.id;
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => setVehicleType(opt.id)}
                          style={[
                            styles.channelPill,
                            {
                              borderColor: selected ? '#059669' : theme.backgroundSelected,
                              backgroundColor: selected ? '#059669' : theme.background,
                            },
                          ]}>
                          <ThemedText
                            type="smallBold"
                            style={{
                              fontSize: 11,
                              color: selected ? '#ffffff' : theme.textSecondary,
                            }}>
                            {opt.icon} {opt.name}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>

                  <TextInput
                    value={vehicleNumber}
                    onChangeText={setVehicleNumber}
                    placeholder="Vehicle number (e.g. KA 13 RN 4821)"
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize="characters"
                    style={inputStyle}
                  />

                  <Pressable
                    disabled={isBusy}
                    onPress={handleVerifyMobileOtpAndContinue}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      { backgroundColor: '#059669' },
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <ThemedText type="smallBold" style={styles.primaryButtonText}>
                        Verify OTP & Open Driver Dashboard
                      </ThemedText>
                    )}
                  </Pressable>
                </>
              ) : null}

              {/* RIDER PORTAL: Two Clean Ways (1. Email & Password | 2. Mobile Number + OTP) */}
              {step === 'auth' && portalRole === 'rider' ? (
                <>
                  <View style={styles.channelRow}>
                    {(
                      [
                        { id: 'email_password', label: '1. Email & Password' },
                        { id: 'mobile_otp', label: '2. Mobile + OTP' },
                      ] as const
                    ).map((way) => {
                      const active = authWay === way.id;
                      return (
                        <Pressable
                          key={way.id}
                          onPress={() => {
                            setAuthWay(way.id);
                            setErrorMessage(null);
                            setDismissedClerkError(true);
                          }}
                          style={[
                            styles.channelPill,
                            {
                              flex: 1,
                              alignItems: 'center',
                              borderColor: active ? accentColor : theme.backgroundSelected,
                              backgroundColor: active ? accentColor : theme.background,
                            },
                          ]}>
                          <ThemedText
                            type="smallBold"
                            style={{
                              fontSize: 12,
                              color: active ? '#ffffff' : theme.textSecondary,
                            }}>
                            {way.label}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>

                  {authWay === 'mobile_otp' ? (
                    <>
                      <TextInput
                        value={firstName}
                        onChangeText={setFirstName}
                        placeholder="Your Name (optional)"
                        placeholderTextColor={theme.textSecondary}
                        autoCapitalize="words"
                        style={inputStyle}
                      />

                      <View style={styles.nameRow}>
                        <TextInput
                          value={mobileNumber}
                          onChangeText={setMobileNumber}
                          placeholder="Mobile number (10 digits)"
                          placeholderTextColor={theme.textSecondary}
                          keyboardType="phone-pad"
                          style={[...inputStyle, { flex: 1 }]}
                        />
                        <Pressable
                          disabled={isBusy}
                          onPress={handleSendMobileOtp}
                          style={[styles.otpActionBtn, { backgroundColor: '#208AEF' }]}>
                          <ThemedText type="smallBold" style={{ color: '#fff', fontSize: 12 }}>
                            {isMobileOtpBusy ? '…' : 'Send OTP'}
                          </ThemedText>
                        </Pressable>
                      </View>

                      {mobileOtpSentInfo ? (
                        <View style={styles.infoBox}>
                          <ThemedText
                            type="small"
                            themeColor="textSecondary"
                            style={{ fontSize: 12 }}>
                            {mobileOtpSentInfo}
                          </ThemedText>
                        </View>
                      ) : null}

                      <TextInput
                        value={mobileOtpInput}
                        onChangeText={setMobileOtpInput}
                        placeholder="Enter 6-digit OTP"
                        placeholderTextColor={theme.textSecondary}
                        keyboardType="number-pad"
                        style={inputStyle}
                      />

                      <Pressable
                        disabled={isBusy}
                        onPress={handleVerifyMobileOtpAndContinue}
                        style={({ pressed }) => [
                          styles.primaryButton,
                          { backgroundColor: '#208AEF' },
                          (pressed || isBusy) && styles.pressed,
                        ]}>
                        {isBusy ? (
                          <ActivityIndicator color="#ffffff" />
                        ) : (
                          <ThemedText type="smallBold" style={styles.primaryButtonText}>
                            Verify OTP & Open Rider Home
                          </ThemedText>
                        )}
                      </Pressable>
                    </>
                  ) : (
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
                        onChangeText={(text) => {
                          setErrorMessage(null);
                          setDismissedClerkError(true);
                          setEmailAddress(text);
                        }}
                        placeholder="Email address (e.g. name@gmail.com)"
                        placeholderTextColor={theme.textSecondary}
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="email-address"
                        textContentType="emailAddress"
                        style={inputStyle}
                      />

                      <View
                        style={[
                          styles.passwordWrapper,
                          {
                            backgroundColor: theme.background,
                            borderColor: theme.backgroundSelected,
                          },
                        ]}>
                        <TextInput
                          value={password}
                          onChangeText={(text) => {
                            setErrorMessage(null);
                            setDismissedClerkError(true);
                            setPassword(text);
                          }}
                          placeholder="Password"
                          placeholderTextColor={theme.textSecondary}
                          secureTextEntry={!showPassword}
                          textContentType={isExplicitSignUp ? 'newPassword' : 'password'}
                          style={[styles.passwordInput, { color: theme.text }]}
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                          hitSlop={8}
                          onPress={() => setShowPassword((prev) => !prev)}
                          style={styles.showToggle}>
                          <ThemedText type="linkPrimary" style={styles.showToggleText}>
                            {showPassword ? 'Hide' : 'Show'}
                          </ThemedText>
                        </Pressable>
                      </View>

                      <Pressable
                        disabled={isBusy}
                        onPress={handleRiderEmailPasswordSubmit}
                        style={({ pressed }) => [
                          styles.primaryButton,
                          { backgroundColor: '#208AEF' },
                          (pressed || isBusy) && styles.pressed,
                        ]}>
                        {isBusy ? (
                          <ActivityIndicator color="#ffffff" />
                        ) : (
                          <ThemedText type="smallBold" style={styles.primaryButtonText}>
                            {isExplicitSignUp ? 'Register & Open Rider Home' : 'Sign in as Rider'}
                          </ThemedText>
                        )}
                      </Pressable>

                      <Pressable
                        disabled={isBusy}
                        onPress={handleQuickDemoRiderLogin}
                        style={({ pressed }) => [
                          styles.secondaryButton,
                          {
                            backgroundColor: 'rgba(32, 138, 239, 0.1)',
                            borderColor: '#208AEF',
                          },
                          (pressed || isBusy) && styles.pressed,
                        ]}>
                        <ThemedText type="smallBold" style={{ color: '#208AEF' }}>
                          Quick Demo Rider (rider.demo@ridenest.app)
                        </ThemedText>
                      </Pressable>

                      <View style={styles.dividerRow}>
                        <View
                          style={[styles.dividerLine, { backgroundColor: theme.backgroundSelected }]}
                        />
                        <ThemedText type="small" themeColor="textSecondary">
                          or
                        </ThemedText>
                        <View
                          style={[styles.dividerLine, { backgroundColor: theme.backgroundSelected }]}
                        />
                      </View>

                      <Pressable
                        accessibilityRole="button"
                        disabled={isBusy}
                        onPress={handleGoogleSignIn}
                        style={({ pressed }) => [
                          styles.secondaryButton,
                          {
                            backgroundColor: theme.background,
                            borderColor: theme.backgroundSelected,
                          },
                          (pressed || isBusy) && styles.pressed,
                        ]}>
                        <ThemedText type="smallBold">Continue with Google</ThemedText>
                      </Pressable>

                      <View style={styles.linksRow}>
                        <Pressable
                          onPress={() => {
                            setErrorMessage(null);
                            setStatusMessage(null);
                            setDismissedClerkError(true);
                            setIsExplicitSignUp((prev) => !prev);
                          }}>
                          <ThemedText type="linkPrimary">
                            {isExplicitSignUp ? 'Have an account? Sign in' : 'New Rider? Register'}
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
                  )}
                </>
              ) : null}

              {step === 'verify-signup' ? (
                <>
                  <TextInput
                    value={code}
                    onChangeText={setCode}
                    placeholder="Verification OTP code"
                    placeholderTextColor={theme.textSecondary}
                    keyboardType="number-pad"
                    style={inputStyle}
                  />
                  <Pressable
                    disabled={isBusy}
                    onPress={handleVerifySignUpCode}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      { backgroundColor: accentColor },
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <ThemedText type="smallBold" style={styles.primaryButtonText}>
                        Confirm & Verify
                      </ThemedText>
                    )}
                  </Pressable>
                  <View style={styles.linksRow}>
                    <Pressable
                      disabled={isBusy}
                      onPress={() => signUp.verifications.sendEmailCode()}>
                      <ThemedText type="linkPrimary">Resend OTP</ThemedText>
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
                      { backgroundColor: accentColor },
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
                    onChangeText={(text) => {
                      setErrorMessage(null);
                      setDismissedClerkError(true);
                      setEmailAddress(text);
                    }}
                    placeholder="Email address (e.g. name@gmail.com)"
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
                      { backgroundColor: accentColor },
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
                      { backgroundColor: accentColor },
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
                  <View
                    style={[
                      styles.passwordWrapper,
                      {
                        backgroundColor: theme.background,
                        borderColor: theme.backgroundSelected,
                      },
                    ]}>
                    <TextInput
                      value={newPassword}
                      onChangeText={(text) => {
                        setErrorMessage(null);
                        setDismissedClerkError(true);
                        setNewPassword(text);
                      }}
                      placeholder="New password"
                      placeholderTextColor={theme.textSecondary}
                      secureTextEntry={!showNewPassword}
                      textContentType="newPassword"
                      style={[styles.passwordInput, { color: theme.text }]}
                    />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        showNewPassword ? 'Hide new password' : 'Show new password'
                      }
                      hitSlop={8}
                      onPress={() => setShowNewPassword((prev) => !prev)}
                      style={styles.showToggle}>
                      <ThemedText type="linkPrimary" style={styles.showToggleText}>
                        {showNewPassword ? 'Hide' : 'Show'}
                      </ThemedText>
                    </Pressable>
                  </View>
                  <Pressable
                    disabled={isBusy}
                    onPress={handleSubmitNewPassword}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      { backgroundColor: accentColor },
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
    maxWidth: Math.min(460, MaxContentWidth),
    padding: Spacing.four,
    borderRadius: Spacing.four,
    gap: Spacing.three,
  },
  portalSwitchRow: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  portalTab: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  channelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  channelPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  otpGroup: {
    gap: Spacing.two,
  },
  otpActionBtn: {
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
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
    fontSize: 15,
  },
  passwordWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: Spacing.three,
    fontSize: 15,
  },
  showToggle: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  showToggleText: {
    fontSize: 13,
    fontWeight: '700',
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
  infoBox: {
    backgroundColor: 'rgba(2, 134, 255, 0.08)',
    padding: Spacing.two,
    borderRadius: Spacing.two,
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
