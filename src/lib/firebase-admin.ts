import { initializeApp, getApps, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const projectId =
  firebaseConfig.projectId ||
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
  undefined;

const globalForAdmin = globalThis as unknown as {
  __loboAdminApp?: App;
  __loboAdminAuth?: Auth;
};

function getAdminApp(): App {
  if (globalForAdmin.__loboAdminApp) return globalForAdmin.__loboAdminApp;
  const existing = getApps();
  const app =
    existing.length > 0
      ? existing[0]
      : initializeApp(projectId ? { projectId } : undefined);
  globalForAdmin.__loboAdminApp = app;
  return app;
}

export function getAdminAuth(): Auth {
  if (!globalForAdmin.__loboAdminAuth) {
    globalForAdmin.__loboAdminAuth = getAuth(getAdminApp());
  }
  return globalForAdmin.__loboAdminAuth;
}
