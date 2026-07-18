import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  browserLocalPersistence,
  setPersistence,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import { getStorage } from 'firebase/storage';
import { isSupported as analyticsSupported, getAnalytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);
export const storage = getStorage(app);
export const googleProvider = new GoogleAuthProvider();

// Analytics needs browser support checks (fails under some ad-blockers, private
// browsing modes, etc.) so it's initialized lazily rather than at module load.
analyticsSupported().then((supported) => {
  if (supported && firebaseConfig.measurementId) getAnalytics(app);
});

// `browserLocalPersistence` keeps the session in this browser's IndexedDB so a
// returning user on the *same* device/browser stays signed in. Cross-device
// consistency (same account, different phone/laptop) comes from Firestore being
// the single source of truth for profile/family state, not from anything cached
// locally — every device re-reads the same docs after Google sign-in.
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.error('Failed to set auth persistence', err);
});
