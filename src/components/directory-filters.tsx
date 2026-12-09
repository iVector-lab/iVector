"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { recordAnchor } from "@/data/records";
import { facetOptions, matchesFilters, type Facet, type FilterRecord, type Selection } from "./directory-filtering";
import styles from "./directory-filters.module.css";

const labels: Record<Facet, string> = { category: "Category", year: "Year", role: "Role", member: "Lab member" };

function updateMemberUrl(member: string, replace = false) {
  const url = new URL(location.href);
  if (member) url.searchParams.set("member", member);
  else url.searchParams.delete("member");
  if (url.href === location.href) return;
  if (replace) history.replaceState(null, "", url);
  else history.pushState(null, "", url);
}

export function DirectoryFilters({ records, facets, children, memberCount = false, members }: {
  records: readonly FilterRecord[];
  facets: readonly Facet[];
  children: ReactNode;
  memberCount?: boolean;
  members?: readonly { id: string; name: string }[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const lastSelect = useRef<HTMLSelectElement>(null);
  const id = useId();
  const [ready, setReady] = useState(false);
  const [selection, setSelection] = useState<Selection>({});
  const [anchorRequest, setAnchorRequest] = useState<{ fragment: string } | null>(null);
  const options = facets.map(facet => {
    const values = facetOptions(records, facet);
    const choices = facet === "member"
      ? (members ?? []).filter(member => values.includes(member.id))
        .toSorted((a, b) => a.name.localeCompare(b.name)).map(member => ({ value: member.id, label: member.name }))
      : values.map(value => ({ value, label: value }));
    return { facet, choices };
  }).filter(({ facet, choices }) => choices.length >= (facet === "member" ? 1 : 2));
  const count = records.filter(record => matchesFilters(record, selection)).length;
  const filtered = Object.values(selection).some(Boolean);
  const total = records.length;
  const countLabel = memberCount
    ? `${filtered ? `${count} of ` : ""}${total} ${total === 1 ? "member" : "members"}`
    : `${count} of ${total} records`;

  useEffect(() => {
    function restore() {
      if (members) {
        const member = new URLSearchParams(location.search).get("member");
        const valid = member && facetOptions(records, "member").includes(member);
        setSelection(previous => ({ ...previous, member: valid ? member : undefined }));
      }
      setAnchorRequest({ fragment: location.hash });
    }
    const frame = requestAnimationFrame(() => { restore(); setReady(true); });
    window.addEventListener("popstate", restore);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("popstate", restore); };
  }, [members, records]);

  useEffect(() => {
    const container = root.current;
    if (!container) return;
    for (const record of records) {
      const row = document.getElementById(recordAnchor(record.id));
      if (row && container.contains(row)) row.hidden = !matchesFilters(record, selection);
    }
    container.querySelectorAll<HTMLElement>("[data-record-group]").forEach(group => {
      group.hidden = !group.querySelector("[data-record]:not([hidden])");
    });
  }, [records, selection]);

  useEffect(() => {
    if (!ready || !anchorRequest?.fragment) return;
    const frame = requestAnimationFrame(() => {
      let anchor: string;
      try { anchor = decodeURIComponent(anchorRequest.fragment.slice(1)); } catch { return; }
      const target = document.getElementById(anchor);
      if (!target?.hasAttribute("data-record") || !root.current?.contains(target)) return;
      if (target.hidden) {
        if (members) updateMemberUrl("", true);
        setSelection({});
        return;
      }
      target.scrollIntoView();
      target.focus({ preventScroll: true });
      setAnchorRequest(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [anchorRequest, members, ready, selection]);

  useEffect(() => {
    const onHashChange = () => setAnchorRequest({ fragment: location.hash });
    function onLink(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = new URL(link.href);
      if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search && url.hash) setAnchorRequest({ fragment: url.hash });
    }
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onLink);
    return () => { window.removeEventListener("hashchange", onHashChange); document.removeEventListener("click", onLink); };
  }, []);

  return <div ref={root} className={styles.directory}>
    {ready && options.length > 0 && <div className={styles.filters} data-members={memberCount || undefined} role="group" aria-label="Directory filters">
      {options.map(({ facet, choices }) => <label key={facet} htmlFor={`${id}-${facet}`}>
        {labels[facet]}
        <select id={`${id}-${facet}`} value={selection[facet] || ""} onChange={event => {
          const { value } = event.currentTarget;
          lastSelect.current = event.currentTarget;
          if (facet === "member") updateMemberUrl(value);
          setSelection(previous => ({ ...previous, [facet]: value }));
        }}>
          <option value="">All {facet === "category" ? "categories" : facet === "member" ? "lab members" : `${facet}s`}</option>
          {choices.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>)}
      <p role="status">{countLabel}</p>
      {filtered && <button type="button" className="button button-secondary" onClick={() => {
        if (members) updateMemberUrl("");
        setSelection({});
        lastSelect.current?.focus();
      }}>Reset filters</button>}
    </div>}
    {ready && options.length > 0 && count === 0 && <p className={styles.empty}>No matching records.</p>}
    {children}
  </div>;
}
