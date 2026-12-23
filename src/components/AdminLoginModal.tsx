import React, { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import {
  X,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Mail,
  ArrowRight,
  UserPlus,
  RefreshCw,
  LogOut,
  KeyRound,
} from 'lucide-react';
import { ClubConfig } from '../types';
import {
  signInWithGoogle,
  signInWithEmail,
  registerWithEmail,
  resendVerificationEmail,
  sendAdminPasswordReset,
} from '../lib/firebase';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  clubConfig: ClubConfig;
  user: User | null;
  authLoading: boolean;
  isAdmin: boolean;
  needsEmailVerification: boolean;
  notInvited: boolean;
  sessionExpired?: boolean;
  onClearSessionExpired?: () => void;
  onRefreshVerification: () => Promise<boolean>;
  onLogout: () => Promise<void>;
}

type ModalMode = 'login' | 'activate' | 'forgot';

function mapFirebaseAuthError(err: any): string {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Feil e-postadresse eller passord. Sjekk opplysningene og prøv igjen.';
    case 'auth/email-already-in-use':
      return 'Det finnes allerede en konto med denne e-postadressen. Bruk «Logg inn» eller «Glemt passord».';
    case 'auth/weak-password':
      return 'Passordet er for svakt. Velg et passord på minst 6 tegn.';
    case 'auth/invalid-email':
      return 'Ugyldig format på e-postadressen.';
    case 'auth/popup-closed-by-user':
      return 'Innloggingsvinduet for Google ble lukket eller blokkert av nettleseren. Prøv å åpne siden i en egen nettleserfane (ikke innebygd forhåndsvisning), tillat popup-vinduer, eller logg inn med e-post og passord i stedet.';
    case 'auth/cancelled-popup-request':
      return 'Google-innloggingen ble avbrutt fordi et annet innloggingsvindu allerede var åpent. Prøv igjen.';
    case 'auth/popup-blocked':
      return 'Nettleseren blokkerte innloggingsvinduet. Tillat popup-vinduer for denne siden og prøv igjen.';
    case 'auth/too-many-requests':
      return 'For mange forsøk på kort tid. Vent et par minutter før du prøver på nytt.';
    case 'auth/operation-not-allowed':
      return 'E-post og passord-innlogging er ikke aktivert i Firebase-konsollen ennå. En hovedadministrator må slå på «Email/Password» under Authentication → Sign-in method i Firebase Console (Google-innlogging fungerer allerede).';
    default:
      return err?.message || 'Kunne ikke logge inn. Prøv igjen.';
  }
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  clubConfig,
  user,
  authLoading,
  isAdmin,
  needsEmailVerification,
  notInvited,
  sessionExpired = false,
  onClearSessionExpired,
  onRefreshVerification,
  onLogout,
}) => {
  const [mode, setMode] = useState<ModalMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  // Auto-open Admin panel once authenticated as admin while modal is open
  useEffect(() => {
    if (isOpen && isAdmin && !authLoading) {
      setErrorMsg('');
      setInfoMsg('');
      onSuccess();
      onClose();
    }
  }, [isOpen, isAdmin, authLoading, onSuccess, onClose]);

  // Keyboard shortcut (Escape) & body scroll lock
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const origOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = origOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    setErrorMsg('');
    setInfoMsg('');
    setPassword('');
    setConfirmPassword('');
    if (onClearSessionExpired) onClearSessionExpired();
    onClose();
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setIsSubmitting(true);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setIsSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActivateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!name.trim()) {
      setErrorMsg('Vennligst oppgi fullt navn.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Passordet må være minst 6 tegn langt.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passordene er ikke like.');
      return;
    }

    setIsSubmitting(true);
    try {
      await registerWithEmail(name, email, password);
      setInfoMsg('Konto opprettet! Vi har sendt en bekreftelseslenke til din e-postadresse.');
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Skriv inn e-postadressen din først.');
      return;
    }
    setIsSubmitting(true);
    try {
      await sendAdminPasswordReset(email);
      setInfoMsg(
        `Hvis det finnes en konto registrert på ${email.trim().toLowerCase()}, er en e-post for å sette nytt passord nå sendt.`
      );
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setIsSubmitting(true);
    try {
      const ok = await onRefreshVerification();
      if (!ok) {
        setErrorMsg(
          'E-posten er ikke bekreftet ennå. Åpne e-posten fra Firebase, klikk på bekreftelseslenken, og trykk deretter her igjen.'
        );
      }
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    setErrorMsg('');
    setInfoMsg('');
    setIsSubmitting(true);
    try {
      await resendVerificationEmail(user);
      setInfoMsg(`Ny bekreftelses-e-post er sendt til ${user.email}. Sjekk også søppelpost/spam.`);
    } catch (err) {
      setErrorMsg(mapFirebaseAuthError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setIsSubmitting(true);
    try {
      await onLogout();
      setMode('login');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-950/80 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-auth-title"
    >
      <div
        className="bg-white rounded-3xl max-w-md w-full border border-stone-200 shadow-2xl overflow-hidden relative my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-stone-900 text-white px-5 py-4 flex items-center justify-between border-b border-stone-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500 text-stone-950 flex items-center justify-center font-bold text-sm">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 id="admin-auth-title" className="font-heading font-bold text-sm text-white">
                Klubbadministrasjon – Innlogging
              </h3>
              <p className="text-[11px] text-stone-400">{clubConfig.clubName}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 hover:text-white transition-all border border-stone-700 text-xs font-semibold cursor-pointer shadow-sm active:scale-95"
            aria-label="Lukk"
          >
            <span>Lukk</span>
            <X className="w-4 h-4 text-stone-300" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
          )}

          {sessionExpired && !user && !errorMsg && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <span className="leading-relaxed">
                Forrige admin-innlogging utløp fordi det er en ny dag. Logg inn på nytt for dagens økt.
              </span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <span className="leading-relaxed">{infoMsg}</span>
            </div>
          )}

          {/* STATE A: SIGNED IN BUT EMAIL NOT VERIFIED */}
          {user && needsEmailVerification && (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
                <Mail className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="font-heading font-bold text-lg text-stone-900">
                  Bekreft e-postadressen din
                </h4>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Vi har sendt en bekreftelseslenke til{' '}
                  <strong className="text-stone-900">{user.email}</strong>.
                  <br />
                  Klikk på lenken i e-posten for å aktivere administratortilgangen din.
                </p>
              </div>

              <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-[11px] text-stone-600 text-left space-y-1">
                <p className="font-bold text-stone-800">Finner du ikke e-posten?</p>
                <p>• Sjekk søppelpost / spam-mappen.</p>
                <p>• Avsender er «noreply@gen-lang-client-0876813662.firebaseapp.com».</p>
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleCheckVerification}
                  className="w-full py-3 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 text-amber-400 ${isSubmitting ? 'animate-spin' : ''}`} />
                  <span>Jeg har bekreftet e-posten – fortsett</span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleResendVerification}
                  className="w-full py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs rounded-xl border border-stone-200 transition-colors cursor-pointer"
                >
                  Send bekreftelseslenke på nytt
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSwitchAccount}
                  className="w-full py-2 text-xs text-stone-500 hover:text-stone-900 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logg ut / bruk en annen konto</span>
                </button>
              </div>
            </div>
          )}

          {/* STATE B: SIGNED IN & VERIFIED, BUT NOT INVITED */}
          {user && !needsEmailVerification && notInvited && (
            <div className="space-y-4 text-center">
              <div className="w-12 h-12 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto border border-red-200">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-heading font-bold text-lg text-stone-900">
                  Mangler administratortilgang
                </h4>
                <p className="text-xs text-stone-600 leading-relaxed">
                  Du er logget inn som <strong className="text-stone-900">{user.email}</strong>, men denne e-postadressen har ikke en aktiv invitasjon som administrator for {clubConfig.clubName}.
                </p>
              </div>

              <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl text-[11px] text-stone-600 text-left space-y-1">
                <p className="font-bold text-stone-800">Slik får du tilgang:</p>
                <p>
                  Be hovedadministrator om å åpne <strong>Admin → Admin-brukere & Tilgang</strong> og legge inn{' '}
                  <span className="font-mono font-semibold text-stone-900">{user.email}</span> i invitasjonslisten.
                </p>
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSwitchAccount}
                className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-amber-400" />
                <span>Logg ut og prøv en annen konto</span>
              </button>
            </div>
          )}

          {/* STATE C: NOT SIGNED IN (LOGIN / ACTIVATE INVITE / FORGOT PASSWORD) */}
          {!user && (
            <>
              {/* Mode Switcher Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-100 rounded-xl border border-stone-200">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    mode === 'login' || mode === 'forgot'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Logg inn
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('activate');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    mode === 'activate'
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 text-amber-600" />
                  <span>Aktiver / Opprett</span>
                </button>
              </div>

              {/* LOGIN MODE */}
              {mode === 'login' && (
                <div className="space-y-4">
                  <form onSubmit={handleEmailLogin} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">
                        E-postadresse
                      </label>
                      <input
                        type="email"
                        required
                        autoFocus
                        autoComplete="email"
                        placeholder="navn@eksempel.no"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 text-sm focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-stone-700">
                          Personlig passord
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setMode('forgot');
                            setErrorMsg('');
                            setInfoMsg('');
                          }}
                          className="text-[11px] font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
                        >
                          Glemt passord?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          placeholder="Ditt passord..."
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-stone-300 text-stone-900 text-sm focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                          aria-label={showPassword ? 'Skjul passord' : 'Vis passord'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isSubmitting || authLoading}
                      className="w-full py-3 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>{isSubmitting ? 'Logger inn...' : 'Logg inn med e-post'}</span>
                      <ArrowRight className="w-4 h-4 text-amber-400" />
                    </button>
                  </form>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-stone-200"></div>
                    <span className="shrink mx-3 text-[11px] font-semibold text-stone-400 uppercase">
                      eller
                    </span>
                    <div className="flex-grow border-t border-stone-200"></div>
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting || authLoading}
                    onClick={handleGoogleLogin}
                    className="w-full py-2.5 px-4 bg-white hover:bg-stone-50 disabled:opacity-50 text-stone-800 font-bold text-xs rounded-xl border border-stone-300 shadow-xs transition-all flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                    <span>Logg inn med Google-konto</span>
                  </button>

                  {isInIframe && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 flex items-center justify-between gap-2">
                      <span>
                        Google-popup kan bli blokkert inne i forhåndsvisningsrammen.
                      </span>
                      <a
                        href={typeof window !== 'undefined' ? window.location.href : '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg shrink-0 whitespace-nowrap"
                      >
                        Åpne i ny fane
                      </a>
                    </div>
                  )}

                  <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-[11px] text-stone-500 flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Admin-innloggingen gjelder ut inneværende dag (neste dag må du logge inn på nytt). Ny administrator? Velg{' '}
                      <strong className="text-stone-700">«Aktiver / Opprett»</strong> øverst.
                    </span>
                  </div>
                </div>
              )}

              {/* ACTIVATE INVITE MODE */}
              {mode === 'activate' && (
                <form onSubmit={handleActivateInvite} className="space-y-3.5">
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed">
                    <strong>For inviterte administratorer & hovedadmin:</strong> Skriv inn e-postadressen din (uansett leverandør, f.eks. online.no, outlook.com eller gmail.com) og velg et personlig passord.
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Ditt fulle navn
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="f.eks. Kittel Gjernes"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-stone-900 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Invitert e-postadresse
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="din-epost@online.no"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-stone-900 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Velg ditt passord (minst 6 tegn)
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Minst 6 tegn..."
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-stone-900 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Gjenta passord
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Gjenta passord..."
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-stone-900 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-amber-400" />
                    <span>{isSubmitting ? 'Oppretter konto...' : 'Opprett konto & send bekreftelse'}</span>
                  </button>
                </form>
              )}

              {/* FORGOT PASSWORD MODE */}
              {mode === 'forgot' && (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="text-center space-y-1">
                    <div className="w-11 h-11 bg-stone-100 text-stone-700 rounded-2xl flex items-center justify-center mx-auto border border-stone-200">
                      <KeyRound className="w-5 h-5" />
                    </div>
                    <h4 className="font-heading font-bold text-base text-stone-900">
                      Tilbakestill passord
                    </h4>
                    <p className="text-xs text-stone-500">
                      Skriv inn e-postadressen din, så sender vi en lenke for å lage et nytt passord.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      E-postadresse
                    </label>
                    <input
                      type="email"
                      required
                      autoFocus
                      placeholder="navn@eksempel.no"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-stone-900 text-sm focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow cursor-pointer"
                    >
                      {isSubmitting ? 'Sender...' : 'Send lenke til e-post'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="w-full py-2 text-xs text-stone-600 hover:text-stone-900 font-medium cursor-pointer"
                    >
                      Tilbake til innlogging
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
