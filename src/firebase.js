// Firebase initialization
// Fill config via environment variables prefixed with REACT_APP_
// Create a .env file in project root with your Firebase web app keys.

import { initializeApp } from 'firebase/app';
import { getAuth, browserLocalPersistence, setPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore'; // ADD


const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID, // Optional
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

setPersistence(auth, browserLocalPersistence)
  .catch((error) => {
    console.error("Error setting persistence:", error);
  });

let analytics = null;
(async () => {
  try {
    if (
      process.env.NODE_ENV === 'production' &&
      typeof window !== 'undefined' &&
      navigator.onLine &&
      firebaseConfig?.measurementId
    ) {
      const { isSupported, getAnalytics } = await import('firebase/analytics');
      if (await isSupported()) {
        analytics = getAnalytics(app);
      }
    }
  } catch {
    // Dev/offline/ad-block ortamlarında sessizce geç
  }
})();

export { app, analytics, auth, db };