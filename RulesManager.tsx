import { useRef, useState } from "react";
import { getApps, initializeApp, type FirebaseOptions } from "firebase/app";
import {
  browserPopupRedirectResolver, GoogleAuthProvider, inMemoryPersistence,
  initializeAuth, signInWithPopup, signOut, type Auth,
} from "firebase/auth";
import { ShieldCheck } from "lucide-react";

type RulesFile = { name: string; content: string };
type Release = { name: string; rulesetName: string; updateTime?: string };
type Ruleset = { name: string; source: { files: RulesFile[] } };
const api = "https://firebaserules.googleapis.com/v1";

async function rulesRequest<T>(token: string, path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`${api}/${path}`, {
    method,
    credentials: "omit",
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) throw new Error("Google session expired. Disconnect and connect again.");
    if (response.status === 403) throw new Error("This Google account needs Firebase Rules permissions for this project. Check its IAM access and reconnect.");
    throw new Error(data.error?.message || `Firebase returned HTTP ${response.status}.`);
  }
  return data as T;
}

function rulesAuth(config: FirebaseOptions): Auth {
  const name = "quotepro-rules-manager";
  const app = getApps().find((entry) => entry.name === name) ?? initializeApp(config, name);
  // Keep the separate Google session in memory and leave the workspace sign-in untouched.
  try {
    return initializeAuth(app, { persistence: inMemoryPersistence, popupRedirectResolver: browserPopupRedirectResolver });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "auth/already-initialized") {
      // initializeAuth returns the existing instance when dependencies match.
      throw new Error("Google connection could not be initialized. Reload the page and try again.");
    }
    throw error;
  }
}

export default function RulesManager({ config }: { config: FirebaseOptions }) {
  const project = config.projectId ?? "";
  const releasePath = `projects/${project}/releases/cloud.firestore`;
  const tokenRef = useRef("");
  const authRef = useRef<Auth | null>(null);
  const validatedRef = useRef<{ content: string; name: string } | null>(null);
  const [release, setRelease] = useState<Release | null>(null);
  const [fileName, setFileName] = useState("firestore.rules");
  const [original, setOriginal] = useState("");
  const [content, setContent] = useState("");
  const [previous, setPrevious] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const connected = Boolean(release);
  const changed = content !== original;

  async function load(token: string) {
    const active = await rulesRequest<Release>(token, releasePath);
    if (!active.rulesetName.startsWith(`projects/${project}/rulesets/`)) throw new Error("Unexpected Firebase ruleset location.");
    const ruleset = await rulesRequest<Ruleset>(token, active.rulesetName);
    if (ruleset.source.files.length !== 1) throw new Error("This editor supports a single Firestore rules file. Use the Firebase console for multi-file rulesets.");
    const file = ruleset.source.files[0];
    setFileName(file.name);
    setOriginal(file.content);
    setContent(file.content);
    setRelease(active);
    setReviewed(false);
    validatedRef.current = null;
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setFailed(false);
    setMessage("");
    try { await action(); }
    catch (error) {
      setFailed(true);
      const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
      setMessage(code === "auth/unauthorized-domain" ? "This website must be added to Firebase Authentication authorized domains." :
        code === "auth/popup-blocked" ? "Allow pop-ups for this site and try again." :
        error instanceof Error ? error.message : "The Firebase request failed.");
    } finally { setBusy(false); }
  }

  function connect() {
    void run(async () => {
      if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)) throw new Error("Firebase project is not configured.");
      const auth = authRef.current ??= rulesAuth(config);
      const provider = new GoogleAuthProvider();
      provider.addScope("https://www.googleapis.com/auth/firebase");
      provider.setCustomParameters({ prompt: "select_account" });
      const result = await signInWithPopup(auth, provider);
      const token = GoogleAuthProvider.credentialFromResult(result)?.accessToken;
      await signOut(auth);
      if (!token) throw new Error("Google did not return an access token. Connect again and grant Firebase access.");
      tokenRef.current = token;
      try { await load(token); }
      catch (error) { tokenRef.current = ""; throw error; }
      setMessage("Published Firestore rules loaded.");
    });
  }

  function disconnect() {
    tokenRef.current = "";
    validatedRef.current = null;
    setRelease(null); setOriginal(""); setContent(""); setPrevious("");
    setReviewed(false); setMessage("Disconnected from Google."); setFailed(false);
  }

  async function validate(): Promise<string> {
    if (validatedRef.current?.content === content) return validatedRef.current.name;
    const created = await rulesRequest<Ruleset>(tokenRef.current, `projects/${project}/rulesets`, "POST", {
      source: { files: [{ name: fileName, content }] },
    });
    validatedRef.current = { content, name: created.name };
    return created.name;
  }

  function publish() {
    void run(async () => {
      if (!release || !reviewed || !changed) return;
      const current = await rulesRequest<Release>(tokenRef.current, releasePath);
      if (current.rulesetName !== release.rulesetName) throw new Error("Rules changed in Firebase since you loaded them. Copy your draft, then reload the latest rules before publishing.");
      const name = await validate();
      // Check again after compilation to reduce the chance of overwriting a newer release.
      const latest = await rulesRequest<Release>(tokenRef.current, releasePath);
      if (latest.rulesetName !== release.rulesetName) throw new Error("Rules changed during validation. Copy your draft and reload the latest rules.");
      const updated = await rulesRequest<Release>(tokenRef.current, releasePath, "PATCH", {
        release: { name: releasePath, rulesetName: name },
      });
      setPrevious(original);
      setOriginal(content);
      setRelease(updated);
      setReviewed(false);
      validatedRef.current = null;
      setMessage("Rules published to Firestore. Allow a few minutes for propagation across the website.");
    });
  }

  return (
    <section className="rules-panel" aria-label="Firebase rules manager">
      <div className="rules-heading"><span className="brand-mark"><ShieldCheck size={21} /></span><div>
        <h2>Firestore security rules</h2><p>Project {project || "not configured"} · Default database</p>
      </div></div>
      <p>Connect a Google account with Firebase Rules permissions to load and publish the live rules used by QuotePro.</p>
      {!connected ? <button className="primary-button" disabled={busy || !project} onClick={connect}>{busy ? "Connecting…" : "Connect Google account"}</button> : <>
        <div className="rules-actions">
          <button className="rules-secondary" disabled={busy || changed} onClick={() => void run(async () => { await load(tokenRef.current); setMessage("Latest published rules loaded."); })}>Reload live rules</button>
          {changed && <button className="rules-secondary" disabled={busy} onClick={() => {
            if (window.confirm("Discard the current draft?")) { setContent(original); setReviewed(false); validatedRef.current = null; setMessage("Draft discarded. You can now reload live rules."); setFailed(false); }
          }}>Discard draft</button>}
          <button className="rules-secondary" disabled={busy} onClick={disconnect}>Disconnect</button>
        </div>
        <label className="rules-label" htmlFor="rules-source">{fileName}</label>
        <textarea id="rules-source" className="rules-source" spellCheck={false} value={content} disabled={busy} onChange={(event) => {
          setContent(event.target.value); setReviewed(false); validatedRef.current = null;
        }} />
        {previous && <button className="rules-secondary" disabled={busy} onClick={() => { setContent(previous); setReviewed(false); validatedRef.current = null; setMessage("Previous rules restored to the editor. Review and publish to apply."); setFailed(false); }}>Restore previous draft</button>}
        <label className="rules-review"><input type="checkbox" checked={reviewed} disabled={busy || !changed} onChange={(event) => setReviewed(event.target.checked)} /> I reviewed the changes and understand they affect access to all data in this Firestore database.</label>
        <div className="rules-actions">
          <button className="rules-secondary" disabled={busy || !changed || !content.trim()} onClick={() => void run(async () => { await validate(); setMessage("Rules validated. They have not been published."); })}>Validate rules</button>
          <button className="primary-button" disabled={busy || !changed || !reviewed || !content.trim()} onClick={publish}>Publish rules</button>
        </div>
      </>}
      {message && <p className={failed ? "form-error" : "rules-message"} role={failed ? "alert" : "status"}>{message}</p>}
      <p className="rules-note">Publishing changes the database security policy for every app using it. Firebase enforces the policy on requests. Google access is kept only in this page’s memory.</p>
    </section>
  );
}
