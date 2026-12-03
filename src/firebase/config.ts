/**
 * Firebase Web SDK configuration scaffold.
 *
 * When you are ready to connect Firebase:
 * 1. Install the SDK: `npm install firebase`
 * 2. Populate the VITE_FIREBASE_* variables in your environment / .env file.
 * 3. Initialize `initializeApp(firebaseConfig)`, `getAuth(app)`, and
 *    `getFirestore(app, firebaseConfig.databaseId || undefined)` here.
 */

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  databaseId?: string;
}

export const firebaseConfig: FirebaseClientConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
  databaseId: import.meta.env.VITE_FIREBASE_DATABASE_ID || undefined,
};

/**
 * Returns true once required Firebase project environment variables are provided.
 */
export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.authDomain &&
      firebaseConfig.projectId &&
      firebaseConfig.appId
  );
}
