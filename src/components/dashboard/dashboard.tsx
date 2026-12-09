"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sitePath } from "@/data/site";
import type { CmsAsset, CmsEntry, CmsKind } from "../../../cms/model";
import GameScores from "./game-scores";
import Editor, { entryLabel, sectionLabels } from "./editor";
import { Feedback } from "./feedback";
import styles from "./dashboard.module.css";

const authUrl = process.env.NEXT_PUBLIC_CMS_AUTH_URL;
const apiUrl = process.env.NEXT_PUBLIC_CMS_API_URL;
const accountEmail = "611521418@gms.ndhu.edu.tw";
type FeedbackLocation = "account" | "save" | "danger";
type AuthClient = import("@neon/neon-js/auth").VanillaBetterAuthClient;
let authPromise: Promise<AuthClient> | undefined;

function confirmDiscard() {
  return window.confirm("Discard unsaved changes?");
}

function auth() {
  if (!authUrl) throw new Error("Staff authentication is not configured.");
  return authPromise ??= Promise.all([import("@neon/neon-js/auth"), import("@neon/neon-js/auth/vanilla/adapters")]).then(([sdk, adapters]) => sdk.createAuthClient(authUrl, {
    adapter: adapters.BetterAuthVanillaAdapter({ fetchOptions: { credentials: "include" } }),
  }));
}

function blankEntry(kind: CmsKind, order: number): CmsEntry {
  return { id: kind === "home" || kind === "about" ? kind : crypto.randomUUID(), kind, order, revision: 0, publishedOrder: null, draft: {}, published: null, sourceNote: "", updatedAt: "" };
}

export default function Dashboard() {
  const configured = Boolean(authUrl && apiUrl);
  const [checking, setChecking] = useState(configured);
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState("iVector");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [entries, setEntries] = useState<CmsEntry[]>([]);
  const [assets, setAssets] = useState<CmsAsset[]>([]);
  const [supportsAlternateName, setSupportsAlternateName] = useState(false);
  const [section, setSection] = useState<CmsKind>("home");
  const [value, setValue] = useState<CmsEntry | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [feedbackLocation, setFeedbackLocation] = useState<FeedbackLocation>("account");
  const activeRequest = useRef(false);
  const mounted = useRef(true);
  const selectedOnce = useRef(false);

  const request = useCallback(async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
    const client = await auth();
    const session = await client.getSession();
    const token = session.data?.session?.token;
    if (session.error || !token) {
      setAuthenticated(false);
      const message = "Your session expired. Sign in again. Unsaved changes remain in this tab.";
      setError(message);
      throw new Error(message);
    }
    const headers = new Headers(options.headers);
    headers.set("Authorization", `Bearer ${token}`);
    if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
    const response = await fetch(`${apiUrl!.replace(/\/$/, "")}${path}`, { ...options, headers, cache: "no-store", credentials: "omit" });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      const message = response.status === 401 ? "Your session expired. Sign in again. Unsaved changes remain in this tab." : response.status === 403 ? "This account does not have dashboard access." : result?.error || "The request failed. Your unsaved changes remain available.";
      if (response.status === 401 || response.status === 403) { setAuthenticated(false); setError(message); }
      throw new Error(message);
    }
    return result as T;
  }, []);

  const loadEntries = useCallback(async () => {
    const result = await request<{ entries: CmsEntry[]; assets: CmsAsset[]; supportsAlternateName?: boolean }>("/entries");
    const ordered = [...result.entries].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
    if (mounted.current) {
      setEntries(ordered);
      setAssets(result.assets);
      setSupportsAlternateName(result.supportsAlternateName === true);
    }
    return ordered;
  }, [request]);

  const load = useCallback(async () => {
    const ordered = await loadEntries();
    if (!mounted.current) return;
    setAuthenticated(true);
    if (!selectedOnce.current) {
      const home = ordered.find(entry => entry.kind === "home") ?? null;
      setValue(home); setEditingId(home?.id ?? null); setSection("home");
      selectedOnce.current = true;
    }
  }, [loadEntries]);

  useEffect(() => {
    mounted.current = true;
    if (!configured) return;
    async function initialize() {
      try {
        const client = await auth();
        const params = new URLSearchParams(window.location.search);
        if (params.get("token")) { if (mounted.current) setResetToken(params.get("token")!); return; }
        if (params.get("error")) throw new Error("The recovery link is invalid or expired. Request another email.");
        const session = await client.getSession();
        if (session.error) throw new Error("Sign-in service could not be reached. Try signing in again.");
        if (session.data?.session) await load();
      } catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : "Staff sign-in is unavailable."); }
      finally { if (mounted.current) setChecking(false); }
    }
    void initialize();
    return () => { mounted.current = false; };
  }, [configured, load]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    function guardLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const destination = new URL(link.href);
      if (destination.origin !== location.origin || destination.pathname === location.pathname) return;
      if (!confirmDiscard()) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guardLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guardLink, true);
    };
  }, [dirty]);

  useEffect(() => {
    if (authenticated) document.getElementById("dashboard-account")?.focus();
  }, [authenticated]);

  function mayDiscard() { return !dirty || confirmDiscard(); }
  function focusEditorOnPhone() {
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    requestAnimationFrame(() => document.getElementById("editor-heading")?.focus());
  }
  function select(entry: CmsEntry | null, nextSection = section) {
    if (!mayDiscard()) return false;
    setSection(nextSection); setValue(entry ? structuredClone(entry) : null); setEditingId(entry?.id ?? null); setDirty(false); setMessage(""); setError("");
    return true;
  }
  function change(entry: CmsEntry) { setValue(entry); setDirty(true); }
  function accept(entry: CmsEntry) {
    setEntries(previous => [...previous.filter(current => current.id !== entry.id), entry].sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)));
    setValue(structuredClone(entry)); setEditingId(entry.id); setDirty(false);
  }

  async function run(action: () => Promise<void>, location: FeedbackLocation = "account") {
    if (activeRequest.current) return;
    activeRequest.current = true;
    setFeedbackLocation(location);
    setBusy(true); setError(""); setMessage("");
    try { await action(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "The request failed. Try again."); }
    finally { activeRequest.current = false; setBusy(false); }
  }

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      if (username !== "iVector") throw new Error("Sign-in failed. Check your username and password.");
      const result = await (await auth()).signIn.email({ email: accountEmail, password });
      setPassword("");
      if (result.error) throw new Error("Sign-in failed. Check your username and password.");
      await load();
    });
  }

  async function save() {
    if (!value) return;
    await run(async () => {
      const result = await request<{ entry: CmsEntry }>(editingId ? `/entries/${encodeURIComponent(editingId)}` : "/entries", {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify({ id: value.id, kind: value.kind, order: value.order, draft: value.draft, revision: value.revision }),
      });
      accept(result.entry); setMessage("Draft saved. The published version is unchanged.");
    }, "save");
  }

  async function act(action: "publish" | "unpublish" | "delete") {
    if (!value || !editingId || activeRequest.current) return;
    const savedRecord = entries.find(entry => entry.id === editingId) ?? value;
    const deletionLabel = savedRecord.kind === "person" ? "Member" : savedRecord.published ? "Record" : "Draft";
    const prompt = action === "publish" ? "Publish this saved draft for the next website build?"
      : action === "unpublish" ? "Remove this record from the next website build?"
      : `Permanently delete ${entryLabel(savedRecord)}? This also removes links to it from drafts and published records.${dirty ? " Your unsaved edits to this record will be discarded." : ""}`;
    if (!window.confirm(prompt)) return;
    await run(async () => {
      const result = await request<{ entry: CmsEntry }>(`/entries/${encodeURIComponent(editingId)}${action === "delete" ? "" : `/${action}`}`, { method: action === "delete" ? "DELETE" : "POST", body: JSON.stringify({ revision: value.revision, unlink: action === "delete" ? true : undefined }) });
      if (action === "delete") {
        setEntries(previous => previous.filter(entry => entry.id !== editingId));
        setValue(null); setEditingId(null); setDirty(false);
        try {
          const deletedIndex = entries.filter(entry => entry.kind === section).findIndex(entry => entry.id === editingId);
          const refreshed = await loadEntries();
          const sectionRecords = refreshed.filter(entry => entry.kind === section);
          const selected = sectionRecords[deletedIndex] ?? sectionRecords.at(-1) ?? null;
          setValue(selected); setEditingId(selected?.id ?? null);
        } catch {
          setEntries([]);
          throw new Error(`${deletionLabel} deleted. Reload the dashboard to see the updated records.`);
        }
        setMessage(`${deletionLabel} deleted.${savedRecord.published ? " The website will update after its next build and deployment." : ""}`);
      } else { accept(result.entry); setMessage(action === "publish" ? "Published for the next website build. The current website has not changed." : "Unpublished for the next website build."); }
    }, action === "publish" ? "save" : "danger");
  }

  function reload() {
    if (!mayDiscard()) return;
    void run(async () => {
      const records = await loadEntries();
      const record = records.find(entry => entry.id === editingId);
      setValue(record ?? null);
      setEditingId(record?.id ?? null);
      setDirty(false);
      setMessage(record ? "Saved draft reloaded." : "This record is no longer available.");
    }, "save");
  }

  const getImageUrl = useCallback(async (id: string) => (await request<{ url: string }>(`/assets/${encodeURIComponent(id)}/url`)).url, [request]);

  async function upload(file: File) {
    if (activeRequest.current) throw new Error("Wait for the current request before uploading.");
    activeRequest.current = true;
    setBusy(true); setError(""); setMessage("");
    try {
      const form = new FormData(); form.set("file", file);
      const result = await request<{ asset: CmsAsset }>("/assets", { method: "POST", body: form });
      setAssets(previous => [...previous.filter(asset => asset.id !== result.asset.id), result.asset]);
      return result.asset;
    } finally { activeRequest.current = false; setBusy(false); }
  }

  const feedback = <Feedback error={error} message={message} />;
  return <>
    {(!authenticated || feedbackLocation === "account") && feedback}
    {checking ? <p role="status">Checking staff session…</p> : !authenticated ? <section className={styles.login} aria-labelledby="sign-in-heading">
      <h2 id="sign-in-heading">{resetToken ? "Set a new password" : "Staff sign-in"}</h2>
      {!configured && <p className={styles.status}>Staff sign-in is not connected yet. Complete Neon activation to enable editing.</p>}
      <form className={styles.form} onSubmit={resetToken ? event => {
        event.preventDefault();
        void run(async () => {
          if (password !== confirmation) throw new Error("The passwords do not match.");
          const result = await (await auth()).resetPassword({ newPassword: password, token: resetToken });
          if (result.error) throw new Error("The password could not be reset. Request a new recovery email.");
          setResetToken(""); setPassword(""); setConfirmation(""); window.history.replaceState(null, "", sitePath("/dashboard/"));
          setMessage("Password updated. Sign in with your new password.");
        });
      } : signIn}>
        {!resetToken && <label className={styles.field}>Username<input name="username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required disabled={!configured || busy} autoCapitalize="none" spellCheck={false} /></label>}
        <label className={styles.field}>{resetToken ? "New password" : "Password"}<input aria-label={resetToken ? "New password" : "Password"} aria-describedby={resetToken ? "cms-password-help" : undefined} name="password" type="password" autoComplete={resetToken ? "new-password" : "current-password"} value={password} onChange={event => setPassword(event.target.value)} required minLength={resetToken ? 12 : undefined} disabled={!configured || busy} />{resetToken && <small id="cms-password-help">Use at least 12 characters.</small>}</label>
        {resetToken && <label className={styles.field}>Confirm new password<input name="passwordConfirmation" type="password" autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required minLength={12} disabled={!configured || busy} /></label>}
        <div className={styles.actions}><button className="button" type="submit" disabled={!configured || busy}>{busy ? "Working…" : resetToken ? "Set password" : "Sign in"}</button></div>
      </form>
      <button type="button" className={styles.textButton} disabled={!configured || busy} onClick={() => void run(async () => {
        const result = await (await auth()).requestPasswordReset({ email: accountEmail, redirectTo: new URL(sitePath("/dashboard/"), window.location.origin).href });
        if (result.error) throw new Error("The recovery email could not be requested. Try again.");
        setMessage("Recovery email requested. Check the account mailbox.");
      })}>Send recovery email</button>
    </section> : <>
      <div className={styles.toolbar}><p id="dashboard-account" tabIndex={-1}>Signed in as <strong>iVector</strong></p><button className="button button-secondary" type="button" disabled={busy} onClick={() => {
        if (!mayDiscard()) return;
        void run(async () => {
          const result = await (await auth()).signOut();
          if (result.error) throw new Error("Sign-out failed. Try again.");
          setAuthenticated(false); setEntries([]); setAssets([]); setValue(null); setEditingId(null); setDirty(false); selectedOnce.current = false; setPassword(""); setMessage("Signed out.");
        });
      }}>Sign out</button></div>
      <nav className={styles.tabs} aria-label="Content sections">{(Object.entries(sectionLabels) as [CmsKind, string][]).map(([kind, label]) => <button key={kind} type="button" aria-current={section === kind ? "true" : undefined} disabled={busy} onClick={() => select(entries.find(entry => entry.kind === kind) ?? null, kind)}>{label}</button>)}</nav>
      <div className={styles.layout}>
        <aside className={styles.directory} aria-label={`${sectionLabels[section]} records`}>
          {(!["home", "about"].includes(section) || !entries.some(entry => entry.kind === section)) && <button className="button button-secondary" type="button" disabled={busy} onClick={() => {
            if (!mayDiscard()) return;
            setValue(blankEntry(section, Math.max(0, ...entries.map(entry => entry.order)) + 1));
            setEditingId(null); setDirty(false); setError(""); setMessage("");
            focusEditorOnPhone();
          }}>Add record</button>}
          <ul className={styles.records}>{entries.filter(entry => entry.kind === section).map(entry => <li key={entry.id}><button type="button" aria-current={editingId === entry.id ? "true" : undefined} disabled={busy} onClick={() => {
            if (select(entry)) focusEditorOnPhone();
          }}><span>{entryLabel(entry)}</span><small>{entry.published ? "Published" : "Draft"}</small></button></li>)}</ul>
          {!entries.some(entry => entry.kind === section) && <p className={styles.hint}>No records in this section.</p>}
        </aside>
        {value ? <Editor key={`${section}-${editingId ?? "new"}`} value={value} entries={entries} assets={assets}
          supportsAlternateName={supportsAlternateName} dirty={dirty} busy={busy} saved={editingId !== null}
          saveFeedback={feedbackLocation === "save" ? feedback : null} dangerFeedback={feedbackLocation === "danger" ? feedback : null}
          onChange={change} onSave={() => void save()} onAction={action => void act(action)} onUpload={upload}
          getImageUrl={getImageUrl} onReload={reload} /> : <div>
            {feedbackLocation !== "account" && feedback}
            <p className={styles.hint}>Select a record or add one to start editing.</p>
          </div>}
      </div>
      <GameScores token={async () => { const session = await (await auth()).getSession(); const token = session.data?.session?.token; if (!token) throw new Error("Sign in again."); return token; }} />
    </>}
  </>;
}
