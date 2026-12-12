import { isClerkAPIResponseError, useClerk, useSignIn, useSignUp, useSSO } from '@clerk/expo';
import { type Href, useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RIDE_OPTIONS, type RideTierId } from '@/constants/rides';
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

type PendingMobileSession = {
  token: string;
  userId: string;
  email: string;
  fullName: string;
  role: 'rider' | 'driver' | 'both';
  mode: string;
  phone: string;
};

const PRIMARY_GREEN = '#0E7A5A';
const BG_COLOR = '#F6F8F5';
const INACTIVE_TAB_BG = '#F0F2F0';
const BORDER_COLOR = '#E5E7EB';
const TEXT_DARK = '#111827';
const HELPER_GRAY = '#6B7280';
const DEMO_TEST_OTP = '123456';

function getRiderNameCacheKey(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `ridenest_rider_name_${normalized}`;
}

function loadCachedRiderName(phone: string): string | null {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      const value = window.localStorage.getItem(getRiderNameCacheKey(phone));
      return value && value.trim() ? value.trim() : null;
    } catch {
      return null;
    }
  }
  return null;
}

function saveCachedRiderName(phone: string, fullName: string): void {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getRiderNameCacheKey(phone), fullName.trim());
    } catch {
      // Ignore storage access errors.
    }
  }
}

function maskIndianMobile(digits: string): string {
  if (digits.length !== 10) return '+91 XXXXX XXXXX';
  return `+91 ${digits.slice(0, 2)}XXX XX${digits.slice(-3)}`;
}

function isValidIndianVehicleNumber(value: string): boolean {
  const normalized = value.trim().toUpperCase().replace(/\s+/g, ' ');
  return /^[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}$/.test(normalized);
}

function PasswordEyeIcon({ visible }: { visible: boolean }) {
  return (
    <View style={styles.eyeWrap}>
      <View style={styles.eyeOutline}>
        <View style={styles.eyePupil} />
      </View>
      {!visible ? <View style={styles.eyeSlash} /> : null}
    </View>
  );
}

export default function SignInScreen() {
  const router = useRouter();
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
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpMode, setDemoOtpMode] = useState(true);
  const [otpSuccessMsg, setOtpSuccessMsg] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  const [vehicleType, setVehicleType] = useState<RideTierId>('auto');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [drivingLicenseNumber, setDrivingLicenseNumber] = useState('');
  const [showDriverCompleteSheet, setShowDriverCompleteSheet] = useState(false);

  const [showNameSheet, setShowNameSheet] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [isSavingName, setIsSavingName] = useState(false);
  const [pendingSession, setPendingSession] = useState<PendingMobileSession | null>(null);

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [dismissedClerkError, setDismissedClerkError] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [ssoPending, setSsoPending] = useState(false);

  const otpRef0 = useRef<ComponentRef<typeof TextInput> | null>(null);
  const otpRef1 = useRef<ComponentRef<typeof TextInput> | null>(null);
  const otpRef2 = useRef<ComponentRef<typeof TextInput> | null>(null);
  const otpRef3 = useRef<ComponentRef<typeof TextInput> | null>(null);
  const otpRef4 = useRef<ComponentRef<typeof TextInput> | null>(null);
  const otpRef5 = useRef<ComponentRef<typeof TextInput> | null>(null);
  const otpInputRefs = [otpRef0, otpRef1, otpRef2, otpRef3, otpRef4, otpRef5];

  useEffect(() => {
    if (otpSent && (portalRole === 'driver' || authWay === 'mobile_otp')) {
      const timer = setTimeout(() => {
        otpInputRefs[0]?.current?.focus();
      }, 90);
      return () => clearTimeout(timer);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otpSent, portalRole, authWay]);

  useEffect(() => {
    if (!otpSent || resendSeconds <= 0) return undefined;
    const interval = setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [otpSent, resendSeconds]);

  const isEmailBusy = signInFetchStatus === 'fetching' || signUpFetchStatus === 'fetching';
  const isBusy = isEmailBusy || ssoPending || isSendingOtp || isVerifyingOtp;

  const persistPortalSelection = (roleOverride?: 'rider' | 'driver') => {
    const activeRole = roleOverride ?? portalRole;
    setIntendedPortalRole(activeRole);
    savePortalRolePreference(activeRole);

    if (activeRole === 'driver') {
      const fullName =
        [firstName.trim(), lastName.trim()].filter(Boolean).join(' ') || 'RideNest Driver';
      const draft = {
        name: fullName,
        phone: mobileNumber.trim() ? `+91 ${mobileNumber.trim()}` : '',
        vehicleType,
        vehicleNumber: vehicleNumber.trim().toUpperCase(),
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

  const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleOtpBoxChange = (index: number, rawValue: string) => {
    setErrorMessage(null);
    const cleaned = rawValue.replace(/\D/g, '');

    if (cleaned.length > 1) {
      const next = [...otpDigits];
      for (let i = 0; i < 6; i += 1) {
        next[i] = cleaned[i] ?? next[i] ?? '';
      }
      setOtpDigits(next);
      const nextFocus = Math.min(5, cleaned.length - 1);
      otpInputRefs[nextFocus]?.current?.focus();
      return;
    }

    const next = [...otpDigits];
    next[index] = cleaned;
    setOtpDigits(next);
    if (cleaned && index < 5) {
      otpInputRefs[index + 1]?.current?.focus();
    }
  };

  const handleOtpBoxKeyPress = (index: number, key: string) => {
    if (key === 'Backspace' && !otpDigits[index] && index > 0) {
      const next = [...otpDigits];
      next[index - 1] = '';
      setOtpDigits(next);
      otpInputRefs[index - 1]?.current?.focus();
    }
  };

  const handleSendMobileOtp = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setOtpSuccessMsg(null);

    const digits = mobileNumber.replace(/\D/g, '');
    if (digits.length !== 10) {
      setErrorMessage('Enter a valid 10-digit mobile number');
      return;
    }

    setIsSendingOtp(true);
    try {
      if (demoOtpMode) {
        // Demo OTP Mode ON: do not call real SMS API, use fixed Test OTP 123456
        await new Promise((resolve) => setTimeout(resolve, 200));
        setOtpSent(true);
        setResendSeconds(30);
        setOtpDigits(['', '', '', '', '', '']);
        setOtpSuccessMsg(`OTP sent to ${maskIndianMobile(digits)} (Demo Mode)`);
        return;
      }

      // Demo OTP Mode OFF: attempt Clerk phone OTP API (no OTP ever displayed on screen)
      setDismissedClerkError(true);
      const { error: smsErr } = await signIn.create({ identifier: `+91${digits}` });
      if (smsErr || signIn.status !== 'needs_first_factor') {
        await signIn.reset().catch(() => undefined);
        setErrorMessage('Failed to send OTP. Please try again or use Demo Mode.');
        return;
      }

      setOtpSent(true);
      setResendSeconds(30);
      setOtpDigits(['', '', '', '', '', '']);
      setOtpSuccessMsg(`OTP sent to ${maskIndianMobile(digits)}`);
    } catch {
      setErrorMessage('Failed to send OTP. Please try again or use Demo Mode.');
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyMobileOtpAndContinue = async () => {
    setErrorMessage(null);
    setStatusMessage(null);

    const digits = mobileNumber.replace(/\D/g, '');
    if (portalRole === 'driver') {
      if (!firstName.trim()) {
        setErrorMessage('First name is required');
        return;
      }
      if (digits.length !== 10) {
        setErrorMessage('Enter a valid 10-digit mobile number');
        return;
      }
      const otpCode = otpDigits.join('');
      if (otpCode.length !== 6) {
        setErrorMessage('Please enter the 6-digit OTP');
        return;
      }
      if (!isValidIndianVehicleNumber(vehicleNumber)) {
        setErrorMessage('Enter valid vehicle number like KA 01 AB 1234');
        return;
      }

      if (demoOtpMode && otpCode !== DEMO_TEST_OTP) {
        setErrorMessage('Invalid Test OTP. Enter 123456 or tap the Demo Test OTP box.');
        return;
      }

      const driverName = [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
      setIsVerifyingOtp(true);
      try {
        if (!demoOtpMode) {
          if (signIn.status === 'complete') {
            await signIn.finalize({ navigate: navigateAfterAuth });
            return;
          }
          setErrorMessage('Failed to verify SMS OTP. Please use Demo OTP Mode.');
          return;
        }

        const res = await RideNestApi.createDemoEmailSession({
          email: `91${digits}@mobile.ridenest.demo`,
          password: `rn_demo_91${digits}`,
          fullName: driverName,
          role: 'driver',
        });
        if (!res.demoSessionToken || !res.user) {
          setErrorMessage('Mobile OTP verified, but session could not be created.');
          return;
        }
        await RideNestApi.updateProfile(res.demoSessionToken, {
          fullName: driverName,
          phone: `+91${digits}`,
        }).catch(() => undefined);

        const profileComplete = Boolean(
          driverName.trim() && isValidIndianVehicleNumber(vehicleNumber)
        );
        if (!profileComplete) {
          setPendingSession({
            token: res.demoSessionToken,
            userId: res.user.id,
            email: res.user.email,
            fullName: res.user.fullName,
            role: res.user.role,
            mode: res.mode,
            phone: `+91${digits}`,
          });
          setShowDriverCompleteSheet(true);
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
          'driver'
        );
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Invalid mobile OTP.');
      } finally {
        setIsVerifyingOtp(false);
      }
      return;
    }

    if (digits.length !== 10) {
      setErrorMessage('Enter a valid 10-digit mobile number');
      return;
    }

    const otpCode = otpDigits.join('');
    if (otpCode.length !== 6) {
      setErrorMessage('Please enter the 6-digit OTP');
      return;
    }

    if (demoOtpMode && otpCode !== DEMO_TEST_OTP) {
      setErrorMessage('Invalid Test OTP. Enter 123456 or tap the Demo Test OTP box.');
      return;
    }

    const fullPhone = `+91${digits}`;
    const cachedName = loadCachedRiderName(fullPhone);

    setIsVerifyingOtp(true);
    try {
      if (!demoOtpMode) {
        if (signIn.status === 'complete') {
          await signIn.finalize({ navigate: navigateAfterAuth });
          return;
        }
        setErrorMessage('Failed to verify SMS OTP. Please use Demo OTP Mode.');
        return;
      }

      const res = await RideNestApi.createDemoEmailSession({
        email: `91${digits}@mobile.ridenest.demo`,
        password: `rn_demo_91${digits}`,
        fullName: cachedName || 'RideNest Rider',
        role: 'rider',
      });
      if (!res.demoSessionToken || !res.user) {
        setErrorMessage('Mobile OTP verified, but session could not be created.');
        return;
      }
      await RideNestApi.updateProfile(res.demoSessionToken, {
        phone: fullPhone,
      }).catch(() => undefined);

      const returnedName = res.user.fullName?.trim() ?? '';
      const hasSavedName =
        Boolean(cachedName) ||
        (Boolean(returnedName) &&
          returnedName !== 'RideNest Rider' &&
          returnedName !== 'RideNest User');

      if (!hasSavedName) {
        setPendingSession({
          token: res.demoSessionToken,
          userId: res.user.id,
          email: res.user.email,
          fullName: returnedName,
          role: res.user.role,
          mode: res.mode,
          phone: fullPhone,
        });
        setNameInput('');
        setNameError(null);
        setShowNameSheet(true);
        return;
      }

      const finalName = cachedName || returnedName;
      enterDemoSession(
        {
          token: res.demoSessionToken,
          userId: res.user.id,
          email: res.user.email,
          fullName: finalName,
          role: res.user.role,
          mode: res.mode,
        },
        'rider'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid mobile OTP.');
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSaveNameAndContinue = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      setNameError('Please enter your full name');
      return;
    }
    if (!pendingSession) return;

    setNameError(null);
    setIsSavingName(true);
    try {
      await RideNestApi.updateProfile(pendingSession.token, { fullName: trimmed });
      saveCachedRiderName(pendingSession.phone, trimmed);
      setShowNameSheet(false);
      enterDemoSession(
        {
          token: pendingSession.token,
          userId: pendingSession.userId,
          email: pendingSession.email,
          fullName: trimmed,
          role: pendingSession.role,
          mode: pendingSession.mode,
        },
        'rider'
      );
    } catch (err) {
      setNameError(err instanceof Error ? err.message : 'Could not save your name.');
    } finally {
      setIsSavingName(false);
    }
  };

  const fallbackToDemoEmailSession = async (email: string, pwd: string) => {
    const demo = await RideNestApi.createDemoEmailSession({
      email,
      password: pwd,
      role: 'rider',
    });
    if (!demo.demoSessionToken || !demo.user) {
      throw new Error('Could not start session.');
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
    });

    if (error) {
      const msg = formatError(error, 'Could not create your account.');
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
    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      setErrorMessage('Please enter a valid email');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters');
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
    if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
      setErrorMessage('Please enter a valid email');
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
    if (newPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters');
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

  const getInputBoxStyle = (fieldKey: string) => [
    styles.input,
    focusedField === fieldKey ? styles.inputFocused : null,
  ];

  const renderDemoModeBanner = () => (
    <View style={styles.demoNoticeBox}>
      <Text style={styles.demoNoticeText}>
        Demo Mode: SMS is not configured. Use Test OTP for demo.
      </Text>
      <View style={styles.demoSwitchRow}>
        <Text style={styles.demoSwitchLabel}>
          Demo OTP Mode {demoOtpMode ? 'ON' : 'OFF'}
        </Text>
        <Switch
          accessibilityLabel="Demo OTP Mode"
          value={demoOtpMode}
          onValueChange={(nextVal) => {
            setDemoOtpMode(nextVal);
            setOtpSent(false);
            setOtpSuccessMsg(null);
            setOtpDigits(['', '', '', '', '', '']);
            setResendSeconds(0);
            setErrorMessage(null);
          }}
          trackColor={{ false: '#D1D5DB', true: PRIMARY_GREEN }}
          thumbColor="#FFFFFF"
        />
      </View>
    </View>
  );

  const renderDemoAutoFillBox = () =>
    otpSent && demoOtpMode ? (
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setErrorMessage(null);
          setOtpDigits(['1', '2', '3', '4', '5', '6']);
        }}
        style={styles.demoOtpAutofillBox}>
        <Text style={styles.demoOtpAutofillText}>
          Demo Test OTP: 123456 - For demo only, tap to auto-fill
        </Text>
      </Pressable>
    ) : null;

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* Clean Brand Header */}
            <View style={styles.header}>
              <View style={styles.logoBadge}>
                <Text style={styles.logoMark}>R</Text>
              </View>
              <Text style={styles.headerTitle}>
                {portalRole === 'driver' ? 'Welcome Driver' : 'Welcome to RideNest'}
              </Text>
              <Text style={styles.headerSubtitle}>
                {portalRole === 'driver'
                  ? 'Sign up to start earning with RideNest'
                  : 'Login to book your ride'}
              </Text>
            </View>

            {/* Elevated White Auth Card */}
            <View style={styles.card}>
              {step === 'auth' ? (
                <View style={styles.portalSegmentedTrack}>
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
                          setOtpSuccessMsg(null);
                          setResendSeconds(0);
                          setOtpSent(false);
                          setOtpDigits(['', '', '', '', '', '']);
                          setDismissedClerkError(true);
                        }}
                        style={[styles.portalSegmentBtn, active ? styles.segmentActive : null]}>
                        <Text
                          style={[
                            styles.segmentText,
                            active ? styles.segmentTextActive : styles.segmentTextInactive,
                          ]}>
                          {role === 'rider' ? 'Rider' : 'Driver'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {statusMessage ? (
                <View style={styles.successBox}>
                  <Text style={styles.successText}>{statusMessage}</Text>
                </View>
              ) : null}

              {fieldError ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{fieldError}</Text>
                </View>
              ) : null}

              {/* DRIVER PORTAL: Production Sign-Up & Mobile OTP */}
              {step === 'auth' && portalRole === 'driver' ? (
                <View style={styles.fieldsStack}>
                  <View>
                    <Text style={styles.label}>First Name *</Text>
                    <TextInput
                      accessibilityLabel="First Name"
                      value={firstName}
                      onChangeText={(txt) => {
                        setErrorMessage(null);
                        setFirstName(txt);
                      }}
                      onFocus={() => setFocusedField('drvFirst')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Enter first name"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="words"
                      autoCorrect={false}
                      style={getInputBoxStyle('drvFirst')}
                    />
                  </View>

                  <View>
                    <Text style={styles.label}>Last Name (Optional)</Text>
                    <TextInput
                      accessibilityLabel="Last Name"
                      value={lastName}
                      onChangeText={setLastName}
                      onFocus={() => setFocusedField('drvLast')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Enter last name"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="words"
                      style={getInputBoxStyle('drvLast')}
                    />
                  </View>

                  <View>
                    <Text style={styles.label}>Mobile Number *</Text>
                    <View
                      style={[
                        styles.phoneInputWrap,
                        focusedField === 'drvPhone' ? styles.inputFocused : null,
                      ]}>
                      <Text style={styles.countryPrefix}>+91</Text>
                      <TextInput
                        accessibilityLabel="Mobile Number"
                        value={mobileNumber}
                        onChangeText={(txt) => {
                          setErrorMessage(null);
                          setMobileNumber(txt.replace(/\D/g, '').slice(0, 10));
                        }}
                        onFocus={() => setFocusedField('drvPhone')}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Enter 10-digit mobile number"
                        placeholderTextColor="#9CA3AF"
                        keyboardType="phone-pad"
                        maxLength={10}
                        style={styles.phoneInputInner}
                      />
                    </View>
                  </View>

                  {renderDemoModeBanner()}

                  <Pressable
                    accessibilityRole="button"
                    disabled={isBusy || (otpSent && resendSeconds > 0)}
                    onPress={handleSendMobileOtp}
                    style={({ pressed }) => [
                      otpSent ? styles.secondaryGreenBtn : styles.primaryButton,
                      (pressed || isBusy || (otpSent && resendSeconds > 0)) && styles.pressed,
                    ]}>
                    {isSendingOtp ? (
                      <ActivityIndicator color={otpSent ? PRIMARY_GREEN : '#FFFFFF'} />
                    ) : (
                      <Text
                        style={otpSent ? styles.secondaryGreenBtnText : styles.primaryButtonText}>
                        {otpSent
                          ? resendSeconds > 0
                            ? `Resend OTP in 00:${String(resendSeconds).padStart(2, '0')}`
                            : 'Resend OTP'
                          : 'Send OTP'}
                      </Text>
                    )}
                  </Pressable>

                  {otpSuccessMsg ? (
                    <View style={styles.successBox}>
                      <Text style={styles.successText}>{otpSuccessMsg}</Text>
                    </View>
                  ) : null}

                  {otpSent ? (
                    <View style={{ gap: 10 }}>
                      <Text style={styles.label}>Enter 6-Digit OTP *</Text>
                      <View style={styles.otpBoxesRow}>
                        {otpDigits.map((digit, index) => (
                          <TextInput
                            key={`drv-otp-box-${index}`}
                            ref={otpInputRefs[index]}
                            accessibilityLabel={`Driver OTP digit ${index + 1}`}
                            value={digit}
                            onChangeText={(txt) => handleOtpBoxChange(index, txt)}
                            onKeyPress={({ nativeEvent }) =>
                              handleOtpBoxKeyPress(index, nativeEvent.key)
                            }
                            onFocus={() => setFocusedField(`drv-otp-${index}`)}
                            onBlur={() => setFocusedField(null)}
                            keyboardType="number-pad"
                            maxLength={index === 0 ? 6 : 1}
                            textAlign="center"
                            style={[
                              styles.otpBox,
                              (focusedField === `drv-otp-${index}` || Boolean(digit)) &&
                                styles.otpBoxActive,
                            ]}
                          />
                        ))}
                      </View>
                      {renderDemoAutoFillBox()}
                    </View>
                  ) : null}

                  <View>
                    <Text style={styles.label}>Vehicle Type *</Text>
                    <View style={styles.vehicleCardsRow}>
                      {RIDE_OPTIONS.map((opt) => {
                        const selected = vehicleType === opt.id;
                        return (
                          <Pressable
                            key={opt.id}
                            accessibilityRole="button"
                            onPress={() => setVehicleType(opt.id)}
                            style={[
                              styles.vehicleCard,
                              selected ? styles.vehicleCardSelected : null,
                            ]}>
                            <Text style={styles.vehicleCardIcon}>{opt.icon}</Text>
                            <Text
                              style={[
                                styles.vehicleCardLabel,
                                selected ? styles.vehicleCardLabelSelected : null,
                              ]}>
                              {opt.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View>
                    <Text style={styles.label}>Vehicle Number *</Text>
                    <TextInput
                      accessibilityLabel="Vehicle Number"
                      value={vehicleNumber}
                      onChangeText={(txt) => {
                        setErrorMessage(null);
                        setVehicleNumber(txt.toUpperCase());
                      }}
                      onFocus={() => setFocusedField('drvVeh')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="KA 01 AB 1234"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="characters"
                      autoCorrect={false}
                      style={getInputBoxStyle('drvVeh')}
                    />
                  </View>

                  <View>
                    <Text style={styles.label}>Driving License Number</Text>
                    <TextInput
                      accessibilityLabel="Driving License Number"
                      value={drivingLicenseNumber}
                      onChangeText={(txt) => setDrivingLicenseNumber(txt.toUpperCase())}
                      onFocus={() => setFocusedField('drvDl')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Enter DL number"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="characters"
                      autoCorrect={false}
                      style={getInputBoxStyle('drvDl')}
                    />
                    <Text style={[styles.helperText, { marginTop: 6 }]}>
                      Required for verification in real app
                    </Text>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    disabled={isBusy}
                    onPress={handleVerifyMobileOtpAndContinue}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isVerifyingOtp ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Verify OTP</Text>
                    )}
                  </Pressable>
                </View>
              ) : null}

              {/* RIDER PORTAL: Segmented [ Email & Password | Mobile + OTP ] */}
              {step === 'auth' && portalRole === 'rider' ? (
                <View style={styles.fieldsStack}>
                  <View style={styles.authSegmentedTrack}>
                    {(
                      [
                        { id: 'email_password', label: 'Email & Password' },
                        { id: 'mobile_otp', label: 'Mobile + OTP' },
                      ] as const
                    ).map((way) => {
                      const active = authWay === way.id;
                      return (
                        <Pressable
                          key={way.id}
                          accessibilityRole="button"
                          onPress={() => {
                            setAuthWay(way.id);
                            setErrorMessage(null);
                            setStatusMessage(null);
                            setDismissedClerkError(true);
                          }}
                          style={[styles.authSegmentBtn, active ? styles.segmentActive : null]}>
                          <Text
                            style={[
                              styles.segmentText,
                              active ? styles.segmentTextActive : styles.segmentTextInactive,
                            ]}>
                            {way.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {authWay === 'mobile_otp' ? (
                    <View style={styles.fieldsStack}>
                      <View>
                        <Text style={styles.label}>Mobile Number</Text>
                        <View
                          style={[
                            styles.phoneInputWrap,
                            focusedField === 'riderPhone' ? styles.inputFocused : null,
                          ]}>
                          <Text style={styles.countryPrefix}>+91</Text>
                          <TextInput
                            accessibilityLabel="Mobile Number"
                            value={mobileNumber}
                            onChangeText={(txt) => {
                              setErrorMessage(null);
                              setMobileNumber(txt.replace(/\D/g, '').slice(0, 10));
                            }}
                            onFocus={() => setFocusedField('riderPhone')}
                            onBlur={() => setFocusedField(null)}
                            placeholder="Enter 10-digit mobile number"
                            placeholderTextColor="#9CA3AF"
                            keyboardType="phone-pad"
                            maxLength={10}
                            style={styles.phoneInputInner}
                          />
                        </View>
                      </View>

                      {renderDemoModeBanner()}

                      <Pressable
                        accessibilityRole="button"
                        disabled={isBusy || (otpSent && resendSeconds > 0)}
                        onPress={handleSendMobileOtp}
                        style={({ pressed }) => [
                          otpSent ? styles.secondaryGreenBtn : styles.primaryButton,
                          (pressed || isBusy || (otpSent && resendSeconds > 0)) && styles.pressed,
                        ]}>
                        {isSendingOtp ? (
                          <ActivityIndicator color={otpSent ? PRIMARY_GREEN : '#FFFFFF'} />
                        ) : (
                          <Text
                            style={
                              otpSent ? styles.secondaryGreenBtnText : styles.primaryButtonText
                            }>
                            {otpSent
                              ? resendSeconds > 0
                                ? `Resend OTP in 00:${String(resendSeconds).padStart(2, '0')}`
                                : 'Resend OTP'
                              : 'Send OTP'}
                          </Text>
                        )}
                      </Pressable>

                      {otpSuccessMsg ? (
                        <View style={styles.successBox}>
                          <Text style={styles.successText}>{otpSuccessMsg}</Text>
                        </View>
                      ) : null}

                      {otpSent ? (
                        <View style={styles.fieldsStack}>
                          <View style={{ gap: 10 }}>
                            <Text style={styles.label}>Enter 6-Digit OTP</Text>
                            <View style={styles.otpBoxesRow}>
                              {otpDigits.map((digit, index) => (
                                <TextInput
                                  key={`otp-box-${index}`}
                                  ref={otpInputRefs[index]}
                                  accessibilityLabel={`OTP digit ${index + 1}`}
                                  value={digit}
                                  onChangeText={(txt) => handleOtpBoxChange(index, txt)}
                                  onKeyPress={({ nativeEvent }) =>
                                    handleOtpBoxKeyPress(index, nativeEvent.key)
                                  }
                                  onFocus={() => setFocusedField(`otp-${index}`)}
                                  onBlur={() => setFocusedField(null)}
                                  keyboardType="number-pad"
                                  maxLength={index === 0 ? 6 : 1}
                                  textAlign="center"
                                  style={[
                                    styles.otpBox,
                                    (focusedField === `otp-${index}` || Boolean(digit)) &&
                                      styles.otpBoxActive,
                                  ]}
                                />
                              ))}
                            </View>
                            {renderDemoAutoFillBox()}
                          </View>

                          <Pressable
                            accessibilityRole="button"
                            disabled={isBusy}
                            onPress={handleVerifyMobileOtpAndContinue}
                            style={({ pressed }) => [
                              styles.primaryButton,
                              (pressed || isBusy) && styles.pressed,
                            ]}>
                            {isVerifyingOtp ? (
                              <ActivityIndicator color="#FFFFFF" />
                            ) : (
                              <Text style={styles.primaryButtonText}>Verify OTP</Text>
                            )}
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  ) : (
                    <View style={styles.fieldsStack}>
                      <View>
                        <Text style={styles.label}>Email Address</Text>
                        <TextInput
                          accessibilityLabel="Email Address"
                          value={emailAddress}
                          onChangeText={(text) => {
                            setErrorMessage(null);
                            setDismissedClerkError(true);
                            setEmailAddress(text);
                          }}
                          onFocus={() => setFocusedField('email')}
                          onBlur={() => setFocusedField(null)}
                          placeholder="Enter your email"
                          placeholderTextColor="#9CA3AF"
                          autoCapitalize="none"
                          autoCorrect={false}
                          keyboardType="email-address"
                          textContentType="emailAddress"
                          style={getInputBoxStyle('email')}
                        />
                      </View>

                      <View>
                        <Text style={styles.label}>Password</Text>
                        <View
                          style={[
                            styles.passwordWrapper,
                            focusedField === 'password' ? styles.inputFocused : null,
                          ]}>
                          <TextInput
                            accessibilityLabel="Password"
                            value={password}
                            onChangeText={(text) => {
                              setErrorMessage(null);
                              setDismissedClerkError(true);
                              setPassword(text);
                            }}
                            onFocus={() => setFocusedField('password')}
                            onBlur={() => setFocusedField(null)}
                            placeholder="Enter password"
                            placeholderTextColor="#9CA3AF"
                            secureTextEntry={!showPassword}
                            textContentType={isExplicitSignUp ? 'newPassword' : 'password'}
                            style={styles.passwordInput}
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                            hitSlop={10}
                            onPress={() => setShowPassword((prev) => !prev)}
                            style={styles.eyeButton}>
                            <PasswordEyeIcon visible={showPassword} />
                          </Pressable>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            setErrorMessage(null);
                            setStatusMessage(null);
                            setStep('forgot-email');
                          }}
                          style={styles.forgotRightWrap}>
                          <Text style={styles.linkText}>Forgot Password?</Text>
                        </Pressable>
                      </View>

                      <Pressable
                        accessibilityRole="button"
                        disabled={isBusy}
                        onPress={handleRiderEmailPasswordSubmit}
                        style={({ pressed }) => [
                          styles.primaryButton,
                          (pressed || isBusy) && styles.pressed,
                        ]}>
                        {isEmailBusy ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <Text style={styles.primaryButtonText}>Continue with Email</Text>
                        )}
                      </Pressable>

                      <View style={styles.dividerRow}>
                        <View style={styles.dividerLine} />
                        <Text style={styles.helperText}>or</Text>
                        <View style={styles.dividerLine} />
                      </View>

                      <Pressable
                        accessibilityRole="button"
                        disabled={isBusy}
                        onPress={handleGoogleSignIn}
                        style={({ pressed }) => [
                          styles.googleButton,
                          (pressed || isBusy) && styles.pressed,
                        ]}>
                        {ssoPending ? (
                          <ActivityIndicator color={TEXT_DARK} />
                        ) : (
                          <Text style={styles.googleButtonText}>Continue with Google</Text>
                        )}
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          setErrorMessage(null);
                          setStatusMessage(null);
                          setDismissedClerkError(true);
                          setIsExplicitSignUp((prev) => !prev);
                        }}
                        style={styles.toggleSignUpWrap}>
                        <Text style={styles.helperText}>
                          {isExplicitSignUp
                            ? 'Already have an account? '
                            : 'New to RideNest? '}
                          <Text style={styles.linkText}>
                            {isExplicitSignUp ? 'Sign in' : 'Create account'}
                          </Text>
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ) : null}

              {step === 'verify-signup' ? (
                <View style={styles.fieldsStack}>
                  <View>
                    <Text style={styles.label}>Verification OTP</Text>
                    <TextInput
                      value={code}
                      onChangeText={setCode}
                      onFocus={() => setFocusedField('verifySignup')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Enter email OTP code"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="number-pad"
                      style={getInputBoxStyle('verifySignup')}
                    />
                  </View>
                  <Pressable
                    disabled={isBusy}
                    onPress={handleVerifySignUpCode}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Confirm & Verify</Text>
                    )}
                  </Pressable>
                  <View style={styles.linksRow}>
                    <Pressable disabled={isBusy} onPress={() => signUp.verifications.sendEmailCode()}>
                      <Text style={styles.linkText}>Resend OTP</Text>
                    </Pressable>
                    <Pressable onPress={handleResetFlow}>
                      <Text style={styles.linkText}>Start over</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {step === 'verify-signin-mfa' ? (
                <View style={styles.fieldsStack}>
                  <View>
                    <Text style={styles.label}>Verification Code</Text>
                    <TextInput
                      value={code}
                      onChangeText={setCode}
                      onFocus={() => setFocusedField('verifyMfa')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Enter verification code"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="number-pad"
                      style={getInputBoxStyle('verifyMfa')}
                    />
                  </View>
                  <Pressable
                    disabled={isBusy}
                    onPress={handleVerifySignInMfa}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Verify Sign-in</Text>
                    )}
                  </Pressable>
                  <View style={styles.linksRow}>
                    <Pressable disabled={isBusy} onPress={() => signIn.mfa.sendEmailCode()}>
                      <Text style={styles.linkText}>Resend code</Text>
                    </Pressable>
                    <Pressable onPress={handleResetFlow}>
                      <Text style={styles.linkText}>Start over</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {step === 'forgot-email' ? (
                <View style={styles.fieldsStack}>
                  <View>
                    <Text style={styles.label}>Email Address</Text>
                    <TextInput
                      value={emailAddress}
                      onChangeText={(text) => {
                        setErrorMessage(null);
                        setDismissedClerkError(true);
                        setEmailAddress(text);
                      }}
                      onFocus={() => setFocusedField('forgotEmail')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Enter your email"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="none"
                      keyboardType="email-address"
                      style={getInputBoxStyle('forgotEmail')}
                    />
                  </View>
                  <Pressable
                    disabled={isBusy}
                    onPress={handleSendResetCode}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Send Reset Code</Text>
                    )}
                  </Pressable>
                  <Pressable onPress={handleResetFlow} style={styles.toggleSignUpWrap}>
                    <Text style={styles.linkText}>Back to Login</Text>
                  </Pressable>
                </View>
              ) : null}

              {step === 'forgot-code' ? (
                <View style={styles.fieldsStack}>
                  <View>
                    <Text style={styles.label}>Reset Code</Text>
                    <TextInput
                      value={code}
                      onChangeText={setCode}
                      onFocus={() => setFocusedField('forgotCode')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Enter reset code"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="number-pad"
                      style={getInputBoxStyle('forgotCode')}
                    />
                  </View>
                  <Pressable
                    disabled={isBusy}
                    onPress={handleVerifyResetCode}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Verify Code</Text>
                    )}
                  </Pressable>
                  <View style={styles.linksRow}>
                    <Pressable
                      disabled={isBusy}
                      onPress={() => signIn.resetPasswordEmailCode.sendCode()}>
                      <Text style={styles.linkText}>Resend code</Text>
                    </Pressable>
                    <Pressable onPress={handleResetFlow}>
                      <Text style={styles.linkText}>Cancel</Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}

              {step === 'forgot-new-password' ? (
                <View style={styles.fieldsStack}>
                  <View>
                    <Text style={styles.label}>New Password</Text>
                    <View
                      style={[
                        styles.passwordWrapper,
                        focusedField === 'newPassword' ? styles.inputFocused : null,
                      ]}>
                      <TextInput
                        value={newPassword}
                        onChangeText={(text) => {
                          setErrorMessage(null);
                          setDismissedClerkError(true);
                          setNewPassword(text);
                        }}
                        onFocus={() => setFocusedField('newPassword')}
                        onBlur={() => setFocusedField(null)}
                        placeholder="Enter new password"
                        placeholderTextColor="#9CA3AF"
                        secureTextEntry={!showNewPassword}
                        textContentType="newPassword"
                        style={styles.passwordInput}
                      />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          showNewPassword ? 'Hide new password' : 'Show new password'
                        }
                        hitSlop={10}
                        onPress={() => setShowNewPassword((prev) => !prev)}
                        style={styles.eyeButton}>
                        <PasswordEyeIcon visible={showNewPassword} />
                      </Pressable>
                    </View>
                  </View>
                  <Pressable
                    disabled={isBusy}
                    onPress={handleSubmitNewPassword}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      (pressed || isBusy) && styles.pressed,
                    ]}>
                    {isBusy ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Update Password</Text>
                    )}
                  </Pressable>
                  <Pressable onPress={handleResetFlow} style={styles.toggleSignUpWrap}>
                    <Text style={styles.linkText}>Cancel</Text>
                  </Pressable>
                </View>
              ) : null}

              <View nativeID="clerk-captcha" />
            </View>

            {/* Legal / Terms Footer */}
            <Text style={styles.footerLegal}>
              {portalRole === 'driver'
                ? 'By continuing, you agree to our Driver Terms & Privacy Policy'
                : 'By continuing, you agree to our Terms & Privacy Policy'}
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Post-OTP First-Time Name Bottom Sheet Popup */}
      <Modal
        visible={showNameSheet}
        transparent
        animationType="slide"
        onRequestClose={() => {
          // Name is required for new riders before entering Home
        }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetBackdrop}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Welcome! What&apos;s your name?</Text>
            <Text style={[styles.helperText, { marginTop: 4, marginBottom: 16 }]}>
              Enter your name so drivers can identify you easily at pickup.
            </Text>

            {nameError ? (
              <View style={[styles.errorBox, { marginBottom: 12 }]}>
                <Text style={styles.errorText}>{nameError}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Full Name</Text>
            <TextInput
              accessibilityLabel="Full Name"
              autoFocus
              value={nameInput}
              onChangeText={(txt) => {
                setNameError(null);
                setNameInput(txt);
              }}
              onFocus={() => setFocusedField('fullNameModal')}
              onBlur={() => setFocusedField(null)}
              placeholder="Enter your full name"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="words"
              style={[
                styles.input,
                focusedField === 'fullNameModal' ? styles.inputFocused : null,
                { marginBottom: 16 },
              ]}
            />

            <Pressable
              accessibilityRole="button"
              disabled={isSavingName}
              onPress={handleSaveNameAndContinue}
              style={({ pressed }) => [
                styles.primaryButton,
                (pressed || isSavingName) && styles.pressed,
              ]}>
              {isSavingName ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>Save &amp; Continue</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Post-OTP Driver Complete Profile Popup Modal (shown only if profile incomplete) */}
      <Modal
        visible={showDriverCompleteSheet}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDriverCompleteSheet(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.sheetBackdrop}>
          <View style={styles.bottomSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Complete Profile</Text>
            <Text style={[styles.helperText, { marginTop: 4, marginBottom: 16 }]}>
              Finish your driver details to open the RideNest Driver Dashboard.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (!pendingSession) return;
                setShowDriverCompleteSheet(false);
                enterDemoSession(
                  {
                    token: pendingSession.token,
                    userId: pendingSession.userId,
                    email: pendingSession.email,
                    fullName: pendingSession.fullName,
                    role: pendingSession.role,
                    mode: pendingSession.mode,
                  },
                  'driver'
                );
              }}
              style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>Continue to Driver Dashboard</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: BG_COLOR,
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
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  header: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logoBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: PRIMARY_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  logoMark: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: TEXT_DARK,
    textAlign: 'center',
  },
  headerSubtitle: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '500',
    color: HELPER_GRAY,
    textAlign: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    gap: 16,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  portalSegmentedTrack: {
    flexDirection: 'row',
    backgroundColor: INACTIVE_TAB_BG,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  portalSegmentBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authSegmentedTrack: {
    flexDirection: 'row',
    backgroundColor: INACTIVE_TAB_BG,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  authSegmentBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: PRIMARY_GREEN,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  segmentTextInactive: {
    color: TEXT_DARK,
  },
  fieldsStack: {
    gap: 16,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: TEXT_DARK,
    marginBottom: 6,
  },
  helperText: {
    fontSize: 12,
    color: HELPER_GRAY,
  },
  input: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: '500',
    color: TEXT_DARK,
  },
  inputFocused: {
    borderColor: PRIMARY_GREEN,
  },
  phoneInputWrap: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  countryPrefix: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_DARK,
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: BORDER_COLOR,
    marginRight: 10,
  },
  phoneInputInner: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 15,
    fontWeight: '500',
    color: TEXT_DARK,
  },
  otpBoxesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    width: '100%',
  },
  otpBox: {
    flex: 1,
    minWidth: 0,
    maxWidth: 56,
    height: 52,
    paddingHorizontal: 0,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    backgroundColor: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    color: TEXT_DARK,
  },
  otpBoxActive: {
    borderColor: PRIMARY_GREEN,
  },
  passwordWrapper: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingLeft: 14,
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    fontSize: 15,
    fontWeight: '500',
    color: TEXT_DARK,
  },
  eyeButton: {
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeWrap: {
    width: 24,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeOutline: {
    width: 20,
    height: 12,
    borderRadius: 10,
    borderWidth: 1.8,
    borderColor: HELPER_GRAY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyePupil: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: HELPER_GRAY,
  },
  eyeSlash: {
    position: 'absolute',
    width: 20,
    height: 1.8,
    backgroundColor: HELPER_GRAY,
    transform: [{ rotate: '-36deg' }],
  },
  forgotRightWrap: {
    alignSelf: 'flex-end',
    marginTop: 8,
  },
  linkText: {
    fontSize: 13,
    fontWeight: '700',
    color: PRIMARY_GREEN,
  },
  primaryButton: {
    width: '100%',
    height: 52,
    borderRadius: 12,
    backgroundColor: PRIMARY_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryGreenBtn: {
    width: '100%',
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: PRIMARY_GREEN,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryGreenBtnText: {
    color: PRIMARY_GREEN,
    fontSize: 15,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: BORDER_COLOR,
  },
  googleButton: {
    width: '100%',
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_DARK,
  },
  toggleSignUpWrap: {
    alignItems: 'center',
  },
  vehicleCardsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  vehicleCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    backgroundColor: '#FFFFFF',
    gap: 6,
  },
  vehicleCardSelected: {
    borderColor: PRIMARY_GREEN,
    borderWidth: 2,
    backgroundColor: '#F0FDF9',
  },
  vehicleCardIcon: {
    fontSize: 22,
  },
  vehicleCardLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_DARK,
  },
  vehicleCardLabelSelected: {
    color: PRIMARY_GREEN,
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  successBox: {
    backgroundColor: 'rgba(14, 122, 90, 0.1)',
    borderRadius: 12,
    padding: 12,
  },
  successText: {
    color: PRIMARY_GREEN,
    fontSize: 13,
    fontWeight: '600',
  },
  demoNoticeBox: {
    backgroundColor: '#FEF9C3',
    borderWidth: 1,
    borderColor: '#FDE047',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  demoNoticeText: {
    color: '#854D0E',
    fontSize: 12,
    fontWeight: '600',
  },
  demoSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  demoSwitchLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_DARK,
  },
  demoOtpAutofillBox: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  demoOtpAutofillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
  },
  errorBox: {
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },
  footerLegal: {
    marginTop: 18,
    fontSize: 12,
    color: HELPER_GRAY,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.48)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: TEXT_DARK,
  },
});
