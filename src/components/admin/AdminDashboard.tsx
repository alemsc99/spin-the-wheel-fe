import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../firebaseConfig';
import { API_URL } from '../../constants/constants';
import { useTranslation, type Lang } from '../../i18n/TranslationProvider';
import './AdminDashboard.css';

type Analytics = {
  google_players: number;
  guest_players: number;
  daily_puzzles: { started: number; completed: number };
  games_started: number;
  games_completed: number;
  by_mode: Record<string, { started: number; completed: number }>;
  by_category: Record<string, { started: number; completed: number }>;
  multiplayer_powerups: Record<string, number>;
  multiplayer_powerups_total: number;
  time_series: { date: string; games_started: number; games_completed: number; daily_puzzles_solved: number; google_players: number; guest_players: number }[];
};
type Period = 'today' | 'yesterday' | '7' | 'custom';
type DailyProposal = { id: string; italian: string; english: string; category_it: string; category_en: string; source_title: string; source_url: string };
type DailyCategory = { it: string; en: string };
type DailyManagement = { date: string; fallback: { it?: { category?: string; phrase?: string }; en?: { category?: string; phrase?: string } } | null; current?: { it?: { category?: string; phrase?: string }; en?: { category?: string; phrase?: string } } | null; proposals: DailyProposal[]; categories: DailyCategory[]; selected_proposal_id: string | null; origin: string | null; generation_status?: string };
type DailyDraft = { italian: string; english: string; category_it: string };
type ContentGenerationJob = { id: string; status: 'queued' | 'running' | 'completed' | 'failed'; phase: string; progress: number; category: string; phrase: string; filename: string | null; error: string | null };
const ADMIN_EMAIL = 'alessandromasci20@gmail.com';
const formatDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const today = () => formatDate(new Date());
const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - (days - 1));
  return formatDate(date);
};

export default function AdminDashboard(): React.ReactElement {
  const { lang: routeLang } = useParams<{ lang?: string }>();
  const { lang } = useTranslation();
  const navigate = useNavigate();
  const activeLang: Lang = routeLang === 'en' ? 'en' : routeLang === 'it' ? 'it' : lang;
  const isIt = activeLang === 'it';
  const [authReady, setAuthReady] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [period, setPeriod] = useState<Period>('today');
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(today());
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'analytics' | 'daily' | 'content'>('analytics');
  const [dailyData, setDailyData] = useState<DailyManagement | null>(null);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailyError, setDailyError] = useState('');
  const [selectedProposal, setSelectedProposal] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [manualItalian, setManualItalian] = useState('');
  const [manualEnglish, setManualEnglish] = useState('');
  const [manualCategory, setManualCategory] = useState('Cibo');
  const [manualSourceUrl, setManualSourceUrl] = useState('');
  const [manualSaving, setManualSaving] = useState(false);
  const [fallbackDraft, setFallbackDraft] = useState<DailyDraft>({ italian: '', english: '', category_it: 'Cibo' });
  const [proposalDrafts, setProposalDrafts] = useState<Record<string, DailyDraft>>({});
  const [fallbackSaving, setFallbackSaving] = useState(false);
  const [savingProposal, setSavingProposal] = useState('');
  const [dailyRefresh, setDailyRefresh] = useState(0);
  const [contentCategory, setContentCategory] = useState('Viaggi');
  const [contentPhrase, setContentPhrase] = useState('UNA VALIGIA LEGGERA PRONTA PER PARTIRE');
  const [contentJobId, setContentJobId] = useState('');
  const [contentJob, setContentJob] = useState<ContentGenerationJob | null>(null);
  const [contentStarting, setContentStarting] = useState(false);
  const [contentError, setContentError] = useState('');
  const [contentDownloading, setContentDownloading] = useState(false);
  const [contentDownloaded, setContentDownloaded] = useState(false);
  const [contentDownloadError, setContentDownloadError] = useState('');

  const applyDailyManagement = useCallback((result: DailyManagement) => {
    setDailyData(result);
    setSelectedProposal(result.selected_proposal_id ?? '');
    const categoryExists = (category?: string) => result.categories?.some(item => item.it === category) ?? false;
    const firstCategory = result.categories?.[0]?.it ?? 'Cibo';
    const fallbackCategory = categoryExists(result.fallback?.it?.category) ? result.fallback?.it?.category as string : firstCategory;
    setFallbackDraft({
      italian: result.fallback?.it?.phrase ?? '',
      english: result.fallback?.en?.phrase ?? '',
      category_it: fallbackCategory,
    });
    setProposalDrafts(Object.fromEntries((result.proposals ?? []).map(proposal => [proposal.id, {
      italian: proposal.italian,
      english: proposal.english,
      category_it: categoryExists(proposal.category_it) ? proposal.category_it : firstCategory,
    }])));
    setManualCategory(firstCategory);
  }, []);

  function englishCategory(categoryIt: string) {
    return dailyData?.categories?.find(category => category.it === categoryIt)?.en ?? '';
  }

  async function reloadDailyManagement(token?: string) {
    const currentToken = token ?? await auth.currentUser?.getIdToken();
    const response = await fetch(`${API_URL}/admin/daily-puzzle-management`, { headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {} });
    if (!response.ok) throw new Error(isIt ? 'Impossibile aggiornare la gestione del daily.' : 'Could not refresh daily management.');
    applyDailyManagement(await response.json() as DailyManagement);
  }

  useEffect(() => onAuthStateChanged(auth, user => {
    setAuthorized(user?.email?.toLowerCase() === ADMIN_EMAIL && user.emailVerified);
    setAuthReady(true);
  }), []);

  useEffect(() => {
    if (!authReady) return;
    if (!authorized) {
      navigate(`/${activeLang}`, { replace: true });
      return;
    }
    if (period !== 'custom') {
      const currentDay = today();
      if (period === 'yesterday') {
        const previousDay = daysAgo(2);
        setStartDate(previousDay);
        setEndDate(previousDay);
      } else {
        setStartDate(period === 'today' ? currentDay : daysAgo(Number(period)));
        setEndDate(currentDay);
      }
    }
  }, [authReady, authorized, activeLang, navigate, period]);

  useEffect(() => {
    if (!authorized || !authReady || !startDate || !endDate || startDate > endDate) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    void (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        const response = await fetch(`${API_URL}/admin/analytics?start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!response.ok) throw new Error(response.status === 403 ? 'Accesso negato.' : 'Impossibile caricare le statistiche.');
        const result = await response.json() as Analytics;
        if (!cancelled) setData(result);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Errore di connessione.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [authorized, authReady, startDate, endDate]);

  useEffect(() => {
    if (!authorized || !authReady || activeTab !== 'daily') return;
    let cancelled = false;
    setDailyLoading(true);
    setDailyError('');
    void (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        const response = await fetch(`${API_URL}/admin/daily-puzzle-management`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        if (!response.ok) throw new Error(response.status === 403 ? 'Accesso negato.' : 'Impossibile caricare le proposte.');
        const result = await response.json() as DailyManagement;
        if (!cancelled) applyDailyManagement(result);
      } catch (cause) {
        if (!cancelled) setDailyError(cause instanceof Error ? cause.message : 'Errore di connessione.');
      } finally {
        if (!cancelled) setDailyLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [authorized, authReady, activeTab, dailyRefresh, applyDailyManagement]);

  useEffect(() => {
    if (!authorized || !authReady || activeTab !== 'content' || !contentJobId || contentJob?.status === 'completed' || contentJob?.status === 'failed') return;
    let cancelled = false;
    const pollJob = async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        const response = await fetch(`${API_URL}/admin/content-generation/${encodeURIComponent(contentJobId)}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!response.ok) throw new Error(isIt ? 'Impossibile leggere lo stato della generazione.' : 'Could not read generation status.');
        const result = await response.json() as ContentGenerationJob;
        if (!cancelled) {
          setContentJob(result);
          if (result.error) setContentError(result.error);
          else if (result.status === 'failed') setContentError(isIt ? 'Generazione non riuscita.' : 'Generation failed.');
        }
      } catch (cause) {
        if (!cancelled) setContentError(cause instanceof Error ? cause.message : (isIt ? 'Errore di connessione.' : 'Connection error.'));
      }
    };
    void pollJob();
    const intervalId = window.setInterval(() => void pollJob(), 2000);
    return () => { cancelled = true; window.clearInterval(intervalId); };
  }, [authorized, authReady, activeTab, contentJobId, contentJob?.status, isIt]);

  async function startContentGeneration() {
    if (!contentCategory.trim() || !contentPhrase.trim() || contentStarting || contentJob?.status === 'queued' || contentJob?.status === 'running') return;
    setContentStarting(true);
    setContentError('');
    setContentDownloaded(false);
    setContentDownloadError('');
    setContentJobId('');
    setContentJob(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`${API_URL}/admin/content-generation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ category: contentCategory, phrase: contentPhrase }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { detail?: string };
        throw new Error(result.detail || (isIt ? 'Impossibile avviare la generazione.' : 'Could not start generation.'));
      }
      const result = await response.json() as { id: string; status: ContentGenerationJob['status'] };
      setContentJobId(result.id);
      setContentJob({ id: result.id, status: result.status, phase: 'queued', progress: 0, category: contentCategory, phrase: contentPhrase, filename: null, error: null });
    } catch (cause) {
      setContentError(cause instanceof Error ? cause.message : (isIt ? 'Errore di connessione.' : 'Connection error.'));
    } finally {
      setContentStarting(false);
    }
  }

  async function downloadGeneratedContent() {
    if (!contentJob || contentJob.status !== 'completed' || contentDownloading) return;
    setContentDownloading(true);
    setContentDownloadError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`${API_URL}/admin/content-generation/${encodeURIComponent(contentJob.id)}/video`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { detail?: string };
        throw new Error(result.detail || (isIt ? 'Impossibile scaricare il Reel.' : 'Could not download the Reel.'));
      }
      const videoBlob = await response.blob();
      const downloadUrl = URL.createObjectURL(videoBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = contentJob.filename || `Reel_${contentJob.id.slice(0, 8)}.mp4`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setContentDownloaded(true);
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60000);
    } catch (cause) {
      setContentDownloadError(cause instanceof Error ? cause.message : (isIt ? 'Errore durante il download.' : 'Download failed.'));
    } finally {
      setContentDownloading(false);
    }
  }

  function prepareContentFromPhrase(phrase: string, category: string) {
    setContentPhrase(phrase);
    setContentCategory(category);
    setContentError('');
    setActiveTab('content');
  }

  async function publishSelectedProposal() {
    if (!dailyData || !selectedProposal) return;
    setPublishing(true);
    setDailyError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`${API_URL}/admin/daily-puzzle-publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ date: dailyData.date, proposal_id: selectedProposal }),
      });
      if (!response.ok) throw new Error('Impossibile impostare la frase per il daily puzzle.');
      await reloadDailyManagement(token);
    } catch (cause) {
      setDailyError(cause instanceof Error ? cause.message : 'Errore di connessione.');
    } finally {
      setPublishing(false);
    }
  }

  async function publishManualSentence() {
    if (!dailyData || !manualItalian.trim() || !manualEnglish.trim()) return;
    setManualSaving(true);
    setDailyError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`${API_URL}/admin/daily-puzzle-manual`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ date: dailyData.date, italian: manualItalian, english: manualEnglish, category_it: manualCategory, category_en: englishCategory(manualCategory), source_url: manualSourceUrl.trim() || null }),
      });
      if (!response.ok) throw new Error(isIt ? 'Impossibile impostare la frase personalizzata.' : 'Could not set the custom sentence.');
      await reloadDailyManagement(token);
      setSelectedProposal('');
      setManualItalian('');
      setManualEnglish('');
      setManualSourceUrl('');
    } catch (cause) {
      setDailyError(cause instanceof Error ? cause.message : 'Errore di connessione.');
    } finally {
      setManualSaving(false);
    }
  }

  async function saveFallbackDraft() {
    if (!dailyData || !fallbackDraft.italian.trim() || !fallbackDraft.english.trim()) return;
    setFallbackSaving(true);
    setDailyError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`${API_URL}/admin/daily-puzzle-fallback`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ date: dailyData.date, italian: fallbackDraft.italian, english: fallbackDraft.english, category_it: fallbackDraft.category_it, category_en: englishCategory(fallbackDraft.category_it) }),
      });
      if (!response.ok) throw new Error(isIt ? 'Impossibile salvare il fallback.' : 'Could not save the fallback.');
      await reloadDailyManagement(token);
    } catch (cause) {
      setDailyError(cause instanceof Error ? cause.message : 'Errore di connessione.');
    } finally {
      setFallbackSaving(false);
    }
  }

  async function saveProposalDraft(proposalId: string) {
    if (!dailyData) return;
    const draft = proposalDrafts[proposalId];
    if (!draft?.italian.trim() || !draft.english.trim()) return;
    setSavingProposal(proposalId);
    setDailyError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      const response = await fetch(`${API_URL}/admin/daily-puzzle-proposal`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ date: dailyData.date, proposal_id: proposalId, italian: draft.italian, english: draft.english, category_it: draft.category_it, category_en: englishCategory(draft.category_it) }),
      });
      if (!response.ok) throw new Error(isIt ? 'Impossibile salvare la proposta.' : 'Could not save the proposal.');
      await reloadDailyManagement(token);
    } catch (cause) {
      setDailyError(cause instanceof Error ? cause.message : 'Errore di connessione.');
    } finally {
      setSavingProposal('');
    }
  }

  const modeRows = useMemo(() => Object.entries(data?.by_mode ?? {}).sort(([a], [b]) => a.localeCompare(b)), [data]);
  const categoryRows = useMemo(() => Object.entries(data?.by_category ?? {}).sort(([a], [b]) => a.localeCompare(b)), [data]);
  const powerupRows = useMemo(() => Object.entries(data?.multiplayer_powerups ?? {}).sort(([a], [b]) => a.localeCompare(b)), [data]);
  const labels: Record<string, string> = {
    'single-player': isIt ? 'Giocatore singolo' : 'Single player',
    'local-multiplayer': isIt ? 'Multiplayer locale' : 'Local multiplayer',
    'online-multiplayer': isIt ? 'Multiplayer online' : 'Online multiplayer',
    'daily-puzzle': isIt ? 'Puzzle giornaliero' : 'Daily puzzle',
  };
  const powerupLabels: Record<string, string> = {
    Double: isIt ? 'Doppio' : 'Double',
    Skip: isIt ? 'Salta turno' : 'Skip',
    Lose: isIt ? 'Perdi tutto' : 'Lose it all',
    Shield: isIt ? 'Scudo' : 'Shield',
  };
  if (!authReady || !authorized) return <div className="admin-loading">{isIt ? 'Verifica accesso…' : 'Checking access…'}</div>;

  return <main className="admin-dashboard">
    <header className="admin-header">
      <div><span className="admin-eyebrow">SPINWORDS · ADMIN</span><h1>{isIt ? 'Dashboard gestionale' : 'Admin dashboard'}</h1><p>{isIt ? 'Statistiche di utilizzo nel periodo selezionato' : 'Usage statistics for the selected period'}</p></div>
      <button className="admin-back" onClick={() => navigate(`/${activeLang}`)}>← {isIt ? 'Home' : 'Home'}</button>
    </header>
    <nav className="admin-tabs" role="tablist" aria-label={isIt ? 'Sezioni dashboard' : 'Dashboard sections'}>
      <button type="button" role="tab" aria-selected={activeTab === 'analytics'} className={activeTab === 'analytics' ? 'active' : ''} onClick={() => setActiveTab('analytics')}>{isIt ? 'KPI e statistiche' : 'KPIs & analytics'}</button>
      <button type="button" role="tab" aria-selected={activeTab === 'daily'} className={activeTab === 'daily' ? 'active' : ''} onClick={() => setActiveTab('daily')}>{isIt ? 'Frase del giorno' : 'Daily sentence'}</button>
      <button type="button" role="tab" aria-selected={activeTab === 'content'} className={activeTab === 'content' ? 'active' : ''} onClick={() => setActiveTab('content')}>{isIt ? 'Creazione contenuti' : 'Content creation'}</button>
    </nav>
    {activeTab === 'analytics' ? <>
    <section className="admin-filters">
      <label>{isIt ? 'Periodo' : 'Period'}<select value={period} onChange={e => setPeriod(e.target.value as Period)}>
        <option value="today">{isIt ? 'Oggi' : 'Today'}</option><option value="yesterday">{isIt ? 'Ieri' : 'Yesterday'}</option><option value="7">{isIt ? 'Ultimi 7 giorni' : 'Last 7 days'}</option><option value="custom">{isIt ? 'Personalizzato' : 'Custom'}</option>
      </select></label>
      {period === 'custom' && <><label>{isIt ? 'Dal' : 'From'}<input type="date" value={startDate} max={endDate} onChange={e => setStartDate(e.target.value)} /></label><label>{isIt ? 'Al' : 'To'}<input type="date" value={endDate} min={startDate} max={today()} onChange={e => setEndDate(e.target.value)} /></label></>}
      <span className="admin-range">{startDate} — {endDate}</span>
    </section>
    {error && <div className="admin-error">{error}</div>}
    <section className="admin-kpis">
      {[
        ['👤', isIt ? 'Giocatori Google' : 'Google players', data?.google_players, ''],
        ['🎮', isIt ? 'Giocatori ospiti' : 'Guest players', data?.guest_players, ''],
        ['📅', isIt ? 'Daily puzzle avviati' : 'Daily puzzles started', data?.daily_puzzles?.started, isIt ? `${data?.daily_puzzles?.completed ?? 0} conclusi` : `${data?.daily_puzzles?.completed ?? 0} completed`],
        ['🚀', isIt ? 'Partite iniziate' : 'Games started', data?.games_started, ''],
        ['🏁', isIt ? 'Partite concluse' : 'Games completed', data?.games_completed, ''],
      ].map(([icon, label, value, hint]) => <article className="admin-kpi" key={String(label)}><span>{icon}</span><div><strong>{loading && !data ? '…' : value ?? '—'}</strong><small>{label}</small>{hint && <small className="admin-kpi-hint">{hint}</small>}</div></article>)}
    </section>
    <div className="admin-tables">
      <section className="admin-panel"><h2>{isIt ? 'Partite per modalità' : 'Games by mode'}</h2><div className="admin-mode-pies">
        <div><p className="admin-chart-subtitle">{isIt ? 'Iniziate' : 'Started'}</p><PieChart rows={modeRows.map(([name, stats]) => [labels[name] ?? name, stats.started])} emptyLabel={isIt ? 'Nessuna partita nel periodo' : 'No games in this period'} totalLabel={isIt ? 'totale' : 'total'} /></div>
        <div><p className="admin-chart-subtitle">{isIt ? 'Concluse' : 'Completed'}</p><PieChart rows={modeRows.map(([name, stats]) => [labels[name] ?? name, stats.completed])} emptyLabel={isIt ? 'Nessuna partita conclusa' : 'No completed games'} totalLabel={isIt ? 'totale' : 'total'} /></div>
      </div></section>
      <section className="admin-panel"><h2>{isIt ? 'Partite per categoria' : 'Games by category'}</h2><p className="admin-chart-subtitle">{isIt ? 'Distribuzione delle partite iniziate' : 'Distribution of games started'}</p><PieChart rows={categoryRows.map(([name, stats]) => [name, stats.started])} emptyLabel={isIt ? 'Nessuna partita nel periodo' : 'No games in this period'} totalLabel={isIt ? 'totale' : 'total'} /></section>
      <section className="admin-panel admin-powerups-panel">
        <h2>{isIt ? `Power-up multiplayer · ${data?.multiplayer_powerups_total ?? 0} utilizzi` : `Multiplayer power-ups · ${data?.multiplayer_powerups_total ?? 0} uses`}</h2>
        <p className="admin-chart-subtitle">{isIt ? 'Distribuzione degli utilizzi nelle partite multiplayer' : 'Usage distribution in multiplayer games'}</p>
        <PieChart rows={powerupRows.map(([name, count]) => [powerupLabels[name] ?? name, count])} emptyLabel={isIt ? 'Nessun utilizzo nel periodo' : 'No uses in this period'} totalLabel={isIt ? 'totale' : 'total'} />
      </section>
    </div>
    <section className="admin-trends">
      <h2>{isIt ? 'Andamento nel tempo' : 'Trends over time'}</h2>
      <div className="admin-trend-grid">
        <TrendChart title={isIt ? 'Partite iniziate' : 'Games started'} values={data?.time_series ?? []} field="games_started" color="#3974d8" />
        <TrendChart title={isIt ? 'Partite concluse' : 'Games completed'} values={data?.time_series ?? []} field="games_completed" color="#18a78c" />
        <TrendChart title={isIt ? 'Daily puzzle risolti' : 'Daily puzzles solved'} values={data?.time_series ?? []} field="daily_puzzles_solved" color="#e29a25" />
        <TrendChart title={isIt ? 'Giocatori Google attivi' : 'Active Google players'} values={data?.time_series ?? []} field="google_players" color="#8063c7" />
        <TrendChart title={isIt ? 'Giocatori ospiti' : 'Guest players'} values={data?.time_series ?? []} field="guest_players" color="#dc6684" />
      </div>
    </section>
    {loading && <p className="admin-status">{isIt ? 'Aggiornamento…' : 'Refreshing…'}</p>}
    <p className="admin-note">{isIt ? 'I dati temporali sono raccolti da questa versione in avanti. I giocatori Google indicano gli account distinti che hanno avviato almeno una partita nel periodo.' : 'Date-filtered data is collected from this version onward. Google players counts distinct accounts that started at least one game in the period.'}</p>
    </> : activeTab === 'daily' ? <section className="admin-daily-manager">
      <div className="admin-daily-heading"><div><h2>{isIt ? 'Gestione frase del giorno' : 'Daily sentence management'}</h2><p>{isIt ? 'La frase scelta sarà attiva dalla mezzanotte, ora di Roma.' : 'The selected sentence will go live at midnight, Rome time.'}</p></div><div className="admin-daily-controls">{dailyData?.date && <span>{dailyData.date}</span>}<button type="button" onClick={() => setDailyRefresh(value => value + 1)}>{isIt ? '↻ Aggiorna' : '↻ Refresh'}</button></div></div>
      {dailyError && <div className="admin-error">{dailyError}</div>}
      {dailyLoading && <p className="admin-status">{isIt ? 'Caricamento…' : 'Loading…'}</p>}
      {!dailyLoading && dailyData && <>
        <article className="admin-fallback-card">
          <div className="admin-inline-heading"><span className="admin-card-tag">FALLBACK</span><label className="admin-category-select">{isIt ? 'Categoria' : 'Category'}<select value={fallbackDraft.category_it} onChange={event => setFallbackDraft(draft => ({ ...draft, category_it: event.target.value }))}>{dailyData.categories.map(category => <option key={category.it} value={category.it}>{category.it} / {category.en}</option>)}</select></label></div>
          <div className="admin-daily-fields">
            <label>{isIt ? 'Frase in italiano' : 'Italian sentence'}<textarea value={fallbackDraft.italian} onChange={event => setFallbackDraft(draft => ({ ...draft, italian: event.target.value }))} maxLength={200} rows={2} /></label>
            <label>{isIt ? 'Frase in inglese' : 'English sentence'}<textarea value={fallbackDraft.english} onChange={event => setFallbackDraft(draft => ({ ...draft, english: event.target.value }))} maxLength={200} rows={2} /></label>
          </div>
          <div className="admin-fallback-footer"><span className="admin-fallback-note">{isIt ? 'Resta attiva se non selezioni una proposta.' : 'Remains active if you do not choose a proposal.'}</span><div className="admin-daily-controls"><button type="button" className="admin-save-inline" disabled={!fallbackDraft.italian.trim()} onClick={() => prepareContentFromPhrase(fallbackDraft.italian, fallbackDraft.category_it)}>{isIt ? 'Crea Reel' : 'Create Reel'}</button><button type="button" className="admin-save-inline" disabled={!fallbackDraft.italian.trim() || !fallbackDraft.english.trim() || fallbackSaving} onClick={() => void saveFallbackDraft()}>{fallbackSaving ? (isIt ? 'Salvataggio…' : 'Saving…') : (isIt ? 'Salva fallback' : 'Save fallback')}</button></div></div>
        </article>
        {dailyData.origin && dailyData.origin !== 'fallback' && <div className="admin-published-status">✓ {dailyData.origin === 'manual' ? (isIt ? 'Frase personalizzata attualmente impostata:' : 'Custom sentence currently set:') : (isIt ? 'Frase AI attualmente impostata:' : 'AI sentence currently set:')} <strong>{dailyData.current?.it?.category} · {dailyData.current?.it?.phrase}</strong><button type="button" className="admin-save-inline admin-create-reel-inline" disabled={!dailyData.current?.it?.phrase} onClick={() => prepareContentFromPhrase(dailyData.current?.it?.phrase ?? '', dailyData.current?.it?.category ?? 'Viaggi')}>{isIt ? 'Crea Reel' : 'Create Reel'}</button></div>}
        {dailyData.selected_proposal_id && <div className="admin-published-status">✓ {isIt ? 'Proposta impostata per questa data.' : 'Proposal selected for this date.'}</div>}
        {dailyData.generation_status === 'running' && <div className="admin-status">{isIt ? 'Generazione AI in corso… premi “Aggiorna” tra poco.' : 'AI generation is running… press “Refresh” shortly.'}</div>}
        {dailyData.generation_status === 'failed' && <div className="admin-error">{isIt ? 'Generazione AI non riuscita. Controlla i log del backend.' : 'AI generation failed. Check the backend logs.'}</div>}
        <div className="admin-proposals">
          {dailyData.proposals.map((proposal, index) => <article className={`admin-proposal-card ${selectedProposal === proposal.id ? 'selected' : ''}`} key={proposal.id}>
            <div className="admin-inline-heading"><label className="admin-proposal-choice"><input type="radio" name="daily-proposal" value={proposal.id} checked={selectedProposal === proposal.id} onChange={() => setSelectedProposal(proposal.id)} /><span className="admin-card-tag">{isIt ? `PROPOSTA ${index + 1}` : `PROPOSAL ${index + 1}`}</span></label>
              <label className="admin-category-select">{isIt ? 'Categoria' : 'Category'}<select value={proposalDrafts[proposal.id]?.category_it ?? dailyData.categories[0]?.it ?? 'Cibo'} onChange={event => setProposalDrafts(drafts => ({ ...drafts, [proposal.id]: { ...drafts[proposal.id], category_it: event.target.value } }))}>{dailyData.categories.map(category => <option key={category.it} value={category.it}>{category.it} / {category.en}</option>)}</select></label>
            </div>
            <div className="admin-daily-fields">
              <label>{isIt ? 'Frase in italiano' : 'Italian sentence'}<textarea value={proposalDrafts[proposal.id]?.italian ?? proposal.italian} onChange={event => setProposalDrafts(drafts => ({ ...drafts, [proposal.id]: { ...drafts[proposal.id], italian: event.target.value, english: drafts[proposal.id]?.english ?? proposal.english, category_it: drafts[proposal.id]?.category_it ?? dailyData.categories[0]?.it ?? 'Cibo' } }))} maxLength={200} rows={2} /></label>
              <label>{isIt ? 'Frase in inglese' : 'English sentence'}<textarea value={proposalDrafts[proposal.id]?.english ?? proposal.english} onChange={event => setProposalDrafts(drafts => ({ ...drafts, [proposal.id]: { ...drafts[proposal.id], english: event.target.value, italian: drafts[proposal.id]?.italian ?? proposal.italian, category_it: drafts[proposal.id]?.category_it ?? dailyData.categories[0]?.it ?? 'Cibo' } }))} maxLength={200} rows={2} /></label>
            </div>
            <a className="admin-proposal-source" href={proposal.source_url} target="_blank" rel="noreferrer">{isIt ? `Fonte: ${proposal.source_title}` : `Source: ${proposal.source_title}`} ↗</a>
            <button type="button" className="admin-save-inline" disabled={!proposalDrafts[proposal.id]?.italian?.trim() && !proposal.italian.trim()} onClick={() => prepareContentFromPhrase(proposalDrafts[proposal.id]?.italian ?? proposal.italian, proposalDrafts[proposal.id]?.category_it ?? proposal.category_it)}>{isIt ? 'Crea Reel con questa frase' : 'Create Reel from this phrase'}</button>
            <button type="button" className="admin-save-inline" disabled={savingProposal === proposal.id} onClick={() => void saveProposalDraft(proposal.id)}>{savingProposal === proposal.id ? (isIt ? 'Salvataggio…' : 'Saving…') : (isIt ? 'Salva modifiche' : 'Save edits')}</button>
          </article>)}
        </div>
        {!dailyData.proposals.length && dailyData.generation_status !== 'running' && <p className="admin-daily-empty">{isIt ? 'Non ci sono proposte per questa data. Se la generazione è già stata eseguita, resta attivo il fallback.' : 'There are no proposals for this date. If generation has run, the fallback remains active.'}</p>}
        <button type="button" className="admin-publish-button" disabled={!selectedProposal || publishing || selectedProposal === dailyData.selected_proposal_id} onClick={() => void publishSelectedProposal()}>{publishing ? (isIt ? 'Pubblicazione…' : 'Publishing…') : (isIt ? 'Imposta frase selezionata' : 'Set selected sentence')}</button>
        <section className="admin-manual-form">
          <div><h3>{isIt ? 'Scrivi una frase da zero' : 'Write a sentence from scratch'}</h3><p>{isIt ? 'Inserisci entrambe le versioni: quella scelta sostituirà il fallback e le eventuali proposte AI.' : 'Enter both language versions. This will replace the fallback or any selected AI proposal.'}</p></div>
          <div className="admin-manual-fields">
            <label>{isIt ? 'Italiano' : 'Italian'}<textarea value={manualItalian} onChange={event => setManualItalian(event.target.value)} maxLength={200} rows={3} placeholder={isIt ? 'Scrivi la frase in italiano' : 'Write the Italian sentence'} /></label>
            <label>{isIt ? 'Inglese equivalente' : 'Equivalent English'}<textarea value={manualEnglish} onChange={event => setManualEnglish(event.target.value)} maxLength={200} rows={3} placeholder={isIt ? 'Scrivi la versione equivalente in inglese' : 'Write the equivalent English version'} /></label>
            <label>{isIt ? 'Categoria' : 'Category'}<select value={manualCategory} onChange={event => setManualCategory(event.target.value)}>{dailyData.categories.map(category => <option key={category.it} value={category.it}>{category.it} / {category.en}</option>)}</select></label>
            <label>{isIt ? 'Link alla notizia (facoltativo)' : 'News link (optional)'}<input type="url" value={manualSourceUrl} onChange={event => setManualSourceUrl(event.target.value)} placeholder="https://…" /></label>
          </div>
          <div className="admin-daily-controls"><button type="button" className="admin-save-inline" disabled={!manualItalian.trim()} onClick={() => prepareContentFromPhrase(manualItalian, manualCategory)}>{isIt ? 'Crea Reel con questa frase' : 'Create Reel from this phrase'}</button><button type="button" className="admin-publish-button" disabled={!manualItalian.trim() || !manualEnglish.trim() || manualSaving} onClick={() => void publishManualSentence()}>{manualSaving ? (isIt ? 'Salvataggio…' : 'Saving…') : (isIt ? 'Imposta frase personalizzata' : 'Set custom sentence')}</button></div>
        </section>
      </>}
    </section> : <section className="admin-content-manager">
      <div className="admin-content-intro"><h2>{isIt ? 'Genera un Reel' : 'Generate a Reel'}</h2><p>{isIt ? 'Scegli categoria e frase, poi avvia la generazione. Il video sarà disponibile qui al termine.' : 'Choose a category and phrase, then start generation. The video will appear here when ready.'}</p></div>
      <div className="admin-content-form">
        <label>{isIt ? 'Categoria' : 'Category'}<input type="text" list="content-category-options" value={contentCategory} onChange={event => setContentCategory(event.target.value)} maxLength={50} placeholder={isIt ? 'Scrivi o scegli una categoria' : 'Type or choose a category'} />
          <datalist id="content-category-options">
            {(isIt ? ['Cibo', 'Viaggi', 'Sport', 'Musica', 'Tecnologia', 'Casuale'] : ['Food', 'Travels', 'Sports', 'Music', 'Technology', 'Random']).map(category => <option key={category} value={category} />)}
          </datalist>
        </label>
        <label>{isIt ? 'Frase da mostrare nel Reel' : 'Phrase to show in the Reel'}<textarea value={contentPhrase} onChange={event => setContentPhrase(event.target.value)} maxLength={200} rows={3} /></label>
        <button type="button" className="admin-publish-button" disabled={!contentCategory.trim() || !contentPhrase.trim() || contentStarting || contentJob?.status === 'queued' || contentJob?.status === 'running'} onClick={() => void startContentGeneration()}>{contentStarting ? (isIt ? 'Avvio…' : 'Starting…') : contentJob?.status === 'queued' || contentJob?.status === 'running' ? (isIt ? 'Generazione in corso…' : 'Generating…') : (isIt ? 'Genera contenuto' : 'Generate content')}</button>
      </div>
      {contentError && <div className="admin-error">{contentError}</div>}
      {contentJob && <div className={`admin-content-status ${contentJob.status}`} role="status">
        <div className="admin-content-status-heading">
          <strong>{contentJob.status === 'queued' ? (isIt ? 'Generazione in coda…' : 'Generation queued…') : contentJob.status === 'running' ? (isIt ? 'Creazione del video in corso…' : 'Creating the video…') : contentJob.status === 'completed' ? (isIt ? `Video pronto: ${contentJob.filename}` : `Video ready: ${contentJob.filename}`) : (isIt ? 'La generazione non è riuscita.' : 'Generation failed.')}</strong>
          <span>{contentJob.progress}%</span>
        </div>
        <div className="admin-progress-track" role="progressbar" aria-label={isIt ? 'Avanzamento generazione Reel' : 'Reel generation progress'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={contentJob.progress}>
          <div className="admin-progress-fill" style={{ width: `${contentJob.progress}%` }} />
        </div>
      </div>}
      {contentJob?.error && <div className="admin-error">{contentJob.error}</div>}
      {contentJob?.status === 'completed' && <button type="button" className="admin-save-inline admin-download-reel" disabled={contentDownloading || contentDownloaded} onClick={() => void downloadGeneratedContent()}>{contentDownloading ? (isIt ? 'Download in corso…' : 'Downloading…') : contentDownloaded ? (isIt ? 'Reel scaricato' : 'Reel downloaded') : (isIt ? 'Scarica il Reel' : 'Download Reel')}</button>}
      {contentDownloadError && <div className="admin-error">{contentDownloadError}</div>}
    </section>}
  </main>;
}

const CHART_COLORS = ['#3974d8', '#18a78c', '#e29a25', '#8063c7', '#dc6684', '#42a5bd', '#9aaf3e'];
function PieChart({ rows, emptyLabel, totalLabel }: { rows: [string, number][]; emptyLabel: string; totalLabel: string }): React.ReactElement {
  const positiveRows = rows.filter(([, value]) => value > 0);
  const total = positiveRows.reduce((sum, [, value]) => sum + value, 0);
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return <div className="admin-pie-chart">
    <svg className="admin-donut" viewBox="0 0 180 180" role="img" aria-label={emptyLabel}>
      <circle cx="90" cy="90" r={radius} fill="none" stroke="#edf1f7" strokeWidth="30" />
      {total > 0 && positiveRows.map(([name, value], index) => {
        const length = (value / total) * circumference;
        const segment = <circle key={name} cx="90" cy="90" r={radius} fill="none" stroke={CHART_COLORS[index % CHART_COLORS.length]} strokeWidth="30" strokeDasharray={`${length} ${circumference - length}`} strokeDashoffset={-offset} transform="rotate(-90 90 90)"><title>{`${name}: ${value} (${Math.round(value / total * 100)}%)`}</title></circle>;
        offset += length;
        return segment;
      })}
      <text x="90" y="86" textAnchor="middle" className="admin-donut-total">{total}</text>
      <text x="90" y="106" textAnchor="middle" className="admin-donut-caption">{total ? totalLabel : '—'}</text>
    </svg>
    {total ? <ul className="admin-legend">{positiveRows.map(([name, value], index) => <li key={name}><span className="admin-legend-name"><i style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} />{name}</span><strong>{value}<small> · {Math.round(value / total * 100)}%</small></strong></li>)}</ul> : <p className="admin-chart-empty">{emptyLabel}</p>}
  </div>;
}

type TrendPoint = Analytics['time_series'][number];
function TrendChart({ title, values, field, color }: { title: string; values: TrendPoint[]; field: 'games_started' | 'games_completed' | 'daily_puzzles_solved' | 'google_players' | 'guest_players'; color: string }): React.ReactElement {
  const width = 620;
  const height = 190;
  const left = 42;
  const right = 12;
  const top = 14;
  const bottom = 34;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maximum = Math.max(1, ...values.map(point => point[field]));
  const points = values.map((point, index) => {
    const x = left + (values.length <= 1 ? plotWidth / 2 : index * plotWidth / (values.length - 1));
    const y = top + plotHeight - (point[field] / maximum) * plotHeight;
    return { x, y, value: point[field], date: point.date };
  });
  const dateIndices = [...new Set([0, Math.floor((values.length - 1) / 2), values.length - 1])].filter(index => index >= 0);
  const polyline = points.map(point => `${point.x},${point.y}`).join(' ');
  return <article className="admin-trend-card">
    <h3>{title}</h3>
    <svg className="admin-line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
      {[0, 0.5, 1].map((fraction, index) => {
        const y = top + fraction * plotHeight;
        const value = Math.round(maximum * (1 - fraction));
        return <g key={fraction}><line x1={left} x2={width - right} y1={y} y2={y} stroke="#e8edf4" /><text x={left - 8} y={y + 4} textAnchor="end" className="admin-axis-label">{value}</text></g>;
      })}
      {points.length > 1 && <polyline points={polyline} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
      {points.map(point => <circle key={point.date} cx={point.x} cy={point.y} r="3.4" fill={color}><title>{`${point.date}: ${point.value}`}</title></circle>)}
      {dateIndices.map(index => <text key={values[index]?.date ?? index} x={points[index]?.x ?? left} y={height - 9} textAnchor={index === 0 ? 'start' : index === values.length - 1 ? 'end' : 'middle'} className="admin-axis-label">{values[index]?.date.slice(5) ?? ''}</text>)}
    </svg>
  </article>;
}
