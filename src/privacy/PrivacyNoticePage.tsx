import React from 'react';
import { Link } from 'react-router-dom';
import './PrivacyConsent.css';

type Props = { lang: 'it' | 'en' };

export default function PrivacyNoticePage({ lang }: Props): React.ReactElement {
  const it = lang === 'it';
  return (
    <main className="privacy-notice">
      <h1>{it ? 'Informativa sulla privacy di SpinWords' : 'SpinWords Privacy Notice'}</h1>
      <p>{it ? 'Ultimo aggiornamento: 8 dicembre 2026' : 'Last updated: December 8, 2026'}</p>
      {it ? <>
        <p>Questa informativa descrive come vengono trattati i dati personali quando usi SpinWords. Il gioco è accessibile a tutti e non richiede di accettare cookie analitici per giocare.</p>
        <h2>Titolare del trattamento e contatti</h2>
        <p>Il titolare del trattamento è Alessandro Masci, sviluppatore individuale di SpinWords. Per qualsiasi richiesta relativa alla privacy, inclusa la cancellazione dei dati, puoi scrivere a <a href="mailto:spinwords.assistance@gmail.com">spinwords.assistance@gmail.com</a>. Non è stato nominato un Responsabile della protezione dei dati (RPD/DPO).</p>
        <h2>Dati trattati e finalità</h2>
        <ul>
          <li><strong>Accesso Google / Firebase:</strong> se scegli di accedere con un account, Firebase Authentication tratta l’identificativo Firebase (UID) e i dati del profilo Google resi disponibili (nome, indirizzo email e immagine del profilo) per autenticarti e associare i progressi al tuo profilo. Puoi comunque giocare in modalità ospite senza effettuare l’accesso.</li>
          <li><strong>Gioco e statistiche:</strong> i dati delle partite, le modalità scelte, i punteggi, i risultati del daily puzzle e l’identificativo account (UID) vengono salvati nel backend e nel database Firestore per fornire statistiche personali, classifiche e continuità di gioco.</li>
          <li><strong>Multiplayer:</strong> il nickname scelto è visibile agli altri partecipanti nella stanza di gioco. I nomi inseriti per giocare senza accesso Google non vengono salvati come profilo persistente.</li>
          <li><strong>Daily puzzle:</strong> i risultati associati all’account restano privati nell’app; la condivisione avviene esclusivamente se utilizzi l’apposito comando per copiare o inviare il risultato.</li>
          <li><strong>Preferenze e sessione (archiviazione locale):</strong> il browser salva localmente la lingua selezionata, la fascia d’età dichiarata e la tua scelta sui cookie analitici; questi dati di preferenza non vengono inviati al backend. Firebase utilizza i dati tecnici necessari a mantenere attiva la sessione di accesso.</li>
          <li><strong>Log tecnici e sicurezza:</strong> il server backend produce log tecnici di funzionamento e diagnostica per garantire la sicurezza, la stabilità del servizio e prevenire abusi.</li>
          <li><strong>Cookie analitici (Google Analytics):</strong> attivati solo previo consenso esplicito, raccolgono dati statistici sull’uso dell’app (ad esempio il numero di partite per modalità e il punteggio del daily puzzle). Secondo le impostazioni attive, Google Signals è disattivato, non viene utilizzato uno User-ID, e Google Analytics è collegato a Firebase e Google Search Console.</li>
        </ul>
        <h2>Natura del conferimento e assenza di profilazione</h2>
        <p>Il conferimento dei dati tecnici e di autenticazione è necessario solo per utilizzare le rispettive funzioni (come il salvataggio dei progressi o il multiplayer). Il conferimento dei dati per i cookie analitici è totalmente facoltativo. SpinWords non effettua attività di profilazione commerciale né processi decisionali automatizzati.</p>
        <h2>Basi giuridiche del trattamento</h2>
        <ul>
          <li><strong>Esecuzione del servizio (art. 6, par. 1, lett. b GDPR):</strong> per l’accesso all’account, il salvataggio delle partite e le funzionalità multiplayer.</li>
          <li><strong>Legittimo interesse (art. 6, par. 1, lett. f GDPR):</strong> per i log tecnici, la diagnostica e la sicurezza dell’infrastruttura.</li>
          <li><strong>Consenso (art. 6, par. 1, lett. a GDPR):</strong> per l’attivazione dei cookie analitici (Google Analytics), revocabile in qualsiasi momento dal link nel piè di pagina dell’app.</li>
        </ul>
        <h2>Fornitori, trasferimenti extra-SEE e conservazione</h2>
        <p>Per erogare il servizio ci avvaliamo di fornitori esterni, che trattano i dati per nostro conto nei casi e secondo i termini sul trattamento dei dati applicabili ai rispettivi servizi:</p>
        <ul>
          <li>Cloudflare Pages (distribuzione del frontend);</li>
          <li>Render (hosting del backend nella regione Frankfurt - EU Central);</li>
          <li>Google / Firebase (autenticazione, database Firestore e Google Analytics).</li>
        </ul>
        <p>Questi fornitori hanno sede negli Stati Uniti e alcuni dati tecnici possono essere trasferiti o trattati al di fuori dello Spazio Economico Europeo (SEE). Per i trasferimenti verso entità statunitensi coperte dalla relativa certificazione si applica la decisione di adeguatezza EU-US Data Privacy Framework (DPF); quando il DPF non si applica, i trasferimenti possono essere basati sulle Clausole Contrattuali Standard (SCC) e sulle garanzie previste dai termini applicabili. Le informazioni sui trasferimenti sono disponibili nei <a href="https://firebase.google.com/terms/data-processing-terms" target="_blank" rel="noreferrer">termini Firebase</a>, nell’<a href="https://render.com/dpa" target="_blank" rel="noreferrer">addendum sul trattamento di Render</a> e nell’<a href="https://www.cloudflare.com/cloudflare-customer-dpa/" target="_blank" rel="noreferrer">addendum sul trattamento di Cloudflare</a>.</p>
        <p><strong>Tempi di conservazione:</strong></p>
        <ul>
          <li><strong>Log tecnici su Render:</strong> conservati fino a 7 giorni.</li>
          <li><strong>Google Analytics:</strong> conservazione impostata a 2 mesi per i dati degli eventi e 14 mesi per i dati a livello utente. La revoca del consenso interrompe la raccolta futura dal browser, senza eliminare i dati statistici già raccolti.</li>
          <li><strong>Dati dell’account su Firestore:</strong> non hanno una cancellazione automatica e sono conservati fino a una tua richiesta di cancellazione via email, che verrà gestita manualmente previa verifica della titolarità dell’account.</li>
        </ul>
        <h2>Tutela dei minori</h2>
        <p>SpinWords è accessibile anche ai minori e non richiede cookie analitici per giocare. I cookie analitici restano disattivati per chi dichiara di avere meno di 14 anni o non indica l’età. La dichiarazione dell’età è rimessa all’utente e non costituisce verifica anagrafica.</p>
        <h2>Diritti dell’interessato</h2>
        <p>In base al GDPR puoi chiedere in qualsiasi momento l’accesso, la rettifica, la cancellazione, la limitazione o la portabilità dei tuoi dati, nonché opporti al trattamento per motivi legittimi, scrivendo a <a href="mailto:spinwords.assistance@gmail.com">spinwords.assistance@gmail.com</a>. Hai inoltre il diritto di proporre reclamo all’Autorità di controllo competente (in Italia, il Garante per la protezione dei dati personali).</p>
      </> : <>
        <p>This notice explains how personal data is processed when you use SpinWords. The game is available to everyone and does not require accepting analytics cookies to play.</p>
        <h2>Data controller and contact</h2>
        <p>The data controller is Alessandro Masci, an individual developer of SpinWords. For any privacy request, including deletion, write to <a href="mailto:spinwords.assistance@gmail.com">spinwords.assistance@gmail.com</a>. No Data Protection Officer (DPO) has been appointed.</p>
        <h2>Data processed and purposes</h2>
        <ul>
          <li><strong>Google / Firebase sign-in:</strong> if you choose to sign in, Firebase Authentication processes your Firebase identifier (UID) and Google profile details made available to the app (name, email address, and profile image) to authenticate you and associate progress with your profile. You can also play as a guest without signing in.</li>
          <li><strong>Gameplay and statistics:</strong> game records, selected modes, scores, daily puzzle results, and account UID are stored in the backend and Firestore to provide personal statistics, leaderboards, and continuity of play.</li>
          <li><strong>Multiplayer:</strong> your chosen nickname is visible to other participants in the game room. Names entered for play without Google sign-in are not saved as persistent profiles.</li>
          <li><strong>Daily puzzle:</strong> results associated with your account remain private in the app; they are shared only if you use the relevant control to copy or send the result.</li>
          <li><strong>Preferences and session (local storage):</strong> your browser stores your selected language, self-declared age range, and analytics-cookie choice locally; these preference data are not sent to the backend. Firebase uses technical data needed to keep your sign-in session active.</li>
          <li><strong>Technical logs and security:</strong> the backend server produces operational and diagnostic logs to help ensure security and service stability and prevent abuse.</li>
          <li><strong>Analytics cookies (Google Analytics):</strong> enabled only after explicit consent, they collect statistics about app usage (for example, game counts by mode and the daily puzzle score). Under the active settings, Google Signals is off, no User-ID is used, and Google Analytics is linked to Firebase and Google Search Console.</li>
        </ul>
        <h2>Providing data and no profiling</h2>
        <p>Technical and authentication data are required only to use the related features (such as saving progress or multiplayer). Providing data for analytics cookies is entirely optional. SpinWords does not carry out commercial profiling or automated decision-making.</p>
        <h2>Legal bases</h2>
        <ul>
          <li><strong>Performance of the service (Art. 6(1)(b) GDPR):</strong> account access, saving games, and multiplayer features.</li>
          <li><strong>Legitimate interests (Art. 6(1)(f) GDPR):</strong> technical logs, diagnostics, and infrastructure security.</li>
          <li><strong>Consent (Art. 6(1)(a) GDPR):</strong> enabling analytics cookies (Google Analytics); consent can be withdrawn at any time using the link in the app footer.</li>
        </ul>
        <h2>Providers, transfers outside the EEA, and retention</h2>
        <p>We rely on external providers to deliver the service. They process data on our behalf where and as provided by the data processing terms applicable to each service:</p>
        <ul>
          <li>Cloudflare Pages (frontend delivery);</li>
          <li>Render (backend hosting in Frankfurt - EU Central);</li>
          <li>Google / Firebase (authentication, Firestore database, and Google Analytics).</li>
        </ul>
        <p>These providers are based in the United States, and some technical data may be transferred to or processed outside the European Economic Area (EEA). Transfers to U.S. entities covered by the relevant certification rely on the EU-U.S. Data Privacy Framework (DPF) adequacy decision; where the DPF does not apply, transfers may rely on Standard Contractual Clauses (SCCs) and safeguards under the applicable terms. Information is available in the <a href="https://firebase.google.com/terms/data-processing-terms" target="_blank" rel="noreferrer">Firebase terms</a>, Render’s <a href="https://render.com/dpa" target="_blank" rel="noreferrer">Data Processing Addendum</a>, and Cloudflare’s <a href="https://www.cloudflare.com/cloudflare-customer-dpa/" target="_blank" rel="noreferrer">Data Processing Addendum</a>.</p>
        <p><strong>Retention periods:</strong></p>
        <ul>
          <li><strong>Render technical logs:</strong> retained for up to 7 days.</li>
          <li><strong>Google Analytics:</strong> retention is set to 2 months for event data and 14 months for user-level data. Withdrawing consent stops future collection from the browser but does not delete statistics already collected.</li>
          <li><strong>Firestore account data:</strong> there is no automatic deletion; data is retained until you request deletion by email. Requests are handled manually after verifying account ownership.</li>
        </ul>
        <h2>Children</h2>
        <p>SpinWords is available to children and does not require analytics cookies to play. Analytics cookies remain off for anyone declaring they are under 14 or not stating an age. Age is self-reported and is not verified.</p>
        <h2>Your rights</h2>
        <p>Under the GDPR, you may request access, correction, erasure, restriction, or portability of your data, and object to processing on legitimate grounds, by writing to <a href="mailto:spinwords.assistance@gmail.com">spinwords.assistance@gmail.com</a>. You also have the right to lodge a complaint with the competent supervisory authority (in Italy, the Italian Data Protection Authority).</p>
      </>}
      <p><Link to={`/${lang}`}>{it ? 'Torna al gioco' : 'Back to the game'}</Link></p>
    </main>
  );
}
