import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBWklvaRb1REPx6ju8wEjR4zDs5vxRDBDY",
  authDomain: "spinwords.firebaseapp.com",
  projectId: "spinwords",
  storageBucket: "spinwords.firebasestorage.app",
  messagingSenderId: "64734295427",
  appId: "1:64734295427:web:1856608448c549ae6bb2b6",
  measurementId: "G-C9Z4P4CXNR"
};

// Inizializza Firebase
const app = initializeApp(firebaseConfig);

// Esporta gli strumenti che ti servono
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

let analyticsInstance: import("firebase/analytics").Analytics | null = null;
let analyticsConsentRequest = 0;

/** Load Firebase Analytics only after the user has opted in. */
export async function setFirebaseAnalyticsConsent(allowed: boolean): Promise<void> {
  const request = ++analyticsConsentRequest;
  if (!allowed) {
    if (analyticsInstance) {
      const { setAnalyticsCollectionEnabled } = await import("firebase/analytics");
      setAnalyticsCollectionEnabled(analyticsInstance, false);
    }
    return;
  }

  const analyticsSdk = await import("firebase/analytics");
  if (!(await analyticsSdk.isSupported())) return;
  // A later rejection must win if initialization/support checks are still pending.
  if (request !== analyticsConsentRequest) return;

  analyticsInstance ??= analyticsSdk.getAnalytics(app);
  analyticsSdk.setAnalyticsCollectionEnabled(analyticsInstance, request === analyticsConsentRequest);
}
