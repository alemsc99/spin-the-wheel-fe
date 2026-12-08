import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { setFirebaseAnalyticsConsent } from '../firebaseConfig';
import './PrivacyConsent.css';

const STORAGE_KEY = 'spinwords.privacy-choice.v1';
type AgeGroup = 'under14' | '14plus' | 'unknown';
type ConsentChoice = { version: 1; ageGroup: AgeGroup; analytics: boolean; savedAt: string };
type PrivacyConsentContextValue = {
  choice: ConsentChoice | null;
  openPreferences: () => void;
};

const PrivacyConsentContext = createContext<PrivacyConsentContextValue | null>(null);

function readChoice(): ConsentChoice | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ConsentChoice>;
    if (parsed.version !== 1 || !['under14', '14plus', 'unknown'].includes(String(parsed.ageGroup))) return null;
    if (typeof parsed.analytics !== 'boolean' || typeof parsed.savedAt !== 'string') return null;
    if (parsed.ageGroup !== '14plus' && parsed.analytics) return null;
    return parsed as ConsentChoice;
  } catch {
    return null;
  }
}

function writeChoice(ageGroup: AgeGroup, analytics: boolean): ConsentChoice {
  const choice: ConsentChoice = { version: 1, ageGroup, analytics: ageGroup === '14plus' && analytics, savedAt: new Date().toISOString() };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Keep the choice for this page session if browser storage is unavailable.
  }
  return choice;
}

export const PrivacyConsentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [choice, setChoice] = useState<ConsentChoice | null>(() => readChoice());

  useEffect(() => {
    const onChoiceChanged = () => setChoice(readChoice());
    const onStorageChanged = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) setChoice(readChoice());
    };
    window.addEventListener('spinwords:privacy-choice-changed', onChoiceChanged);
    window.addEventListener('storage', onStorageChanged);
    return () => {
      window.removeEventListener('spinwords:privacy-choice-changed', onChoiceChanged);
      window.removeEventListener('storage', onStorageChanged);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void setFirebaseAnalyticsConsent(Boolean(choice?.analytics && choice.ageGroup === '14plus')).catch((error) => {
      if (active) console.warn('Firebase Analytics could not apply the saved privacy choice.', error);
    });
    return () => { active = false; };
  }, [choice]);

  const openPreferences = useCallback(() => {
    window.dispatchEvent(new CustomEvent('spinwords:open-privacy-preferences'));
  }, []);
  const value = useMemo(() => ({ choice, openPreferences }), [choice, openPreferences]);

  return <PrivacyConsentContext.Provider value={value}>{children}</PrivacyConsentContext.Provider>;
};

export function usePrivacyConsent(): PrivacyConsentContextValue {
  const value = useContext(PrivacyConsentContext);
  if (!value) throw new Error('usePrivacyConsent must be used within PrivacyConsentProvider');
  return value;
}

export function PrivacyConsentBanner({ lang }: { lang: 'it' | 'en' }): React.ReactElement | null {
  const { choice } = usePrivacyConsent();
  const dialogRef = useRef<HTMLElement | null>(null);
  const [bannerOpen, setBannerOpen] = useState(() => !readChoice());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftAgeGroup, setDraftAgeGroup] = useState<AgeGroup>(() => readChoice()?.ageGroup ?? 'unknown');
  const [draftAnalytics, setDraftAnalytics] = useState(() => Boolean(readChoice()?.analytics));

  const loadSavedPreferences = useCallback(() => {
    const current = readChoice();
    setDraftAgeGroup(current?.ageGroup ?? 'unknown');
    setDraftAnalytics(Boolean(current?.analytics));
  }, []);

  useEffect(() => {
    const onOpen = () => {
      loadSavedPreferences();
      setSettingsOpen(true);
    };
    window.addEventListener('spinwords:open-privacy-preferences', onOpen);
    return () => window.removeEventListener('spinwords:open-privacy-preferences', onOpen);
  }, [loadSavedPreferences]);

  const save = useCallback((ageGroup: AgeGroup, analytics: boolean) => {
    const next = writeChoice(ageGroup, analytics);
    // The provider observes storage changes through this event, avoiding a reload.
    window.dispatchEvent(new CustomEvent('spinwords:privacy-choice-changed', { detail: next }));
    setBannerOpen(false);
    setSettingsOpen(false);
  }, []);

  const dismissBanner = useCallback(() => {
    if (!readChoice()) {
      save('unknown', false);
      return;
    }
    setBannerOpen(false);
  }, [save]);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  useEffect(() => {
    if (!settingsOpen || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]'));
    focusable()[0]?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeSettings();
        return;
      }
      if (event.key !== 'Tab') return;
      const elements = focusable();
      if (elements.length === 0) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    dialog.addEventListener('keydown', onKeyDown);
    return () => dialog.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, closeSettings]);

  if (!bannerOpen && !settingsOpen) return null;
  const it = lang === 'it';
  const privacyPath = `/${lang}/privacy`;

  return (
    <>
      {bannerOpen && <aside className="privacy-consent privacy-consent-banner" role="dialog" aria-modal="false" aria-labelledby="privacy-consent-title">
        <div className="privacy-consent-header">
          <p className="privacy-consent-brand">SpinWords</p>
          <button type="button" className="privacy-consent-close" onClick={dismissBanner} aria-label={it ? 'Chiudi e continua con le impostazioni predefinite, senza Analytics' : 'Close and continue with default settings, without Analytics'}>×</button>
        </div>
        <div className="privacy-consent-copy">
          <h2 id="privacy-consent-title">{it ? 'Ti diamo il benvenuto su SpinWords' : 'Welcome to SpinWords'}</h2>
          <p>{it
            ? 'Usiamo tecnologie necessarie al funzionamento del gioco e, solo con il tuo consenso, Google Analytics per misurarne l’utilizzo, ad esempio le partite per modalità e il punteggio del Daily Puzzle. Selezionando «Accetta» dichiari di avere almeno 14 anni e acconsenti ad attivare Analytics. Chiudendo con la X prosegui con le impostazioni predefinite e senza Analytics. Il gioco resta accessibile e puoi modificare la scelta dal piè di pagina.'
            : 'We use technologies needed to run the game and, only with your consent, Google Analytics to measure its use, such as games by mode and the Daily Puzzle score. By selecting “Accept”, you declare that you are at least 14 and consent to enabling Analytics. Closing with the X keeps the default settings and continues without Analytics. The game remains available, and you can change your choice from the footer.'}</p>
          <div className="privacy-consent-actions">
            <button type="button" className="privacy-choice-primary" onClick={() => save('14plus', true)}>
              {it ? 'Accetta' : 'Accept'}
            </button>
          </div>
          <button type="button" className="privacy-choice-back privacy-choice-manage" onClick={() => { loadSavedPreferences(); setSettingsOpen(true); }}>
            {it ? 'Scopri di più e personalizza' : 'Learn more and customize'}
          </button>
        </div>
      </aside>}

      {settingsOpen && <div className="privacy-consent-backdrop">
        <aside ref={dialogRef} className="privacy-consent privacy-consent-settings" role="dialog" aria-modal="true" aria-labelledby="privacy-settings-title" tabIndex={-1}>
          <div className="privacy-consent-header">
            <p className="privacy-consent-brand">SpinWords</p>
            <button type="button" className="privacy-consent-close" onClick={closeSettings} aria-label={it ? 'Chiudi impostazioni' : 'Close settings'}>×</button>
          </div>
          <div className="privacy-consent-copy">
            <h2 id="privacy-settings-title">{it ? 'Le tue preferenze privacy' : 'Your privacy choices'}</h2>
            <p>{it ? 'Il gioco è accessibile a tutte le età. Analytics è facoltativo: resta spento se hai meno di 14 anni o preferisci non dichiarare l’età.' : 'The game is available to all ages. Analytics is optional and stays off if you are under 14 or prefer not to state your age.'}</p>
            <label className="privacy-age-label" htmlFor="privacy-age-range">{it ? 'Fascia d’età' : 'Age range'}</label>
            <select
              id="privacy-age-range"
              className="privacy-age-select"
              value={draftAgeGroup}
              onChange={(event) => {
                const nextAge = event.target.value as AgeGroup;
                setDraftAgeGroup(nextAge);
                if (nextAge !== '14plus') setDraftAnalytics(false);
              }}
            >
              <option value="unknown">{it ? 'Preferisco non indicarla' : 'Prefer not to say'}</option>
              <option value="under14">{it ? 'Meno di 14 anni' : 'Under 14'}</option>
              <option value="14plus">{it ? '14 anni o più' : '14 or older'}</option>
            </select>
            <div className="privacy-consent-setting privacy-essential-setting">
              <div>
                <strong>{it ? 'Necessari' : 'Necessary'}</strong>
                <p>{it ? 'Tecnologie per autenticazione, sicurezza e funzionamento del gioco.' : 'Technologies for sign-in, security, and game functionality.'}</p>
              </div>
              <span className="privacy-required-badge">{it ? 'Sempre attivi' : 'Always on'}</span>
            </div>
            <div className="privacy-consent-setting">
              <div>
                <strong>Google Analytics</strong>
                <p>{it ? 'Statistiche d’uso del gioco, incluse modalità giocate e punteggio del Daily Puzzle.' : 'Game usage statistics, including modes played and the Daily Puzzle score.'}</p>
              </div>
              <label className="privacy-toggle" aria-label={it ? 'Attiva Google Analytics' : 'Enable Google Analytics'}>
                <input
                  type="checkbox"
                  checked={draftAnalytics && draftAgeGroup === '14plus'}
                  disabled={draftAgeGroup !== '14plus'}
                  onChange={(event) => setDraftAnalytics(event.target.checked)}
                />
                <span aria-hidden="true" />
              </label>
            </div>
            <div className="privacy-consent-actions privacy-settings-actions">
              <button type="button" className="privacy-choice-secondary" onClick={closeSettings}>
                {it ? 'Annulla' : 'Cancel'}
              </button>
              <button type="button" className="privacy-choice-primary" onClick={() => save(draftAgeGroup, draftAnalytics)}>
                {it ? 'Salva le mie scelte' : 'Save my choices'}
              </button>
            </div>
            <p className="privacy-consent-links">
              <Link to={privacyPath} onClick={closeSettings}>{it ? 'Leggi l’informativa completa' : 'Read the full privacy notice'}</Link>
              {choice && <span> · {it ? 'Puoi riaprire queste preferenze dal piè di pagina.' : 'You can reopen these choices from the footer.'}</span>}
            </p>
          </div>
        </aside>
      </div>}
    </>
  );
}
