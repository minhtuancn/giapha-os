"use client";

import { apiClient } from "@/utils/api/client";
import { toPlain } from "@/utils/plain";
import {
  ArrowsIn,
  CheckCircle,
  CircleNotch,
  CopySimple,
  Link as LinkIcon,
  MagnifyingGlass,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { readableError } from "@/utils/readableError";

/* ---------- types ---------- */
interface FamilyInfo {
  id: string;
  name: string;
  slug: string;
}

interface PersonBrief {
  id: string;
  full_name: string;
}

interface FederationLink {
  id: string;
  source_family_id: string;
  target_family_id: string;
  source_person_id: string;
  target_person_id: string;
  connection_type: string;
  invite_code: string;
  /** Made by the open family. */
  outgoing?: boolean;
  status: string;
  created_at: string;
  source_family: FamilyInfo;
  target_family: FamilyInfo;
  source_person: PersonBrief;
  target_person: PersonBrief;
}

interface Person {
  id: string;
  full_name: string;
  birth_year: number | null;
  generation: number | null;
}

const CONNECTION_TYPES = ["marriage", "parent_child", "blood_relative"] as const;

function PersonSelector({ containerRef, ...props }: {
  persons: Person[];
  search: string;
  setSearch: (v: string) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
  selected: Person | null;
  onSelect: (id: string) => void;
  placeholder: string;
}) {
  const t = useTranslations("dashboardWorkflow.familyLinks");
  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => props.setOpen(!props.open)}
        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-sm text-left text-stone-700 dark:text-stone-200 hover:border-teal-400 transition-all outline-none"
      >
        <MagnifyingGlass weight="duotone" className="size-4 text-stone-500 dark:text-stone-400 shrink-0" />
        <span className="min-w-0 flex-1 truncate">
          {props.selected?.full_name ?? props.placeholder}
        </span>
        <span className="text-xs text-stone-500 dark:text-stone-400">
          {props.open ? "▲" : "▼"}
        </span>
      </button>

      {props.open && (
        <div className="absolute z-20 mt-1 w-full bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl shadow-lg max-h-60 overflow-hidden flex flex-col">
          <div className="p-2 border-b border-stone-100 dark:border-stone-700">
            <div className="relative">
              <MagnifyingGlass
                weight="duotone"
                className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-stone-500 dark:text-stone-400"
              />
              <input
                autoFocus
                value={props.search}
                onChange={(e) => props.setSearch(e.target.value)}
                placeholder={props.placeholder}
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-stone-50 dark:bg-stone-700 border border-stone-200 dark:border-stone-600 text-sm outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              {props.search && (
                <button
                  type="button"
                  onClick={() => props.setSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 dark:text-stone-400"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-y-auto flex-1">
            {props.persons.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-stone-500 dark:text-stone-400">
                {t("noLinks")}
              </p>
            ) : (
              props.persons.map((p) => {
                const isActive = props.selected?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      props.onSelect(p.id);
                      props.setOpen(false);
                      props.setSearch("");
                    }}
                    className={`w-full text-left px-3 py-2.5 text-sm flex items-center gap-2 transition-colors ${
                      isActive
                        ? "bg-amber-50 text-amber-700 font-medium dark:bg-amber-900/30 dark:text-amber-300"
                        : "text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-700"
                    }`}
                  >
                    <span className="min-w-0 truncate flex-1">{p.full_name}</span>
                    {p.birth_year && (
                      <span className="text-xs text-stone-500 dark:text-stone-400 shrink-0">
                        ({p.birth_year})
                      </span>
                    )}
                    {isActive && (
                      <CheckCircle weight="fill" className="size-4 text-amber-500 shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- component ---------- */
export default function FamilyLinksSettings() {
  const t = useTranslations("dashboardWorkflow.familyLinks");
  const tCommon = useTranslations("common");

  // data
  const [links, setLinks] = useState<FederationLink[]>([]);
  const [persons, setPersons] = useState<Person[]>([]);
  const [loadingLinks, setLoadingLinks] = useState(true);

  // create invite state
  const [showCreate, setShowCreate] = useState(false);
  const [createSourcePerson, setCreateSourcePerson] = useState("");
  const [createConnType, setCreateConnType] =
    useState<"marriage" | "parent_child" | "blood_relative">("marriage");
  const [creating, setCreating] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // accept invite state
  const [showAccept, setShowAccept] = useState(false);
  const [acceptCode, setAcceptCode] = useState("");
  const [acceptPerson, setAcceptPerson] = useState("");
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [acceptSuccess, setAcceptSuccess] = useState(false);

  // delete
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // person search for create form
  const [personSearch, setPersonSearch] = useState("");
  const [personOpen, setPersonOpen] = useState(false);
  const personRef = useRef<HTMLDivElement>(null);

  // persons for accept form
  const [acceptPersonSearch, setAcceptPersonSearch] = useState("");
  const [acceptPersonOpen, setAcceptPersonOpen] = useState(false);
  const acceptPersonRef = useRef<HTMLDivElement>(null);

  /* ---- fetch on mount ---- */
  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [linksRes, personsRes] = await Promise.all([
        apiClient.get<{ links: FederationLink[] }>("/api/v1/federation/links"),
        apiClient.get<{ persons: Person[] }>(
          "/api/v1/persons?limit=1000&order_by=full_name&order_direction=asc",
        ),
      ]);
      if (cancelled) return;
      if (linksRes.data?.links) setLinks(linksRes.data.links);
      if (personsRes.data?.persons) setPersons(personsRes.data.persons);
      setLoadingLinks(false);
      // persons loaded
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // outside-click handlers
  useEffect(() => {
    if (!personOpen) return;
    const h = (e: MouseEvent) => {
      if (personRef.current && !personRef.current.contains(e.target as Node))
        setPersonOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [personOpen]);

  useEffect(() => {
    if (!acceptPersonOpen) return;
    const h = (e: MouseEvent) => {
      if (
        acceptPersonRef.current &&
        !acceptPersonRef.current.contains(e.target as Node)
      )
        setAcceptPersonOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [acceptPersonOpen]);

  /* ---- computed ---- */
  const activeLinks = useMemo(() => links.filter((l) => l.status === "active"), [links]);
  const pendingLinks = useMemo(() => links.filter((l) => l.status === "pending"), [links]);
  const inactiveLinks = useMemo(
    () => links.filter((l) => l.status !== "active" && l.status !== "pending"),
    [links],
  );

  const filteredPersons = useMemo(
    () =>
      personSearch
        ? persons.filter((p) =>
            toPlain(p.full_name).includes(toPlain(personSearch).trim()),
          )
        : persons,
    [personSearch, persons],
  );

  const acceptFilteredPersons = useMemo(
    () =>
      acceptPersonSearch
        ? persons.filter((p) =>
            toPlain(p.full_name).includes(toPlain(acceptPersonSearch).trim()),
          )
        : persons,
    [acceptPersonSearch, persons],
  );

  const selectedPerson = useMemo(
    () => persons.find((p) => p.id === createSourcePerson) ?? null,
    [persons, createSourcePerson],
  );

  const acceptSelected = useMemo(
    () => persons.find((p) => p.id === acceptPerson) ?? null,
    [persons, acceptPerson],
  );

  /* ---- helpers ---- */
  const typeLabel = (type: string) => {
    switch (type) {
      case "marriage":
        return t("typeMarriage");
      case "parent_child":
        return t("typeParentChild");
      case "blood_relative":
        return t("typeBloodRelative");
      case "same_person":
        return t("typeSamePerson");
      default:
        return type;
    }
  };

  const statusLabel = (status: string) => {
    switch (status) {
      case "active":
        return t("statusActive");
      case "pending":
        return t("statusPending");
      default:
        return t("statusInactive");
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case "active":
        return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800";
      case "pending":
        return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800";
      default:
        return "bg-stone-100 text-stone-500 dark:text-stone-400 border-stone-200 dark:bg-stone-700 dark:border-stone-700";
    }
  };

  /* ---- create invite ---- */
  async function handleCreateInvite() {
    if (!createSourcePerson) return;
    setCreating(true);
    setCreateError(null);
    setCreatedCode(null);
    try {
      const res = await apiClient.post<{ link: FederationLink }>(
        "/api/v1/federation/invites",
        {
          source_person_id: createSourcePerson,
          connection_type: createConnType,
        },
      );
      if (res.error) throw new Error(res.error.message);
      if (res.data?.link) {
        setLinks((prev) => [...prev, res.data!.link]);
        setCreatedCode(res.data.link.invite_code);
      }
    } catch (err) {
      setCreateError(readableError(err, tCommon("actionFailed")));
    } finally {
      setCreating(false);
    }
  }

  /* ---- accept invite ---- */
  async function handleAcceptInvite() {
    if (!acceptCode || !acceptPerson) return;
    setAccepting(true);
    setAcceptError(null);
    setAcceptSuccess(false);
    try {
      const res = await apiClient.post<{ link: FederationLink }>(
        "/api/v1/federation/invites/accept",
        {
          code: acceptCode,
          target_person_id: acceptPerson,
        },
      );
      if (res.error) throw new Error(res.error.message);
      if (res.data?.link) {
        // replace the pending link in local state with the accepted one
        setLinks((prev) =>
          prev.map((l) => (l.id === res.data!.link.id ? res.data!.link : l)),
        );
      }
      setAcceptSuccess(true);
      setShowAccept(false);
      setAcceptCode("");
      setAcceptPerson("");
      setTimeout(() => setAcceptSuccess(false), 3000);
    } catch (err) {
      setAcceptError(readableError(err, tCommon("actionFailed")));
    } finally {
      setAccepting(false);
    }
  }

  /* ---- delete link ---- */
  async function handleDeleteLink(linkId: string) {
    if (!confirm(t("deleteConfirm"))) return;
    setDeletingId(linkId);
    try {
      const res = await apiClient.delete(`/api/v1/federation/links/${linkId}`);
      if (res.error) throw new Error(res.error.message);
      setLinks((prev) => prev.filter((l) => l.id !== linkId));
    } catch {
      // silent
    } finally {
      setDeletingId(null);
    }
  }

  /* ---- copy code ---- */
  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const ta = document.createElement("textarea");
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  /* ---- render ---- */
  return (
    <div className="space-y-6">
      {/* ---------- heading + action buttons ---------- */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-teal-100 rounded-xl text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
            <ArrowsIn weight="duotone" className="size-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              {t("title")}
            </h2>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {t("description")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowAccept(true);
              setShowCreate(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-300 text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors dark:border-stone-600 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            <Plus weight="bold" className="size-4" />
            {t("acceptInvite")}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowCreate(true);
              setShowAccept(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 transition-colors"
          >
            <LinkIcon weight="duotone" className="size-4" />
            {t("createInvite")}
          </button>
        </div>
      </div>

      {/* ---------- create invite panel ---------- */}
      {showCreate && (
        <div className="bg-white dark:bg-stone-800 p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-stone-800 dark:text-stone-100">
            {t("createInvite")}
          </h3>

          {/* person selector */}
          <div>
            <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
              {t("selectPerson")}
            </label>
            <PersonSelector
              persons={filteredPersons}
              search={personSearch}
              setSearch={setPersonSearch}
              open={personOpen}
              setOpen={setPersonOpen}
              containerRef={personRef}
              selected={selectedPerson}
              onSelect={setCreateSourcePerson}
              placeholder={t("selectPerson")}
            />
          </div>

          {/* connection type */}
          <div>
            <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
              {t("selectConnectionType")}
            </label>
            <select
              value={createConnType}
              onChange={(e) =>
                setCreateConnType(
                  e.target.value as "marriage" | "parent_child" | "blood_relative",
                )
              }
              className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 outline-none focus:ring-2 focus:ring-teal-500/20"
            >
              {CONNECTION_TYPES.map((ct) => (
                <option key={ct} value={ct}>
                  {typeLabel(ct)}
                </option>
              ))}
            </select>
          </div>

          {/* actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCreateInvite}
              disabled={creating || !createSourcePerson}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-sm font-medium hover:bg-teal-700 disabled:opacity-50 transition-colors"
            >
              {creating ? (
                <CircleNotch className="size-4 animate-spin" />
              ) : (
                <Plus weight="bold" className="size-4" />
              )}
              {t("createInvite")}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCreate(false);
                setCreatedCode(null);
                setCreateError(null);
              }}
              className="px-3 py-2 text-sm text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200"
            >
              <X className="size-4" />
            </button>
          </div>

          {/* created feedback */}
          {createdCode && (
            <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-sm space-y-2 dark:bg-teal-900/30 dark:border-teal-800">
              <p className="text-teal-700 font-medium flex items-center gap-1.5 dark:text-teal-300">
                <CheckCircle weight="fill" className="size-4" />
                {t("inviteCreated")}
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-2 py-1 rounded bg-white border border-teal-200 text-teal-800 text-xs font-mono select-all dark:bg-stone-800 dark:border-teal-800 dark:text-teal-300">
                  {createdCode}
                </code>
                <button
                  type="button"
                  onClick={() => copyCode(createdCode)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-medium hover:bg-teal-700 transition-colors"
                >
                  {copied ? (
                    <>
                      <CheckCircle weight="fill" className="size-3.5" />
                      {t("copied")}
                    </>
                  ) : (
                    <>
                      <CopySimple weight="duotone" className="size-3.5" />
                      {t("copyCode")}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {createError && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 p-2 rounded-lg dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
              {t("createError")}: {createError}
            </p>
          )}
        </div>
      )}

      {/* ---------- accept invite panel ---------- */}
      {showAccept && (
        <div className="bg-white dark:bg-stone-800 p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-sm space-y-4">
          <h3 className="text-sm font-semibold text-stone-800 dark:text-stone-100">
            {t("acceptInvite")}
          </h3>

          <div>
            <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
              {t("enterCode")}
            </label>
            <input
              value={acceptCode}
              onChange={(e) => setAcceptCode(e.target.value.toUpperCase())}
              placeholder="LINK-XXXX-XXXX"
              className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800 text-sm text-stone-900 dark:text-stone-100 font-mono outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-500 mb-1 dark:text-stone-400">
              {t("selectPerson")}
            </label>
            <PersonSelector
              persons={acceptFilteredPersons}
              search={acceptPersonSearch}
              setSearch={setAcceptPersonSearch}
              open={acceptPersonOpen}
              setOpen={setAcceptPersonOpen}
              containerRef={acceptPersonRef}
              selected={acceptSelected}
              onSelect={setAcceptPerson}
              placeholder={t("selectPerson")}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAcceptInvite}
              disabled={accepting || !acceptCode || !acceptPerson}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 text-white text-sm font-medium hover:bg-emerald-600 disabled:opacity-50 transition-colors"
            >
              {accepting ? (
                <CircleNotch className="size-4 animate-spin" />
              ) : (
                <ArrowsIn weight="duotone" className="size-4" />
              )}
              {t("acceptInvite")}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAccept(false);
                setAcceptError(null);
                setAcceptSuccess(false);
              }}
              className="px-3 py-2 text-sm text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200"
            >
              <X className="size-4" />
            </button>
          </div>

          {acceptSuccess && (
            <p className="text-xs text-emerald-600 flex items-center gap-1 dark:text-emerald-400">
              <CheckCircle weight="fill" className="size-3" />
              {t("copied")}
            </p>
          )}

          {acceptError && (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 p-2 rounded-lg dark:text-rose-400 dark:bg-rose-900/30 dark:border-rose-800">
              {t("acceptInvite")}: {acceptError}
            </p>
          )}
        </div>
      )}

      {/* ---------- links table ---------- */}
      {loadingLinks ? (
        <div className="flex items-center gap-2 text-stone-500 dark:text-stone-400 py-8 justify-center">
          <CircleNotch className="size-5 animate-spin" />
          <span className="text-sm">Loading…</span>
        </div>
      ) : links.length === 0 ? (
        <div className="text-center py-8">
          <ArrowsIn
            weight="duotone"
            className="size-10 mx-auto text-stone-300"
          />
          <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">{t("noLinks")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {activeLinks.length > 0 && (
            <LinkGroup
              title={t("statusActive")}
              links={activeLinks}
              typeLabel={typeLabel}
              statusLabel={statusLabel}
              statusColor={statusColor}
              deletingId={deletingId}
              onDelete={handleDeleteLink}
              onCopy={copyCode}
              copied={copied}
              t={t}
            />
          )}

          {pendingLinks.length > 0 && (
            <LinkGroup
              title={t("statusPending")}
              links={pendingLinks}
              typeLabel={typeLabel}
              statusLabel={statusLabel}
              statusColor={statusColor}
              deletingId={deletingId}
              onDelete={handleDeleteLink}
              onCopy={copyCode}
              copied={copied}
              t={t}
            />
          )}

          {inactiveLinks.length > 0 && (
            <LinkGroup
              title={t("statusInactive")}
              links={inactiveLinks}
              typeLabel={typeLabel}
              statusLabel={statusLabel}
              statusColor={statusColor}
              deletingId={deletingId}
              onDelete={handleDeleteLink}
              onCopy={copyCode}
              copied={copied}
              t={t}
            />
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- link group subcomponent ---------- */
function LinkGroup({
  title,
  links,
  typeLabel,
  statusLabel,
  statusColor,
  deletingId,
  onDelete,
  onCopy,
  copied,
  t,
}: {
  title: string;
  links: FederationLink[];
  typeLabel: (t: string) => string;
  statusLabel: (t: string) => string;
  statusColor: (t: string) => string;
  deletingId: string | null;
  onDelete: (id: string) => void;
  onCopy: (code: string) => void;
  copied: boolean;
  t: (key: string) => string;
}) {
  return (
    <div>
      <h4 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2 dark:text-stone-400">
        {title} ({links.length})
      </h4>
      <div className="space-y-2">
        {links.map((link) => {
          // Determine display: "our" side vs "their" side
          const isOutgoing = link.outgoing ?? link.status === "pending"; // an invitation just made is ours
          const theirFamily = isOutgoing ? link.target_family : link.source_family;
          const theirPerson = isOutgoing ? link.target_person : link.source_person;
          const ourPerson = isOutgoing ? link.source_person : link.target_person;

          return (
            <div
              key={link.id}
              className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 shadow-sm"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 font-medium text-sm text-stone-800 dark:text-stone-100 truncate">
                    {ourPerson.full_name}
                  </span>
                  <span className="text-xs text-stone-500 dark:text-stone-400">→</span>
                  <span className="min-w-0 text-sm text-stone-600 dark:text-stone-300 truncate">
                    {theirPerson?.full_name ?? "—"}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-stone-500 dark:text-stone-400">{typeLabel(link.connection_type)}</span>
                  <span className="text-stone-300">·</span>
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    {theirFamily?.name ?? t("title")}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded-full text-xs font-medium border ${statusColor(link.status)}`}>
                    {statusLabel(link.status)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {/* copy invite code (pending only) */}
                {link.status === "pending" && (
                  <button
                    type="button"
                    onClick={() => onCopy(link.invite_code)}
                    className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-teal-600 hover:bg-teal-50 transition-colors dark:hover:text-teal-400 dark:hover:bg-teal-900/30"
                    title={t("copyCode")}
                  >
                    {copied ? (
                      <CheckCircle weight="fill" className="size-4 text-emerald-500" />
                    ) : (
                      <CopySimple weight="duotone" className="size-4" />
                    )}
                  </button>
                )}

                {/* delete */}
                <button
                  type="button"
                  onClick={() => onDelete(link.id)}
                  disabled={deletingId === link.id}
                  className="p-1.5 rounded-lg text-stone-500 dark:text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50 dark:hover:text-rose-400 dark:hover:bg-rose-900/30"
                  title={t("deleteLink")}
                >
                  {deletingId === link.id ? (
                    <CircleNotch className="size-4 animate-spin" />
                  ) : (
                    <Trash weight="duotone" className="size-4" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
