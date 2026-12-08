import * as React from 'react';
import { useState } from 'react';
import './StartScreen.css';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useTranslation, type Lang } from '../../i18n/TranslationProvider';
import { GoogleLogin } from '@react-oauth/google';

import { API_URL, categoryIcons, VITE_GOOGLE_CLIENT_ID } from '../../constants/constants';
import LoadingSpinner from '../loading_spinner/LoadingSpinner';
import { GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signOut } from 'firebase/auth';
import { auth } from '../../firebaseConfig';

declare global {
  namespace JSX {
    interface IntrinsicElements {
      [elemName: string]: any;
    }
  }
}

const MIN_PLAYERS = 1;
const MAX_PLAYERS = 4;

export type GameMode = 'single' | 'daily' | 'local' | 'online';
export type OnlineSubMode = 'create' | 'join';

export interface StartGameOptions {
  players: number;
  names: string[];
  mode: GameMode;
  onlineSubMode?: OnlineSubMode;
  roomCode?: string;
  category?: 'Random' | 'Food' | 'Travels' | 'Sports' | 'Music' | 'Technology';
  userId?: string;
  timezone?: string;
}

type StartScreenProps = {
  onStart: (options: StartGameOptions) => void;
};

// Decode a Google JWT credential to extract the user's name
function decodeGoogleJwt(credential: string): { name: string; email?: string; picture?: string } | null {
  try {
    const payload = JSON.parse(atob(credential.split('.')[1]));
    return { name: payload.name || payload.email || '', email: payload.email, picture: payload.picture };
  } catch {
    return null;
  }
}

// Steps in order: login → gameMode → playerNames → start
const TOTAL_STEPS = 4;

export default function StartScreen({ onStart }: StartScreenProps): React.ReactElement {
  const { lang, t } = useTranslation();
  const navigate = useNavigate();
  const [isWakingUp, setIsWakingUp] = useState(false);

  const isIt = lang === 'it';
  const loadingPhrases = isIt
    ? [
        'Preparando la ruota...',
        'Caricando i giocatori...',
        'Mescolando le lettere segrete...',
        'Ricaricando i power-up...',
      ]
    : [
        'Preparing the wheel...',
        'Loading players...',
        'Shuffling secret letters...',
        'Recharging power-ups...',
      ];
  const [loadingPhraseIdx, setLoadingPhraseIdx] = useState(0);
  React.useEffect(() => {
    if (!isWakingUp || loadingPhrases.length === 0) return;
    const interval = setInterval(() => {
      setLoadingPhraseIdx((idx) => (idx + 1) % loadingPhrases.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [isWakingUp, loadingPhrases.length]);

  // --- JSON-LD ---
  const schemaData = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: isIt ? 'SpinWords' : 'SpinWords',
    description: isIt
      ? 'Gioco di parole e di enigmistica online gratuito. Gira, usa i powerups e indovina la frase prima degli altri giocatori.'
      : 'Free online word puzzle game. Spin the wheel, use power-ups, and guess the phrase before other players.',
    genre: ['Puzzle', 'Word Game', 'Trivia', 'Enigmistic'],
    url: 'https://spinwords.pages.dev',
    playMode: ['SinglePlayer', 'MultiPlayer'],
    applicationCategory: 'Game',
    gamePlatform: ['Web Browser', 'Desktop', 'Mobile'],
    numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 4 },
    image: 'https://spinwords.pages.dev/og-image-v3.png',
    operatingSystem: 'Any',
    inLanguage: ['it', 'en'],
    author: { '@type': 'Person', name: 'SpinWords Team' },
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR', category: 'free' },
  };

  const metaTitle = isIt
    ? 'SpinWords - Gioco Enigmistico Online Gratis'
    : 'SpinWords -  Online Word Game';
  const metaDescription = isIt
    ? 'Gioca a SpinWords online gratis! Gira, indovina le consonanti e risolvi la frase misteriosa prima dei tuoi amici.'
    : 'Play SpinWords online for free! Spin the wheel, guess consonants, and solve the mystery phrase before your friends.';

  // ---- CAROUSEL STATE ----
  const [currentStep, setCurrentStep] = useState(0); // 0=login, 1=gameMode, 2=playerNames, 3=start

  // ---- LOGIN STATE ----
  const [currentUser, setCurrentUser] = useState<{id: string | null; name: string; isGoogle: boolean } | null>(null);
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [loginError, setLoginError] = useState('');
  const googleClientId = VITE_GOOGLE_CLIENT_ID || '';

  React.useEffect(() => onAuthStateChanged(auth, user => {
    if (!user) {
      setCurrentUser(current => current?.isGoogle ? null : current);
      return;
    }
    const isGoogle = user.providerData.some(provider => provider.providerId === 'google.com');
    if (isGoogle) {
      setCurrentUser({ id: user.uid, name: user.displayName || 'Utente', isGoogle: true });
    }
  }), []);

  // ---- GAME CONFIG STATE ----
  const [gameMode, setGameMode] = useState<GameMode>('single');
  const [onlineSubMode, setOnlineSubMode] = useState<OnlineSubMode>('create');
  const [players, setPlayers] = useState(MIN_PLAYERS);
  const [otherNames, setOtherNames] = useState<string[]>([]); // names of OTHER players (not the current user)
  const [roomCode, setRoomCode] = useState('');
  const [category, setCategory] = useState<'Random' | 'Food' | 'Travels' | 'Sports' | 'Music' | 'Technology'>('Random');
  const [dailyStats, setDailyStats] = useState<{current_streak?: number; best_streak?: number; best_score?: number} | null>(null);
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (!currentUser?.id) { setDailyStats(null); return; }
    let cancelled = false;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    void (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        const response = await fetch(`${API_URL}/daily-stats/${encodeURIComponent(currentUser.id)}?timezone=${encodeURIComponent(timezone)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const stats = response.ok ? await response.json() : null;
        if (!cancelled) setDailyStats(stats);
      } catch {
        if (!cancelled) setDailyStats(null);
      }
    })();
    return () => { cancelled = true; };
  }, [currentUser?.id]);

  // ---- NAVIGATION ----
  function navigateTo(step: number) {
    setCurrentStep(step);
  }

  function goNext() {
    // Validate current step before advancing
    if (currentStep === 0) {
      // Login step: user must have a name
      if (!currentUser) {
        setLoginError(t('error.emptyUsername'));
        return;
      }
      setLoginError('');
      navigateTo(1);
    } else if (currentStep === 1) {
      // Game mode step
      setError('');
      if (gameMode === 'single' || gameMode === 'daily') {
        // Skip player names step for single player
        navigateTo(3);
      } else {
        // Initialize other names based on mode/count
        if (gameMode === 'local') {
          const count = players - 1; // -1 because current user is one player
          setOtherNames(Array(count).fill(''));
        } else if (gameMode === 'online') {
          if (onlineSubMode === 'create') {
            const count = players - 1;
            setOtherNames(Array(count).fill(''));
          } else {
            setOtherNames([]);
          }
        }
        navigateTo(2);
      }
    } else if (currentStep === 2) {
      // Player names step
      if (gameMode === 'local') {
        const empty = otherNames.findIndex((n) => !n.trim());
        if (empty !== -1) {
          setError(t('error.emptyNames'));
          return;
        }
        const allNames = [currentUser?.name || '', ...otherNames];
        const normalized = allNames.map((n) => n.trim().toLowerCase());
        const hasDuplicates = normalized.some((name, idx) => normalized.indexOf(name) !== idx);
        if (hasDuplicates) {
          setError(t('error.duplicateNames'));
          return;
        }
      }
      setError('');
      navigateTo(3);
    }
  }

  function goBack() {
    if (currentStep === 1) {
      navigateTo(0);
    } else if (currentStep === 2) {
      navigateTo(1);
    } else if (currentStep === 3) {
      if (gameMode === 'single' || gameMode === 'daily') {
        navigateTo(1);
      } else {
        navigateTo(2);
      }
    }
  }

  // ---- GAME MODE HANDLER ----
  const handleModeChange = (mode: GameMode) => {
    setGameMode(mode);
    setError('');
    if (mode === 'single' || mode === 'daily') {
      setPlayers(1);
      setOtherNames([]);
    } else if (mode === 'local') {
      setPlayers(2);
      setOtherNames(['']);
    } else if (mode === 'online') {
      setOnlineSubMode('create');
      setPlayers(2);
      setOtherNames(['']);
    }
  };

  const handleOnlineSubModeChange = (subMode: OnlineSubMode) => {
    setGameMode('online');
    setOnlineSubMode(subMode);
    setError('');
    if (subMode === 'create') {
      setPlayers(2);
      setOtherNames(['']);
    } else {
      setPlayers(1);
      setOtherNames([]);
    }
  };

  const handlePlayersCountChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const n = Number(e.target.value);
    setPlayers(n);
    setError('');
    if (gameMode === 'local') {
      const otherCount = n - 1;
      setOtherNames(Array(otherCount).fill(''));
    } else if (gameMode === 'online' && onlineSubMode === 'create') {
      const otherCount = n - 1;
      setOtherNames(Array(otherCount).fill(''));
    }
  };

  const handleOtherNameChange = (idx: number, value: string) => {
    setOtherNames((prev) => {
      const arr = [...prev];
      arr[idx] = value;
      return arr;
    });
    setError('');
  };

  // ---- START GAME ----
  const handleStart = async () => {
    const myName = currentUser?.name || t('players.defaultName');

    let finalPlayers = players;
    let finalNames: string[] = [];
    let finalRoomCode: string | undefined;
    let finalOnlineSubMode: OnlineSubMode | undefined;

    if (gameMode === 'single' || gameMode === 'daily') {
      finalPlayers = 1;
      finalNames = [myName];
    } else if (gameMode === 'local') {
      finalNames = [myName, ...otherNames];
      finalPlayers = finalNames.length;
    } else if (gameMode === 'online') {
      finalOnlineSubMode = onlineSubMode;
      if (onlineSubMode === 'join') {
        if (!roomCode.trim()) {
          setError(t('error.emptyRoomCode') || 'Enter a room code');
          return;
        }
        finalRoomCode = roomCode;
        finalNames = [myName];
        finalPlayers = 1;
      } else {
        finalNames = [myName];
        finalPlayers = players;
      }
    }
    await onStart({
      players: finalPlayers,
      names: finalNames,
      mode: gameMode,
      onlineSubMode: finalOnlineSubMode,
      roomCode: finalRoomCode,
      category,
      userId: currentUser?.id,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    });
  };

  const isJoin = gameMode === 'online' && onlineSubMode === 'join';

  const rulesLabel = t('start.rules');

  // Step labels for progress indicator
  const stepLabels = [
    t('start.step.login'),
    t('start.step.mode'),
    t('start.step.players'),
    t('start.step.start'),
  ];

  // ---- RENDER ----
  return (
    <div className="start-screen pretty-bg">
      {isWakingUp && (
        <div className="loading-overlay">
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ marginBottom: '24px' }}>
              <LoadingSpinner />
            </div>
            {loadingPhrases.length > 0 && (
              <div className="loading-text">{loadingPhrases[loadingPhraseIdx]}</div>
            )}
          </div>
        </div>
      )}

      <Helmet>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        <script type="application/ld+json">{`\n            ${JSON.stringify(schemaData)}\n          `}</script>
      </Helmet>

      {/* Decorative SVGs */}
      <svg className="bg-decor bg-star star1" viewBox="0 0 38 38"><polygon points="19,2 23,14 36,14 25,22 29,35 19,27 9,35 13,22 2,14 15,14" fill="#ffd700"/></svg>
      <svg className="bg-decor bg-star star2" viewBox="0 0 38 38"><polygon points="19,2 23,14 36,14 25,22 29,35 19,27 9,35 13,22 2,14 15,14" fill="#ffd700"/></svg>
      <div className="bg-decor bg-circle c1"></div>
      <div className="bg-decor bg-circle c2"></div>
      <div className="bg-decor bg-circle c3"></div>
      <div className="bg-decor bg-circle c4"></div>
      <div className="bg-decor bg-circle c5"></div>

      <div className="start-card start-card-relative">
        {/* Rules button */}
        <div className="rules-btn-container">
          <Link
            to="rules"
            className="rules-btn pretty-btn cute-rules-btn"
            aria-label={rulesLabel}
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
          >
            <span className="rules-btn-icon" role="img" aria-label="rules">📜</span>
          </Link>
        </div>
        {currentUser?.isGoogle && auth.currentUser?.email?.toLowerCase() === 'alessandromasci20@gmail.com' && (
          <div className="admin-btn-container">
            <Link to="admin" className="rules-btn pretty-btn cute-rules-btn" aria-label={isIt ? 'Dashboard gestionale' : 'Admin dashboard'} title={isIt ? 'Dashboard gestionale' : 'Admin dashboard'}>
              <span role="img" aria-hidden="true">📊</span>
            </Link>
          </div>
        )}

        <h1 className="title fancy-title holiday-logo">
          <img className="holiday-logo-icon holiday-logo-snowman" src="/snowman-winter.png" alt="" aria-hidden="true" />
          <span>SpinWords</span>
        </h1>

        {/* Step progress indicator */}
        <div className="carousel-steps">
          {stepLabels.map((label, idx) => {
            // For single player mode, step 2 (playerNames) is skipped visually
            const isSkipped = false;
            const isActive = currentStep === idx;
            const isCompleted = currentStep > idx;
            return (
              <div
                key={idx}
                className={`carousel-step-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''} ${isSkipped ? 'skipped' : ''}`}
              >
                <div className="carousel-step-dot">
                  {isCompleted ? '✓' : idx + 1}
                </div>
                <span className="carousel-step-label">{label}</span>
              </div>
            );
          })}
        </div>

        {/* Carousel slides */}
        <div className="carousel-viewport">
          <div
            className="carousel-inner"
            style={{ transform: `translateX(-${currentStep * 100}%)`, transition: 'transform 0.35s cubic-bezier(0.4, 0, 0.2, 1)' }}
          >
            {/* ===== SLIDE 0: LOGIN ===== */}
            <div className="carousel-slide">
              <div className="slide-content login-slide">

                {currentUser ? (
                  // Already logged in - show who they are
                  <div className="logged-in-state">
                    <p className="logged-in-label">{t('login.loggedInAs')}</p>
                    <p className="logged-in-name">{currentUser.name}</p>
                    <button
                      className="change-user-btn"
                      onClick={async () => {
                        try {
                          if (currentUser.isGoogle) await signOut(auth);
                        } finally {
                          setCurrentUser(null);
                          setShowGuestForm(false);
                          setGuestName('');
                          setLoginError('');
                        }
                      }}
                    >
                      ✏️ {isIt ? 'Cambia' : 'Change'}
                    </button>
                  </div>
                ) : showGuestForm ? (
                  // Guest username form
                  <div className="guest-form">
                    <p className="guest-form-title">{t('login.guestTitle')}</p>
                    <input
                      type="text"
                      className="player-name-input pretty-input guest-name-input"
                      placeholder={t('login.guestPlaceholder')}
                      value={guestName}
                      onChange={(e) => {
                        setGuestName(e.target.value);
                        setLoginError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && guestName.trim()) {
                          setCurrentUser({ id: null, name: guestName.trim(), isGoogle: false });
                          setLoginError('');
                        }
                      }}
                      autoFocus
                      autoComplete="off"
                      maxLength={30}
                    />
                    {loginError && <div className="error-message">{loginError}</div>}
                    <div className="guest-form-actions">
                      <button
                        className="pretty-btn guest-back-btn"
                        onClick={() => {
                          setShowGuestForm(false);
                          setLoginError('');
                        }}
                      >
                        ← {t('login.guestBack')}
                      </button>
                      <button
                        className="pretty-btn guest-confirm-btn"
                        onClick={() => {
                          if (!guestName.trim()) {
                            setLoginError(t('error.emptyUsername'));
                            return;
                          }
                          setCurrentUser({ id: null, name: guestName.trim(), isGoogle: false });
                          setLoginError('');
                        }}
                      >
                        {t('login.guestConfirm')} →
                      </button>
                    </div>
                  </div>
                ) : (
                  // Login options
                  <div className="login-options">
                    {loginError && <div className="error-message">{loginError}</div>}
                    {/* Google Login Button */}
                    {googleClientId ? (
                      <div className="google-login-wrapper">
                        <GoogleLogin
                          onSuccess={async (credentialResponse) => {
                            try {
                              // 1. Crea la credenziale Firebase usando il token ricevuto da Google
                              const credential = GoogleAuthProvider.credential(credentialResponse.credential);
                              
                              // 2. "Accedi" su Firebase con questa credenziale
                              // Questo passaggio è quello che crea l'utente nella console di Google Cloud!
                              const result = await signInWithCredential(auth, credential);
                        
                              // 3. Ora puoi impostare lo stato dell'app con i dati certi di Firebase
                              setCurrentUser({ 
                                id: result.user.uid,
                                name: result.user.displayName || "Utente", 
                                isGoogle: true 
                              });
                              setLoginError('');
                            } catch (error) {
                              console.error("Errore durante il collegamento a Firebase:", error);
                              setLoginError(t('login.googleError'));
                            }
                          }}
                          onError={() => {
                            setLoginError(t('login.googleError'));
                          }}
                          text="signin_with"
                          locale={lang}
                          shape="rectangular"
                          size="large"
                          logo_alignment="left"
                          width="280"
                        />
                      </div>
                    ) : (
                      <button
                        className="pretty-btn google-btn-placeholder"
                        disabled
                        title={t('login.googleNotConfigured')}
                      >
                        <span className="google-icon">G</span>
                        {t('login.googleBtn')}
                      </button>
                    )}

                    <div className="login-divider">
                      <span>{isIt ? 'oppure' : 'or'}</span>
                    </div>

                    {/* Guest button */}
                    <button
                      className="pretty-btn guest-btn"
                      onClick={() => {
                        setShowGuestForm(true);
                        setLoginError('');
                      }}
                    >
                      👤 {t('login.guestBtn')}
                    </button>
                  </div>
                )}
              </div>

              {/* Language toggle on first slide */}
              <div className="lang-toggle login-lang-toggle" role="group" aria-label={t('start.langSelectionAria')}>
                <Link
                  to="/it"
                  className={`lang-btn ${lang === 'it' ? 'active' : ''}`}
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  {t('lang.it')}
                </Link>
                <Link
                  to="/en"
                  className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  {t('lang.en')}
                </Link>
              </div>
              <p className="login-privacy-link">
                <Link to={`/${lang}/privacy`}>{isIt ? 'Informativa privacy' : 'Privacy notice'}</Link>
              </p>
            </div>

            {/* ===== SLIDE 1: GAME MODE ===== */}
            <div className="carousel-slide">
              <div className="slide-content game-mode-slide-content">
                <div className="daily-mode-row">
                  <button
                    className={`daily-mode-chip ${gameMode === 'daily' ? 'active' : ''}`}
                    onClick={() => handleModeChange('daily')}
                  >
                    <span aria-hidden="true">🎡</span>
                    {isIt ? 'La frase del giorno' : 'Daily Sentence'}
                  </button>
                </div>
                <div className="game-mode-toggles">
                  <button
                    className={`mode-btn ${gameMode === 'single' ? 'active' : ''}`}
                    onClick={() => handleModeChange('single')}
                  >
                    {t('start.mode.single')}
                  </button>
                  <button
                    className={`mode-btn ${gameMode === 'local' ? 'active' : ''}`}
                    onClick={() => handleModeChange('local')}
                  >
                    {t('start.mode.local')}
                  </button>
                  <button
                    className={`mode-btn ${gameMode === 'online' && onlineSubMode === 'create' ? 'active' : ''}`}
                    onClick={() => handleOnlineSubModeChange('create')}
                  >
                    {t('start.submode.create')}
                  </button>
                  <button
                    className={`mode-btn ${gameMode === 'online' && onlineSubMode === 'join' ? 'active' : ''}`}
                    onClick={() => handleOnlineSubModeChange('join')}
                  >
                    {t('start.submode.join')}
                  </button>
                </div>
              </div>
            </div>

            {/* ===== SLIDE 2: PLAYER NAMES (others only) ===== */}
            <div className="carousel-slide">
              <div className="slide-content">
                {gameMode === 'local' && (
                  <>
                    <div className="players-select pretty-select">
                      <div className="players-select-label-group">
                        <label htmlFor="players" className="players-label">
                          {t('players.label')}
                        </label>
                        <div className="custom-dropdown-wrapper">
                          <select
                            id="players"
                            value={players}
                            onChange={handlePlayersCountChange}
                            className="select-dropdown custom-dropdown"
                          >
                            {Array.from({ length: 3 }, (_, i) => (
                              <option key={i + 2} value={i + 2}>
                                {i + 2}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                    <div className="players-names players-names-grid">
                      {otherNames.map((name, i) => (
                        <input
                          key={i}
                          type="text"
                          className="player-name-input pretty-input"
                          placeholder={`${t('player.placeholder')} ${i + 2}`}
                          value={name}
                          onChange={(e) => handleOtherNameChange(i, e.target.value)}
                          autoComplete="off"
                        />
                      ))}
                    </div>
                  </>
                )}

                {gameMode === 'online' && onlineSubMode === 'create' && (
                  <div className="players-select pretty-select">
                    <div className="players-select-label-group">
                      <label htmlFor="players" className="players-label">
                        {t('players.label')}
                      </label>
                      <div className="custom-dropdown-wrapper">
                        <select
                          id="players"
                          value={players}
                          onChange={handlePlayersCountChange}
                          className="select-dropdown custom-dropdown"
                        >
                          {Array.from({ length: 3 }, (_, i) => (
                            <option key={i + 2} value={i + 2}>
                              {i + 2}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {gameMode === 'online' && onlineSubMode === 'join' && (
                  <div className="players-names">
                    <p className="guest-form-title">{t('start.roomCode.joinLabel')}</p>
                    <input
                      type="text"
                      className="player-name-input pretty-input"
                      placeholder={t('start.roomCode.placeholder')}
                      value={roomCode}
                      onChange={(e) => { setRoomCode(e.target.value); setError(''); }}
                      autoComplete="off"
                    />
                  </div>
                )}
              </div>
              {error && <div className="error-message">{error}</div>}
            </div>

            {/* ===== SLIDE 3: CATEGORY / START ===== */}
            <div className="carousel-slide">
              <div className="slide-content start-slide">
                <div className="start-summary">
                  {(gameMode === 'single' || gameMode === 'daily') && (
                    <p className="summary-text">
                      {gameMode === 'daily' ? (isIt ? 'Ogni giorno una nuova frase da indovinare nel minor tempo possibile! Sfida i tuoi amici!' : 'Everyday a new sentence to guess as fast as you can! Challenge your friends!') : t("start.category.selection")}
                    </p>
                  )}
                  {gameMode === 'daily' && currentUser?.isGoogle && dailyStats && (
                    <div className="daily-stats-cards">
                      <div><strong>🔥 {dailyStats.current_streak || 0}</strong><span>{isIt ? 'Streak' : 'Current streak'}</span></div>
                      <div><strong>🏆 {dailyStats.best_streak || 0}</strong><span>{isIt ? 'Record streak' : 'Best streak'}</span></div>
                      <div><strong>🪙 {dailyStats.best_score || 0}</strong><span>{isIt ? 'Miglior punteggio' : 'Best score'}</span></div>
                    </div>
                  )}
                  {gameMode === 'local' && (
                    <>
                      <p className="summary-text">{t('start.category.selection')}</p>              
                    </>
                  )}
                  {gameMode === 'online' && onlineSubMode === 'create' && (
                    <p className="summary-text">{t('start.confirm.online.create')}</p>
                  )}
                  {gameMode === 'online' && onlineSubMode === 'join' && (
                    <p className="summary-text">{t('start.confirm.online.join')}</p>
                  )}
                </div>

                {/* Category selection for single / local modes */}
                {(gameMode === 'single' || gameMode === 'local' || (gameMode === 'online' && onlineSubMode === 'create')) && (
                <div className="category-selection">
                  <div className="category-buttons">
                    {(['Random', 'Food', 'Travels', 'Sports', 'Music', 'Technology'] as const).map((cat) => (
                      <button
                        key={cat}
                        className={`mode-btn category-btn ${category === cat ? 'active' : ''}`}
                        onClick={() => setCategory(cat)}
                      >
                        <span className="category-emoji">{categoryIcons[cat]}</span>
                        {t(`category.${cat}`)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

                {error && <div className="error-message">{error}</div>}

                <button className="start-btn pretty-btn" onClick={handleStart}>
                  {gameMode === 'online'
                    ? onlineSubMode === 'create'
                      ? t('start.button.create')
                      : t('start.button.join')
                    : t('start.button')}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation buttons */}
        <div className="carousel-nav">
          {currentStep > 0 && (
            <button className="nav-btn back-btn pretty-btn" onClick={goBack}>
              ← {t('start.back')}
            </button>
          )}
          {currentStep < TOTAL_STEPS - 1 && (
            <button
              className={`nav-btn next-btn pretty-btn ${currentStep === 0 && !currentUser ? 'disabled-look' : ''}`}
              onClick={goNext}
            >
              {t('start.next')} →
            </button>
          )}
        </div>
      </div>
      {/* --- NUOVO CONTENUTO SEO (Aggiungi questo blocco sotto la start-card) --- */}
      <article className="seo-content-container">
        {isIt ? (
          <>
            <h1 style={{ marginTop: 0 }}>Gioca gratis a SpinWords, il gioco di parole online</h1>
            <p>
              SpinWords è un <strong>gioco enigmistico gratuito</strong> perfetto per gli appassionati dei giochi di parole.
              Gira, chiama le consonanti, compra le vocali e risolvi la frase misteriosa prima dei tuoi avversari!
            </p>
            <h4 style={{ marginTop: 0 }}>Caratteristiche del gioco:</h4>
            <ul style={{ paddingLeft: '20px' }}>
              <li>🕹️ <strong>Modalità Single Player:</strong> Allenati a risolvere le frasi e migliora le tue abilità nei <strong>giochi enigmistici</strong>.</li>
              <li>👥 <strong>Multiplayer Locale:</strong> Sfida amici e parenti sullo stesso dispositivo.</li>
              <li>🌍 <strong>Multiplayer Online:</strong> Crea stanze private e gioca a distanza con chiunque.</li>
              <li>🎡 <strong>Ruota:</strong> guadagna punti ma fai attenzione alle insidie nascoste, potresti perdere tutto!</li>
              <li>⚡ <strong>Potenziamenti:</strong> Sblocca potenziamenti strategici per avere un vantaggio sui tuoi avversari!</li>
              <li>🔄 <strong>Sorpresa di Metà Partita:</strong> A metà gioco, un rullo verticale sconvolge completamente le sorti della partita: moltiplicatori, azzeramento punti o cambio della frase misteriosa. Tutto può cambiare!</li>
            </ul>
            <p>
              Perfetto per gli amanti dei cruciverba, dei puzzle e dei giochi di società. Non serve scaricare nulla: gioca direttamente dal browser su PC, tablet o smartphone e <strong>indovina la frase!</strong> Ogni partita mette alla prova intuito, memoria e strategia: osserva le lettere già scoperte, scegli quando rischiare e usa i punti conquistati per avvicinarti alla soluzione. Attenzione agli spicchi speciali della ruota: possono cambiare il risultato di un turno. <a href="/it/rules">Leggi tutte le regole di SpinWords</a>.
            </p>
            <p>SpinWords è un gioco indipendente, non affiliato a programmi TV o a terzi.</p>
          </>
        ) : (
          <>
            <h1 style={{ marginTop: 0 }}>Play SpinWords, the Free Online Phrase Guessing Game</h1>
            <p>
              SpinWords is a <strong>free online phrase guessing game</strong>. Spin the wheel, choose consonants, buy vowels, and guess the hidden phrase before your opponents.
              Spin the wheel, guess the consonants, buy vowels, and solve the hidden phrase before your opponents!
            </p>
            <h2>Game Features:</h2>
            <ul style={{ paddingLeft: '20px' }}>
              <li>🕹️ <strong>Single Player Mode:</strong> Train your brain and improve your word game skills.</li>
              <li>👥 <strong>Local Multiplayer:</strong> Challenge friends and family on the same device.</li>
              <li>🌍 <strong>Online Multiplayer:</strong> Create private rooms and play remotely with anyone.</li>
              <li>🎡 <strong>Wheel:</strong> Earn points but beware of hidden traps that could make you lose everything!</li>
              <li>⚡ <strong>Power-ups:</strong> Unlock strategic power-ups to gain an edge over your opponents!</li>
              <li>🔄 <strong>Mid-Game Surprise:</strong> At mid-game, a vertical reel shakes up the game with multipliers, point resets, or phrase changes. Anything can happen!</li>
            </ul>
            <p>
              Perfect for crossword lovers, puzzle enthusiasts, and party game fans. No download required: play directly in your browser on PC, tablet or smartphone. Every round puts your vocabulary, memory, and strategy to the test. Use the revealed letters to work out the phrase, decide when to take a risk, and make the most of the points you earn. Watch out for special wheel spaces that can change the outcome of a turn. <a href="/en/rules">Read all SpinWords game rules</a>.
            </p>
            <p>SpinWords is an independent game, unaffiliated with any TV shows or third parties.</p>
          </>
        )}
      </article>
    </div>
  );
}
