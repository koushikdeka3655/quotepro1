import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { FirebaseError, getApp, getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import {
  ArrowUpRight,
  Building2,
  ChevronDown,
  FilePlus2,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Settings2,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import type { Auth } from "firebase/auth";
import RulesManager from "./RulesManager";

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim(),
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim(),
};

const missingConfig = Object.entries({
  VITE_FIREBASE_API_KEY: firebaseConfig.apiKey,
  VITE_FIREBASE_AUTH_DOMAIN: firebaseConfig.authDomain,
  VITE_FIREBASE_PROJECT_ID: firebaseConfig.projectId,
  VITE_FIREBASE_APP_ID: firebaseConfig.appId,
}).filter(([, value]) => !value).map(([name]) => name);
const cloudEnabled = missingConfig.length === 0;

if (typeof window !== "undefined") {
  window.__QUOTE_PRO_FIREBASE_CONFIG__ = cloudEnabled ? firebaseConfig : null;
  window.__QUOTE_PRO_FIREBASE_MISSING__ = missingConfig;
}

let firebaseAuth: Auth | null = null;
if (cloudEnabled) {
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  firebaseAuth = getAuth(app);
}

type AppView = "dashboard" | "generator" | "quotations" | "preview" | "customers" | "settings" | "rules";

const routeForView: Record<AppView, string> = {
  dashboard: "/dashboard",
  generator: "/create",
  quotations: "/quotations",
  preview: "/preview",
  customers: "/customers",
  settings: "/settings",
  rules: "/firebase-rules",
};

const viewForRoute: Record<string, AppView> = {
  "/dashboard": "dashboard",
  "/create": "generator",
  "/quotations": "quotations",
  "/preview": "preview",
  "/customers": "customers",
  "/settings": "settings",
  "/firebase-rules": "rules",
};

const navItems = [
  { to: "/dashboard", view: "dashboard" as const, label: "Dashboard", Icon: LayoutDashboard },
  { to: "/quotations", view: "quotations" as const, label: "Quotations", Icon: FileText },
  { to: "/customers", view: "customers" as const, label: "Customers", Icon: Users },
  { to: "/settings", view: "settings" as const, label: "Formats & sync", Icon: Settings2 },
  { to: "/firebase-rules", view: "rules" as const, label: "Firebase rules", Icon: ShieldCheck },
];

const routeTitles: Record<AppView, { title: string; eyebrow: string }> = {
  dashboard: { title: "Dashboard", eyebrow: "Your business at a glance" },
  generator: { title: "Create quotation", eyebrow: "Build a polished proposal" },
  quotations: { title: "Quotations", eyebrow: "Manage every proposal in one place" },
  preview: { title: "Document preview", eyebrow: "Review, print, and share" },
  customers: { title: "Customers", eyebrow: "Keep client details close at hand" },
  settings: { title: "Formats & sync", eyebrow: "Customize documents and data" },
  rules: { title: "Firebase rules", eyebrow: "Manage Firestore security" },
};

type LegacyWindow = Window & {
  switchView?: (view: AppView) => void;
  openNewQuotation?: () => void;
};

function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!firebaseAuth) return;
    setError("");
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
    } catch (err) {
      const code = err instanceof FirebaseError ? err.code : "";
      if (code === "auth/configuration-not-found" || code === "auth/operation-not-allowed") {
        setError("Enable Email/Password in Firebase Authentication for " + firebaseConfig.projectId + " and create a sign-in account.");
      } else if (code === "auth/invalid-api-key" || code.startsWith("auth/api-key-not-valid")) {
        setError("Check the Firebase web API key in the deployment settings and redeploy.");
      } else if (code === "auth/network-request-failed") {
        setError("Couldn’t reach Firebase. Check your connection and try again.");
      } else {
        setError("We couldn’t sign you in. Check your email and password, then try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="sign-in-title">
        <div className="brand-mark auth-mark"><FileText size={22} strokeWidth={2.3} /></div>
        <p className="auth-kicker">QUOTE MANAGEMENT</p>
        <h1 id="sign-in-title">Welcome back</h1>
        <p className="auth-copy">Sign in to open your secure QuotePro workspace.</p>
        <form onSubmit={submit} className="auth-form">
          <label htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button type="submit" className="primary-button sign-in-button" disabled={submitting}>
            {submitting ? <LoaderCircle className="spin" size={18} /> : <span>Sign in to QuotePro</span>}
            {!submitting && <ArrowUpRight size={17} />}
          </button>
        </form>
        <p className="auth-footnote">Access is managed by your workspace administrator.</p>
      </section>
    </main>
  );
}

function LoadingScreen() {
  return (
    <main className="auth-page" aria-label="Loading QuotePro">
      <div className="loading-card"><LoaderCircle size={24} className="spin" /><span>Opening your workspace…</span></div>
    </main>
  );
}

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [frameReady, setFrameReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState(cloudEnabled ? "Connecting…" : "Local mode");
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!cloudEnabled);
  const view = viewForRoute[location.pathname] ?? "dashboard";
  const page = routeTitles[view];
  const initials = useMemo(() => {
    const name = authUser?.displayName || authUser?.email || "QuotePro";
    return name.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "QP";
  }, [authUser]);

  useEffect(() => {
    if (!firebaseAuth) return;
    return onAuthStateChanged(firebaseAuth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
  }, []);

  const navigateToView = useCallback((nextView: AppView) => {
    setMobileNavOpen(false);
    const nextPath = routeForView[nextView];
    if (location.pathname === nextPath && nextView === "generator") {
      frameRef.current?.contentWindow && (frameRef.current.contentWindow as LegacyWindow).openNewQuotation?.();
      return;
    }
    navigate(nextPath);
  }, [location.pathname, navigate]);

  useEffect(() => {
    if (!frameReady || view === "rules") return;
    const child = frameRef.current?.contentWindow as LegacyWindow | null;
    if (!child) return;
    if (view === "generator") {
      // Edit already opened and populated the form before requesting /create.
      if (!child.document.getElementById("view-generator")?.classList.contains("active")) {
        child.openNewQuotation?.();
      }
    } else {
      child.switchView?.(view);
    }
  }, [frameReady, location.pathname, view]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      if (window.location.pathname === "/firebase-rules") return;
      if (event.data?.source !== "quotepro-legacy") return;
      if (event.data.type === "sync" && cloudEnabled) {
        const state = event.data.state;
        setSyncStatus(state === "ok" ? "Cloud sync" : state === "syncing" ? "Syncing…" : "Sync error");
        return;
      }
      if (event.data.type !== "view") return;
      const nextPath = routeForView[event.data.view as AppView];
      if (nextPath && nextPath !== window.location.pathname) navigate(nextPath);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  if (!authReady) return <LoadingScreen />;
  if (cloudEnabled && !authUser) return <SignInScreen />;

  return (
    <div className="app-shell">
      {mobileNavOpen && <button className="nav-backdrop" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} />}
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-brand flex items-center">
          <div className="brand-mark"><FileText size={19} strokeWidth={2.4} /></div>
          <div className="brand-copy"><strong>QuotePro</strong><span>Business workspace</span></div>
          <button className="icon-button sidebar-close" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}><X size={19} /></button>
        </div>

        <div className="workspace-label"><span>WORKSPACE</span><ChevronDown size={14} /></div>
        <div className="nav-list grid">
          {navItems.slice(0, 1).map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `nav-item ${isActive ? "nav-item-active" : ""}`}>
              <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
            </NavLink>
          ))}
          <button type="button" onClick={() => navigateToView("generator")} className={`nav-item ${view === "generator" ? "nav-item-active" : ""}`} aria-current={view === "generator" ? "page" : undefined}>
            <FilePlus2 size={18} strokeWidth={1.9} /><span>Create quotation</span><span className="nav-add">+</span>
          </button>
          {navItems.slice(1).map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} onClick={() => setMobileNavOpen(false)} className={({ isActive }) => `nav-item ${isActive ? "nav-item-active" : ""}`}>
              <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
            </NavLink>
          ))}
        </div>

        <div className="sidebar-spacer" />
        <div className="sidebar-tip">
          <div className="tip-icon"><Building2 size={17} /></div>
          <strong>Ready for your next quote?</strong>
          <p>Bring your products, pricing, and terms together in a few steps.</p>
          <button type="button" onClick={() => navigateToView("generator")}>Create a quote <ArrowUpRight size={14} /></button>
        </div>
        <div className="sidebar-footer"><span className="online-dot" />{cloudEnabled ? "Secure cloud workspace" : "Saved on this device"}</div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-heading">
            <button type="button" className="icon-button mobile-menu" aria-label="Open navigation" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(true)}><Menu size={20} /></button>
            <div><p className="page-eyebrow">{page.eyebrow}</p><h1>{page.title}</h1></div>
          </div>
          <div className="topbar-actions">
            <span className={`sync-chip ${syncStatus === "Cloud sync" ? "sync-chip-cloud" : "sync-chip-local"}`}><span className="sync-chip-dot" />{syncStatus}</span>
            <button type="button" className="primary-button top-create" onClick={() => navigateToView("generator")}><FilePlus2 size={16} /> <span>New quote</span></button>
            {cloudEnabled && authUser && <>
              <div className="avatar" title={authUser.email || "Signed in"}>{initials}</div>
              <button type="button" className="icon-button logout-button" onClick={() => firebaseAuth && signOut(firebaseAuth)} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
            </>}
          </div>
        </header>

        {view === "rules" && <RulesManager config={firebaseConfig} />}
        <section className="workspace-frame" style={view === "rules" ? { display: "none" } : undefined} aria-label={`${page.title} workspace`}>
          {!frameReady && <div className="frame-loading" role="status"><LoaderCircle size={22} className="spin" /><span>Loading your workspace…</span></div>}
          <iframe
            ref={frameRef}
            className="legacy-frame"
            src="/legacy-app.html"
            title="QuotePro quotation workspace"
            onLoad={() => setFrameReady(true)}
          />
        </section>
      </main>
    </div>
  );
}

export default function App() {
  return <AppShell />;
}
