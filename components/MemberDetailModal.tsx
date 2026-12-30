"use client";

import { useLoad } from "@/hooks/useLoad";
import { getMemberLinks } from "@/app/actions/memberLinks";
import MemberDetailContent from "@/components/MemberDetailContent";
import type { MemberLinks } from "@/lib/family/member-details";
import MemberForm from "@/components/MemberForm";
import { Person } from "@/types";
import { AnimatePresence, motion } from "framer-motion";
import {Warning, ArrowLeft, PencilSimple, ArrowSquareOut, Trash, X} from "@phosphor-icons/react"
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { formatAgeDetail } from "@/utils/ageHelpers";
import { useDashboard } from "./DashboardContext";
import { useUser } from "./UserProvider";
import { customFetch } from "@/utils/api/fetch";
import { readableError } from "@/utils/readableError";

interface MemberDetailModalProps {
  /** Reload the page's own copy of the members; defaults to refreshing server components. */
  onChanged?: () => void;
}

export default function MemberDetailModal({ onChanged }: MemberDetailModalProps) {
  const tAge = useTranslations("age");
  const t = useTranslations("dashboardWorkflow");
  const tActions = useTranslations("actions");
  const tCommon = useTranslations("common");
  const tMembers = useTranslations("members");
  const {
    memberModalId: memberId,
    setMemberModalId,
    showCreateMember,
    setShowCreateMember,
  } = useDashboard();
  const { family: { isAdmin, canEdit }, profile } = useUser();
  const role = isAdmin ? "admin" : canEdit ? "editor" : "member";
  const router = useRouter();
  const refresh = onChanged ?? router.refresh;
  const isOpen = Boolean(memberId) || showCreateMember;
  const [isEditing, setIsEditing] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [person, setPerson] = useState<Person | null>(null);
  const [links, setLinks] = useState<MemberLinks | null>(null);
  const [privateData, setPrivateData] = useState<Record<
    string,
    unknown
  > | null>(null);

  const closeModal = () => {
    setMemberModalId(null);
    setShowCreateMember(false);
    setIsEditing(false);
  };

  const [deleting, setDeleting] = useState(false);

  // Admin-only: delete a member. Mirrors the dashboard members page flow
  // (deleteMemberProfile action requires admin/editor and refuses deletion
  // when the person still has relationships — data is never silently lost).
  const handleDelete = async () => {
    if (!person) return;
    const confirmMsg =
      tCommon("confirmDelete") +
      "\n\n" +
      person.full_name +
      "\n\n" +
      t("deleteMemberWarning");
    if (!window.confirm(confirmMsg)) {
      return;
    }
    setDeleting(true);
    try {
      const res = await customFetch("/api/v1/persons/" + person.id, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (!res.ok) {
        let msg = t("deleteMemberFailed");
        try {
          const j = await res.json();
          if (j && j.error) msg = j.error;
        } catch {
          // non-JSON error body
        }
        throw new Error(msg);
      }
      setMemberModalId(null);
      refresh();
    } catch (err) {
      alert(readableError(err, t("deleteMemberFailed")));
    } finally {
      setDeleting(false);
    }
  };

  const fetchData = useCallback(
    async (id: string) => {
      setLoading(true);
      setError(null);
      try {
        // 1. Fetch Person via API
        const res = await customFetch(`/api/v1/persons/${id}`, {
          credentials: "same-origin",
        });
        if (!res.ok) {
          throw new Error(t("unexpectedError"));
        }
        const { person: personData } = await res.json();
        const found = await getMemberLinks(id);
        if (!found) throw new Error(t("unexpectedError"));
        setLinks(found);
        setPerson(personData);

        // 2. Fetch Private Data if Admin via API
        if (isAdmin) {
          const privRes = await customFetch(`/api/v1/persons/${id}/details`, {
            credentials: "same-origin",
          });
          if (privRes.ok) {
            const privData = await privRes.json();
            setPrivateData(privData || {});
          } else {
            setPrivateData(null);
          }
        } else {
          setPrivateData(null);
        }
      } catch (err: any) {
        console.error("Error fetching member details:", err);
        setError(readableError(err, t("unexpectedError")));
      } finally {
        setLoading(false);
      }
    },
    [isAdmin, t],
  );

  // Another member, or none: start again on the detail view.
  const [shownId, setShownId] = useState(memberId);
  if (shownId !== memberId) {
    setShownId(memberId);
    setIsEditing(false);
    setPerson(null);
    setLinks(null);
    setPrivateData(null);
    setError(null);
  }

  const loadShown = useCallback(async () => {
    if (memberId) await fetchData(memberId);
  }, [memberId, fetchData]);
  useLoad(loadShown);

  // Close modal on Escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMemberModalId(null);
        setShowCreateMember(false);
      }
    };
    if (isOpen) {
      document.addEventListener("keydown", handleEscape);
      return () => document.removeEventListener("keydown", handleEscape);
    }
  }, [isOpen, setMemberModalId, setShowCreateMember]);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  // Called by MemberForm after a successful save
  const handleEditSuccess = (savedPersonId: string) => {
    // Clear stale data first so the loading state is shown while refetching
    setIsEditing(false);
    setPerson(null);
    setLinks(null);
    setPrivateData(null);
    fetchData(savedPersonId);
    // Revalidate Next.js server component cache so the dashboard list/members updates
    refresh();
  };

  // Called by MemberForm after a successful CREATE
  const handleCreateSuccess = (savedPersonId: string) => {
    setShowCreateMember(false);
    // Open the detail modal for the new member
    setMemberModalId(savedPersonId);
    // Delay refresh so React commits state changes first,
    // ensuring the server component re-fetches the updated member list.
    setTimeout(() => {
      refresh();
    }, 100);
  };

  // initialData for MemberForm — merge public + private
  const formInitialData = person
    ? { ...person, ...(privateData ?? {}) }
    : undefined;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-100 flex items-center justify-center p-4 sm:p-6 bg-stone-900/40 backdrop-blur-sm"
        >
          {/* Click-away backdrop (disabled while editing/creating to avoid accidental close) */}
          {!isEditing && !showCreateMember && (
            <div
              className="absolute inset-0 cursor-pointer"
              onClick={closeModal}
            />
          )}

          {/* Modal Content */}
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="relative bg-white/95 dark:bg-stone-800/95 backdrop-blur-2xl rounded-3xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col border border-stone-200 dark:border-stone-700"
          >
            {/* Sticky Header Actions */}
            <div className="absolute top-4 right-4 sm:top-5 sm:right-5 z-20 flex items-center gap-2">
              {isEditing ? (
                /* In edit mode — show back button */
                <button
                  onClick={() => {
                    setIsEditing(false);
                  }}
                  aria-label={tActions("back")}
                  className="flex items-center gap-1.5 px-4 py-2 bg-stone-100/80 text-stone-700 rounded-full hover:bg-stone-200 font-semibold text-sm shadow-sm border border-stone-200/50 transition-colors dark:bg-stone-700/80 dark:text-stone-200 dark:hover:bg-stone-600 dark:border-stone-700/50"
                >
                  <ArrowLeft weight="bold" className="size-4" />
                  <span className="hidden sm:inline">{tActions("back")}</span>
                </button>
              ) : person && !canEdit ? (
                <Link href={`/dashboard/members/${person.id}/suggest`} onClick={closeModal} className="btn min-h-11">
                  <PencilSimple weight="duotone" className="size-4" aria-hidden="true" />
                  {t("suggest")}
                </Link>
              ) : (
                person && (
                  <>
                    <Link
                      href={`/dashboard/members/${person.id}`}
                      aria-label={t("viewDetails")}
                      className="flex items-center gap-1.5 px-4 py-2 bg-amber-100/80 text-amber-800 rounded-full hover:bg-teal-200 font-semibold text-sm shadow-sm border border-amber-200/50 transition-colors dark:bg-amber-900/40 dark:text-amber-300 dark:hover:bg-teal-900/50 dark:border-amber-800/50"
                    >
                      <ArrowSquareOut weight="duotone" className="size-4" />
                      <span className="hidden sm:inline">{t("viewDetails")}</span>
                    </Link>
                    <button
                      onClick={() => setIsEditing(true)}
                      aria-label={tActions("edit")}
                      className="flex items-center gap-1.5 px-4 py-2 bg-amber-100/80 text-amber-800 rounded-full hover:bg-teal-200 font-semibold text-sm shadow-sm border border-amber-200/50 transition-colors dark:bg-amber-900/40 dark:text-amber-300 dark:hover:bg-teal-900/50 dark:border-amber-800/50"
                    >
                      <PencilSimple weight="duotone" className="size-4" />
                      <span className="hidden sm:inline">{tActions("edit")}</span>
                    </button>
                    {isAdmin && (
                      <button
                        onClick={handleDelete}
                        aria-label={tActions("delete")}
                        disabled={deleting}
                        className="flex items-center gap-1.5 px-4 py-2 bg-rose-50/80 text-rose-700 rounded-full hover:bg-rose-100 font-semibold text-sm shadow-sm border border-rose-200/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed dark:bg-rose-900/30 dark:text-rose-300 dark:hover:bg-rose-900/40 dark:border-rose-800/50"
                      >
                        <Trash weight="duotone" className="size-4" />
                        <span className="hidden sm:inline">
                          {deleting ? t("saving") : tActions("delete")}
                        </span>
                      </button>
                    )}
                  </>
                )
              )}
              <button
                onClick={closeModal}
                className="size-10 flex items-center justify-center bg-stone-100/80 text-stone-600 rounded-full hover:bg-stone-200 hover:text-stone-900 shadow-sm border border-stone-200/50 transition-colors dark:bg-stone-700/80 dark:text-stone-300 dark:hover:bg-stone-600 dark:hover:text-stone-100 dark:border-stone-700/50"
                aria-label={t("closeDialog")}
              >
                <X className="size-5" />
              </button>
            </div>

            {loading ? (
              <div className="flex-1 min-h-[400px] flex items-center justify-center flex-col gap-4">
                <div className="size-10 border-4 border-amber-600 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-stone-500 dark:text-stone-400 font-medium">{tCommon("loading")}</p>
              </div>
            ) : error ? (
              <div className="flex-1 min-h-[400px] flex items-center justify-center flex-col gap-4 p-8 text-center">
                <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mb-2 shadow-inner dark:bg-rose-900/30">
                  <Warning weight="duotone" className="size-8" />
                </div>
                <p className="text-rose-600 font-medium text-lg dark:text-rose-400">{error}</p>
                <button
                  onClick={closeModal}
                  className="mt-2 px-6 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 dark:text-stone-200 font-semibold rounded-full transition-colors dark:bg-stone-700 dark:hover:bg-stone-600"
                >
                  {t("closeDialog")}
                </button>
              </div>
            ) : isEditing && formInitialData ? (
              /* ── EDIT MODE ── */
              <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-8 pt-16 pb-8">
                <h2 className="text-xl font-serif font-bold text-stone-800 mb-6 dark:text-stone-100">
                  {tMembers("editMember")}
                </h2>
                <MemberForm
                  initialData={
                    formInitialData as Parameters<
                      typeof MemberForm
                    >[0]["initialData"]
                  }
                  isEditing={true}
                  isAdmin={isAdmin}
                  onSuccess={handleEditSuccess}
                  onCancel={() => setIsEditing(false)}
                />
              </div>
            ) : showCreateMember ? (
              /* ── CREATE MODE ── */
              <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-8 pt-16 pb-8">
                <h2 className="text-xl font-serif font-bold text-stone-800 mb-6 dark:text-stone-100">
                  {t("addMember")}
                </h2>
                <MemberForm
                  isAdmin={isAdmin}
                  onSuccess={handleCreateSuccess}
                  onCancel={closeModal}
                />
              </div>
            ) : person && links ? (
              /* ── DETAIL MODE ── */
              <div className="flex-1 overflow-y-auto custom-scrollbar">
                <MemberDetailContent
                  person={person}
                  links={links}
                  privateData={privateData}
                  isAdmin={isAdmin}
                  role={role}
                  canEdit={canEdit}
                  currentUserId={profile?.id}
                />
                {(() => {
                  const age = formatAgeDetail(person, tAge);
                  return (
                    <div className="flex flex-wrap gap-2 mt-2 px-6 sm:px-8 pb-4">
                      {age.huongTho && (
                        <span className="px-2 py-1 bg-purple-50 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-lg text-xs font-medium">
                          {tMembers("huongTho")} {age.huongTho}
                        </span>
                      )}
                      {age.soNamMat && (
                        <span className="px-2 py-1 bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 rounded-lg text-xs font-medium">
                          {tMembers("soNamMat")} {age.soNamMat}
                        </span>
                      )}
                      {age.tuoiHienTai && (
                        <span className="px-2 py-1 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-lg text-xs font-medium">
                          {age.tuoiHienTai}
                        </span>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : null}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
