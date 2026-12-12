/// <reference types="vite/client" />

interface Window {
  __QUOTE_PRO_FIREBASE_CONFIG__?: import("firebase/app").FirebaseOptions | null;
  __QUOTE_PRO_FIREBASE_MISSING__?: string[];
}
