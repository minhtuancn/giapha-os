"use client";
import HourSelect from "@/components/tuvi/HourSelect";
import SearchSelect from "@/components/SearchSelect";
import { customFetch } from "@/utils/api/fetch";
import { selectedFamily, selectFamily } from "@/utils/family/selection";
import UpgradeProButton from "@/components/UpgradeProButton";

import PersonSearchField, { type FoundPerson } from "@/components/PersonSearchField";
import Elsewhere from "@/components/relatives/Elsewhere";
import RichNoteEditor from "@/components/RichNoteEditor";
import BiographyDraftButton from "@/components/BiographyDraftButton";
import { Gender, Person, PrivacyLevel, Religion } from "@/types";
import { getClientStorage } from "@/lib/storage/client";
import { apiClient } from "@/utils/api/client";
import { AnimatePresence, motion, Variants } from "framer-motion";
import {
  Warning,
  BookOpenText,
  Briefcase,
  Cross,
  ArrowSquareOut,
  Eye,
  Images,
  CircleNotch,
  Lock,
  MapPin,
  Phone,
  GearSix,
  StarFour,
  Trash,
  User,
  UsersThree,
  CaretDown,
} from "@phosphor-icons/react";
import AvatarCropDialog from "@/components/AvatarCropDialog";
import { useTranslations } from "next-intl";
import PlaceInput from "@/components/PlaceInput";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { completeDualDate, EMPTY_DUAL_DATE, withLunar, withSolar } from "@/utils/dualDate";
import { readableError } from "@/utils/readableError";

const numberOrEmpty = (value: string): number | "" => (value ? Number(value) : "");

const never = () => () => {};

function CollapsibleSection({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-stone-200 dark:border-stone-700 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-4 py-3 bg-stone-50 dark:bg-stone-800 text-sm font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
      >
        {title}
        <span className={`transform transition-transform ${open ? "rotate-180" : ""}`}>▼</span>
      </button>
      {open && <div className="p-4 space-y-4 bg-white dark:bg-stone-800">{children}</div>}
    </div>
  );
}

interface MemberFormProps {
  initialData?: Person & { family_id?: string | null };
  isEditing?: boolean;
  isAdmin?: boolean;
  branches?: Array<{ id: string; name: string }>;
  /** Called with the saved person's ID after a successful save. Overrides default router.push. */
  onSuccess?: (personId: string) => void;
  /** Called when user clicks Cancel. Overrides default router.back(). */
  onCancel?: () => void;
  /** Pre-select a family (UUID) for the new member. Sets localStorage for API scope. */
  familyId?: string;
  /** A new member starts as a child of this person. */
  parent?: FoundPerson;
}

export default function MemberForm({
  initialData,
  isEditing = false,
  isAdmin = false,
  branches = [],
  onSuccess,
  onCancel,
  familyId: propFamilyId,
  parent,
}: MemberFormProps) {
  const router = useRouter();
  const t = useTranslations("dashboardWorkflow");
  const tCommon = useTranslations("common");
  const memberT = useTranslations("members");
  // Storage provider for avatar uploads (client stub — use server API instead)
  const _storage = getClientStorage();
  const ready = useSyncExternalStore(never, () => true, () => false);
  const [everything, setEverything] = useState(isEditing);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tElsewhere = useTranslations("elsewhere");
  const [elsewhere, setElsewhere] = useState("");
  const [planLimit, setPlanLimit] = useState(false);
  const isMobile = useMediaQuery("(max-width: 767px)");

  // ── Family scoping ─────────────────────────────────────────────────────────
  /** Locally tracked family ID for the API `x-family-id` header scope */
  // ── Relatives of a new member ─────────────────────────────────────────────
  const [parents, setParents] = useState<[FoundPerson | null, FoundPerson | null]>([parent ?? null, null]);
  const [spouse, setSpouse] = useState<FoundPerson | null>(null);
  const relativeIds = [...parents, spouse].flatMap((person) => (person ? [person.id] : []));

  /** Someone who is in the tree stays in the family that has them. */
  const ownFamilyId = propFamilyId ?? (isEditing ? initialData?.family_id : null) ?? undefined;
  const [currentFamilyId, setCurrentFamilyId] = useState<string>(ownFamilyId ?? "");
  /** User's families list (fetched for the family selector) */
  const [userFamilies, setUserFamilies] = useState<Array<{ id: string; name: string; slug: string }>>([]);

  // The API scopes requests by the selected family
  useEffect(() => {
    if (ownFamilyId) selectFamily(ownFamilyId);
  }, [ownFamilyId]);

  // Fetch user's families on mount for the family selector
  useEffect(() => {
    const fetchFamilies = async () => {
      try {
        const res = await customFetch("/api/v1/families");
        const data = await res.json();
        if (data?.families?.length) {
          setUserFamilies(data.families.map((f: any) => ({ id: f.id, name: f.name, slug: f.slug })));
          // Without a family of its own the form adds to the one in use, not to the first of the list.
          const active = selectedFamily();
          setCurrentFamilyId((chosen) => chosen || (data.families.find((f: any) => f.id === active) ?? data.families[0]).id);
        }
      } catch (e) {
        console.error("Failed to fetch user families:", e);
      }
    };
    fetchFamilies();
  }, []);

  const handleFamilyChange = (newFamilyId: string) => {
    selectFamily(newFamilyId);
    setCurrentFamilyId(newFamilyId);
    // Relatives come from the family chosen before.
    setParents([null, null]);
    setSpouse(null);
  };
  // ── End family scoping ─────────────────────────────────────────────────────

  // Form states
  const [fullName, setFullName] = useState(initialData?.full_name || "");
  const [otherNames, setOtherNames] = useState(initialData?.other_names || "");
  const [gender, setGender] = useState<Gender>(initialData?.gender || "male");
  const [birth, setBirth] = useState(() => completeDualDate({
    day: initialData?.birth_day,
    month: initialData?.birth_month,
    year: initialData?.birth_year,
    lunarDay: initialData?.lunar_birth_day,
    lunarMonth: initialData?.lunar_birth_month,
    lunarYear: initialData?.lunar_birth_year,
    lunarIsLeap: initialData?.lunar_birth_is_leap_month,
  }));
  const [birthHour, setBirthHour] = useState(initialData?.birth_hour ?? null);
  const [death, setDeath] = useState(() => completeDualDate({
    day: initialData?.death_day,
    month: initialData?.death_month,
    year: initialData?.death_year,
    lunarDay: initialData?.lunar_death_day,
    lunarMonth: initialData?.lunar_death_month,
    lunarYear: initialData?.lunar_death_year,
    lunarIsLeap: initialData?.lunar_death_is_leap_month,
  }));

  const [isDeceased, setIsDeceased] = useState<boolean>(
    initialData?.is_deceased || false,
  );
  const [isInLaw, setIsInLaw] = useState<boolean>(
    initialData?.is_in_law || false,
  );

  const [birthOrder, setBirthOrder] = useState<number | "">(
    initialData?.birth_order || "",
  );
  const [generation, setGeneration] = useState<number | "">(
    initialData?.generation || "",
  );
  // Auto-shift descendant generations when this member's generation changes.
  const [propagateDescendantGen, setPropagateDescendantGen] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState(initialData?.avatar_url || "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(
    initialData?.avatar_url || null,
  );
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
    };
  }, []);

  const [note, setNote] = useState(initialData?.note || "");

  // Extended profile fields
  const [birthName, setBirthName] = useState(initialData?.birth_name || "");
  const [commonName, setCommonName] = useState(initialData?.common_name || "");
  const [religion, setReligion] = useState<Religion>(initialData?.religion || "none");
  const [saintName, setSaintName] = useState(initialData?.saint_name || "");
  const [religiousTitle, setReligiousTitle] = useState(initialData?.religious_title || "");
  const [civilTitle, setCivilTitle] = useState(initialData?.civil_title || "");
  const [careerDescription, setCareerDescription] = useState(initialData?.career_description || "");
  const [privacyLevel, setPrivacyLevel] = useState<PrivacyLevel>(
    initialData?.privacy_level ?? (initialData?.is_deceased ? "public" : "masked")
  );
  const [branchId, setBranchId] = useState(initialData?.branch_id || "");
  const [nationalId, setNationalId] = useState(initialData?.national_id || "");

  // Private fields
  const [phoneNumber, setPhoneNumber] = useState(
    initialData?.phone_number || "",
  );
  const [occupation, setOccupation] = useState(initialData?.occupation || "");
  const [currentResidence, setCurrentResidence] = useState(
    initialData?.current_residence || "",
  );

  // Extended fields (collapsible sections)
  const [occupationDetail, setOccupationDetail] = useState(initialData?.occupation_detail || "");
  const [company, setCompany] = useState(initialData?.company || "");
  const [positionTitle, setPositionTitle] = useState(initialData?.position || "");
  const [educationLevel, setEducationLevel] = useState(initialData?.education_level || "");
  const [schoolName, setSchoolName] = useState(initialData?.school_name || "");
  const [hobbies, setHobbies] = useState(initialData?.hobbies || "");
  const [lastWords, setLastWords] = useState(initialData?.last_words || "");
  const [placeOfBirth, setPlaceOfBirth] = useState(initialData?.place_of_birth || "");
  const [address, setAddress] = useState(initialData?.address || "");
  const [personalEmail, setPersonalEmail] = useState(initialData?.email || "");
  const [socialFacebook, setSocialFacebook] = useState(initialData?.social_links?.facebook || "");
  const [socialZalo, setSocialZalo] = useState(initialData?.social_links?.zalo || "");
  const [socialTiktok, setSocialTiktok] = useState(initialData?.social_links?.tiktok || "");

  // Duplicate detection state
  type DuplicateResult = { id: string; full_name: string; birth_year: number | null; gender: string };
  const [duplicates, setDuplicates] = useState<DuplicateResult[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const duplicateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const checkDuplicates = useCallback(async (name: string, year: number | "") => {
    if (name.trim().length < 2) {
      setDuplicates([]);
      return;
    }
    if (duplicateTimerRef.current) clearTimeout(duplicateTimerRef.current);
    duplicateTimerRef.current = setTimeout(async () => {
      setCheckingDuplicates(true);
      try {
        const params = new URLSearchParams({
          name: name.trim(),
          ...(year !== "" && { year: String(year) }),
        });

        const response = await apiClient.get(
          `/api/v1/persons/check-duplicate?${params.toString()}`
        );

        if (response.error) {
          console.error("Error checking duplicates:", response.error);
          setDuplicates([]);
          return;
        }

        let duplicates = (response.data as any)?.duplicates || [];

        // Filter out self (when editing)
        if (initialData?.id) {
          duplicates = duplicates.filter((d: any) => d.id !== initialData.id);
        }

        setDuplicates(duplicates);
      } finally {
        setCheckingDuplicates(false);
      }
    }, 500);
  }, [initialData?.id]);

  // Cleanup timer on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (duplicateTimerRef.current) clearTimeout(duplicateTimerRef.current);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setPlanLimit(false);

    // Validation
    const isValidDate = (
      day: number | "",
      month: number | "",
      year: number | "",
    ) => {
      if (day !== "" && (day < 1 || day > 31)) return false;
      if (month !== "" && (month < 1 || month > 12)) return false;
      if (year !== "" && year < 1) return false;

      if (day !== "" && month !== "") {
        const currentYear = year !== "" ? year : 2000;
        const daysInMonth = new Date(currentYear, month, 0).getDate();
        if (day > daysInMonth) return false;
      }
      return true;
    };

    if (!fullName.trim()) {
      setError(t("fullNameRequired"));
      setLoading(false);
      return;
    }

    if (!isValidDate(birth.day, birth.month, birth.year)) {
      setError(t("invalidBirthDate"));
      setLoading(false);
      return;
    }

    if (isDeceased && !isValidDate(death.day, death.month, death.year)) {
      setError(t("invalidDeathDate"));
      setLoading(false);
      return;
    }

    if (
      isDeceased &&
      birth.year !== "" &&
      death.year !== "" &&
      death.year < birth.year
    ) {
      setError(t("invalidDeathYear"));
      setLoading(false);
      return;
    }

    // Lunar months only have 29/30 days — reject impossible lunar dates
    const isValidLunarDate = (day: number | "", month: number | "") => {
      if (day !== "" && (day < 1 || day > 30)) return false;
      if (month !== "" && (month < 1 || month > 12)) return false;
      return true;
    };
    if (!isValidLunarDate(birth.lunarDay, birth.lunarMonth)) {
      setError(t("invalidLunarDate"));
      setLoading(false);
      return;
    }
    if (isDeceased && !isValidLunarDate(death.lunarDay, death.lunarMonth)) {
      setError(t("invalidLunarDate"));
      setLoading(false);
      return;
    }

    try {
      let finalAvatarUrl = avatarUrl;

      // 0. Handle Avatar Upload if a new file is selected
      if (avatarFile) {
        const formData = new FormData();
        formData.append("file", avatarFile);

        const uploadRes = await apiClient.post("/api/v1/upload/avatar", formData);
        if (uploadRes.error) {
          throw new Error(uploadRes.error.message || "Upload failed");
        }
        const uploadData = uploadRes.data as { url?: string } | null;
        if (!uploadData?.url) throw new Error("Upload failed: no URL returned");

        finalAvatarUrl = uploadData.url;
      }

      // 1. Prepare public data
      const personData = {
        full_name: fullName.trim(),
        gender,
        birth_year: birth.year === "" ? null : Number(birth.year),
        birth_month: birth.month === "" ? null : Number(birth.month),
        birth_day: birth.day === "" ? null : Number(birth.day),
        birth_hour: birthHour,
        death_year: isDeceased && death.year !== "" ? Number(death.year) : null,
        death_month:
          isDeceased && death.month !== "" ? Number(death.month) : null,
        death_day: isDeceased && death.day !== "" ? Number(death.day) : null,
        lunar_birth_year: birth.lunarYear === "" ? null : Number(birth.lunarYear),
        lunar_birth_month: birth.lunarMonth === "" ? null : Number(birth.lunarMonth),
        lunar_birth_day: birth.lunarDay === "" ? null : Number(birth.lunarDay),
        lunar_birth_is_leap_month: birth.lunarIsLeap,
        lunar_death_year: isDeceased && death.lunarYear !== "" ? Number(death.lunarYear) : null,
        lunar_death_month: isDeceased && death.lunarMonth !== "" ? Number(death.lunarMonth) : null,
        lunar_death_day: isDeceased && death.lunarDay !== "" ? Number(death.lunarDay) : null,
        lunar_death_is_leap_month: isDeceased ? death.lunarIsLeap : false,
        is_deceased: isDeceased,
        is_in_law: isInLaw,
        birth_order: birthOrder === "" ? null : Number(birthOrder),
        generation: generation === "" ? null : Number(generation),
        other_names: otherNames || null,
        avatar_url: finalAvatarUrl || null,
        note: note || null,
        birth_name: birthName || null,
        common_name: commonName || null,
        religion: religion || "none",
        saint_name: (religion === "catholic" && saintName) ? saintName : null,
        religious_title: religiousTitle || null,
        civil_title: civilTitle || null,
        career_description: careerDescription || null,
        privacy_level: isDeceased ? "public" : privacyLevel,
        branch_id: branchId || null,
        ...(isAdmin && !isDeceased ? { national_id: nationalId || null } : {}),
        occupation_detail: occupationDetail || null,
        company: company || null,
        position: positionTitle || null,
        education_level: educationLevel || null,
        school_name: schoolName || null,
        hobbies: hobbies || null,
        last_words: lastWords || null,
        place_of_birth: placeOfBirth.trim() || null,
        address: address || null,
        email: personalEmail || null,
        social_links: (socialFacebook || socialZalo || socialTiktok)
          ? { facebook: socialFacebook || undefined, zalo: socialZalo || undefined, tiktok: socialTiktok || undefined }
          : null,
      };

      let personId = initialData?.id;

      if (isEditing && personId) {
        // Use API client for UPDATE
        const response = await apiClient.patch(
          `/api/v1/persons/${personId}`,
          personData
        );
        if (response.error) throw response.error;

        // Auto-shift descendant generations (con, cháu, chắt...) when the
        // member's "đời" changed and the user opted in — feature learned from
        // homielab/giapha-os. Best-effort; never blocks the main save.
        const oldGen = initialData?.generation ?? null;
        const newGen = generation === "" ? null : Number(generation);
        if (
          propagateDescendantGen &&
          isEditing &&
          oldGen != null &&
          newGen != null &&
          oldGen !== newGen
        ) {
          try {
            const { updateDescendantGenerationsAction } = await import(
              "@/app/actions/member"
            );
            await updateDescendantGenerationsAction(personId, newGen - oldGen);
          } catch (err) {
            console.error("Failed to propagate descendant generations:", err);
          }
        }
      } else {
        // Use API client for CREATE
        const response = await apiClient.post("/api/v1/persons", {
          ...personData,
          parent_ids: parents.flatMap((person) => (person ? [person.id] : [])),
          spouse_id: spouse?.id ?? null,
        });
        if (response.error) throw response.error;
        
        const newPerson = (response.data as any)?.person;
        if (!newPerson?.id) throw new Error("No person ID returned from API");
        
        personId = newPerson.id;
      }

      // 2. Upsert private data (only if admin and personId exists)
      if (isAdmin && personId) {
        const privateData = {
          phone_number: phoneNumber || null,
          occupation: occupation || null,
          current_residence: currentResidence || null,
        };

        const response = await apiClient.patch(
          `/api/v1/persons/${personId}/details`,
          privateData
        );

        if (response.error) {
          throw new Error(response.error.message);
        }
      }

      // After save: use callback if provided, otherwise fall back to page navigation
      if (!personId)
        throw new Error(t("missingMemberId"));
      if (onSuccess) {
        onSuccess(personId);
      } else {
        router.push("/dashboard/members/" + personId);
        router.refresh();
      }
    } catch (err) {
      console.error("Error saving member:", err);
      const e = err as { code?: string; message?: string };
      setPlanLimit(
        e?.code === "PLAN_LIMIT" || (e?.message || "").includes("Member limit reached"),
      );
      setError(readableError(e, tCommon("actionFailed")));
    } finally {
      setLoading(false);
    }
  };

  /** Instead of typing someone in again: their record comes over from another family, with the relatives chosen here. */
  const takeOver = async (personId: string) => {
    setLoading(true);
    setError(null);
    const links = [
      ...parents.flatMap((one) => (one ? [{ person_a: one.id, person_b: personId, type: "biological_child" }] : [])),
      ...(spouse ? [{ person_a: spouse.id, person_b: personId, type: "marriage", marriage_order: 1 }] : []),
    ];
    for (const link of links) {
      const response = await apiClient.post("/api/v1/relationships", link);
      if (response.error) {
        setError(readableError(response.error, tCommon("actionFailed")));
        return setLoading(false);
      }
    }
    if (onSuccess) return onSuccess(personId);
    router.push("/dashboard/members/" + personId);
    router.refresh();
  };

  /** A new member starts with what one usually knows; the fields stay mounted, so that prefilled values are kept. */
  const rest = everything ? "" : "hidden";

  const formSectionVariants: Variants = {
    hidden: { opacity: 0, y: 10 },
    show: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 300, damping: 24 },
    },
  };

  const inputClasses =
    "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-500 dark:placeholder-stone-400 block w-full rounded-xl border border-stone-300 shadow-sm focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 focus:bg-white dark:focus:bg-stone-800 text-sm px-4 py-3 transition-all outline-none! dark:border-stone-600";

  /** Three beside each other on a phone. */
  const dateClasses = `${inputClasses} max-sm:px-2 max-sm:text-center`;

  return (
    <form id="member-form" onSubmit={handleSubmit}>
      {/* What is typed before the page is ready would be lost: the fields open when it is. */}
      <fieldset disabled={!ready} className="min-w-0 space-y-6 sm:space-y-8 pb-24 md:pb-0">
      {/* Family Scope Selector — shown when user has access to multiple families */}
      {!isEditing && userFamilies.length > 1 && (
        <motion.div
          variants={formSectionVariants}
          initial="hidden"
          animate="show"
          className="bg-teal-50/80 dark:bg-teal-900/20 p-4 sm:p-5 rounded-2xl border border-teal-200/60 dark:border-teal-700/40 shadow-sm"
        >
          <label className="flex items-center gap-2 text-sm font-semibold text-teal-800 dark:text-teal-200 mb-2">
            <BookOpenText weight="duotone" className="size-4" />
            {t("memberForm.family")}
          </label>
          <SearchSelect label={t("memberForm.family")} value={currentFamilyId} onChange={handleFamilyChange} options={userFamilies.map(({ id, name }) => ({ value: id, label: name }))} />
          <p className="text-xs text-teal-600/70 dark:text-teal-400/70 mt-1.5">
            {t("memberForm.familyHint")}
          </p>
        </motion.div>
      )}

      {!isEditing && userFamilies.length > 1 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 dark:border-stone-700 dark:bg-stone-800">
          <label htmlFor="elsewhere" className="mb-1 block text-base font-semibold text-stone-800 dark:text-stone-100">
            {tElsewhere("searchLabel")}
          </label>
          <p id="elsewhere-hint" className="mb-2 text-sm text-stone-600 dark:text-stone-300">{tElsewhere("searchHint")}</p>
          <input
            id="elsewhere"
            type="search"
            autoComplete="off"
            aria-describedby="elsewhere-hint"
            value={elsewhere}
            onChange={(event) => setElsewhere(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.preventDefault();
            }}
            className="block min-h-11 w-full rounded-xl border border-stone-300 bg-white px-4 text-base text-stone-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-100"
          />
          {/* Another family chosen above means other people to look for. */}
          <Elsewhere key={currentFamilyId} query={elsewhere} onFound={(person) => takeOver(person.id)} />
        </div>
      )}

      {/* Single-family context: just show a subtle label */}
      {(isEditing || userFamilies.length === 1) && userFamilies.some((f) => f.id === currentFamilyId) && (
        <motion.div
          variants={formSectionVariants}
          initial="hidden"
          animate="show"
          className="flex items-center gap-2 px-4 py-2.5 bg-stone-50/80 dark:bg-stone-800/40 rounded-xl border border-stone-200/60 dark:border-stone-700/40 text-sm text-stone-500 dark:text-stone-400"
        >
          <BookOpenText weight="duotone" className="size-4 text-teal-600 shrink-0 dark:text-teal-400" />
          <span>
            {t.rich(isEditing ? "memberForm.editingIn" : "memberForm.addingTo", {
              name: userFamilies.find((f) => f.id === currentFamilyId)?.name ?? "",
              b: (chunks) => <span className="font-semibold text-stone-700 dark:text-stone-200">{chunks}</span>,
            })}
          </span>
        </motion.div>
      )}

      <motion.div
        variants={formSectionVariants}
        initial="hidden"
        animate="show"
        className="bg-white/80 dark:bg-stone-800/80 p-5 sm:p-8 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-700/80"
      >
        <h3 className="text-lg sm:text-xl font-serif font-bold text-stone-800 mb-6 border-b border-stone-100 pb-4 flex items-center gap-2 dark:text-stone-100 dark:border-stone-700">
          <User weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
          {t("generalInformation")}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-1">
            <label htmlFor="field-fullname" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {memberT("fullName")} <span className="text-rose-500">*</span>
            </label>
            <input
              id="field-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              onBlur={(e) => checkDuplicates(e.target.value, birth.year)}
              className={inputClasses}
              placeholder={t("enterFullName")}
            />
            {checkingDuplicates && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                <CircleNotch className="size-3 animate-spin" />
                {t("checkingDuplicates")}
              </p>
            )}
            {!checkingDuplicates && duplicates.length > 0 && (
              <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-900/30">
                <p className="flex items-center gap-1.5 font-semibold text-amber-800 mb-2 dark:text-amber-300">
                  <Warning weight="duotone" className="size-4 shrink-0" />
                  {t("possibleDuplicates", { count: duplicates.length })}
                </p>
                <ul className="space-y-1.5">
                  {duplicates.map((d) => (
                    <li key={d.id} className="flex items-center gap-2 text-amber-900 dark:text-amber-300">
                      <User weight="duotone" className="size-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                      <span className="flex-1 truncate">
                        {d.full_name}
                        {d.birth_year ? ` (${d.birth_year})` : ""}
                      </span>
                      <a
                        href={`/dashboard/members/${d.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-amber-600 hover:text-teal-800 dark:text-amber-400 dark:hover:text-teal-300"
                        title={t("viewDetails")}
                      >
                        <ArrowSquareOut weight="duotone" className="size-3.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className={`md:col-span-1 ${rest}`}>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {t("otherNames")}
            </label>
            <input
              type="text"
              value={otherNames}
              onChange={(e) => setOtherNames(e.target.value)}
              className={inputClasses}
              placeholder={t("otherNamesPlaceholder")}
            />
          </div>

          <div>
            <label htmlFor="field-gender" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {memberT("gender")} <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <select
                id="field-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className={`${inputClasses} appearance-none`}
              >
                <option value="male">{memberT("male")}</option>
                <option value="female">{memberT("female")}</option>
                <option value="other">{memberT("other")}</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-stone-500 dark:text-stone-400">
                <GearSix weight="duotone" className="size-4" />
              </div>
            </div>
          </div>

          <div className="flex items-center sm:mt-7 mt-2">
            <label className="flex items-center gap-3 group">
              <div className="relative flex items-center">
                <input
                  type="checkbox"
                  checked={isInLaw}
                  onChange={(e) => setIsInLaw(e.target.checked)}
                  className="peer sr-only"
                />
                <div className="size-5 border-2 border-stone-300 rounded peer-checked:bg-teal-500 peer-checked:border-teal-500 transition-colors flex items-center justify-center dark:border-stone-600">
                  <motion.svg
                    initial={false}
                    animate={{
                      opacity: isInLaw ? 1 : 0,
                      scale: isInLaw ? 1 : 0.5,
                    }}
                    className="size-3 text-white pointer-events-none"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={4}
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </motion.svg>
                </div>
              </div>
              <span className="text-sm font-semibold text-stone-700 group-hover:text-teal-700 transition-colors dark:text-stone-200 dark:group-hover:text-teal-300">
                {t("inLaw")}
              </span>
            </label>
          </div>

          <div className={`${rest}`}>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {t("birthOrder")}
            </label>
            <input
              type="number"
              min="1"
              placeholder={t("birthOrderPlaceholder")}
              value={birthOrder}
              onChange={(e) =>
                setBirthOrder(e.target.value ? Number(e.target.value) : "")
              }
              className={inputClasses}
            />
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1">
              <Warning weight="duotone" className="size-3.5" aria-hidden="true" /> {t("leaveBlankIfUnknown")}
            </p>
          </div>

          <div className={`${rest}`}>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {t("generationNumber")}
            </label>
            <input
              type="number"
              min="1"
              placeholder={t("generationPlaceholder")}
              value={generation}
              onChange={(e) =>
                setGeneration(e.target.value ? Number(e.target.value) : "")
              }
              className={inputClasses}
            />
            <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1">
              <Warning weight="duotone" className="size-3.5" aria-hidden="true" /> {t("leaveBlankIfUnknown")}
            </p>
            {isEditing && (
              <label className="mt-2 flex items-start gap-2 text-xs text-stone-600 dark:text-stone-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={propagateDescendantGen}
                  onChange={(e) => setPropagateDescendantGen(e.target.checked)}
                  className="mt-0.5 rounded text-teal-600 focus:ring-teal-500 cursor-pointer size-3.5 dark:text-teal-400"
                />
                <span>{t("propagateDescendantGeneration")}</span>
              </label>
            )}
          </div>

          <div className={`md:col-span-2 mt-2 ${rest}`}>
            <label className="block text-sm font-semibold text-stone-700 mb-2.5 dark:text-stone-200">
              {t("avatar")}
            </label>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 bg-stone-50/50 p-4 rounded-xl border border-stone-100 dark:bg-stone-800/60 dark:border-stone-700">
              <div
                className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center text-xl font-bold text-white overflow-hidden shrink-0 shadow-md border-4 border-white
                  ${!avatarPreview ? (gender === "male" ? "bg-linear-to-br from-sky-400 to-sky-700" : gender === "female" ? "bg-linear-to-br from-rose-400 to-rose-700" : "bg-linear-to-br from-stone-400 to-stone-600") : ""}`}
              >
                {avatarPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarPreview}
                    alt={t("avatar")}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="opacity-90">
                    {fullName ? fullName.charAt(0).toUpperCase() : "?"}
                  </span>
                )}
              </div>
              <div className="flex-1 w-full">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setCropFile(file);
                          setCropOpen(true);
                        }
                      }}
                      className="absolute inset-0 w-full h-full opacity-0"
                    />
                    <button
                      type="button"
                      className="flex items-center gap-2 text-sm font-medium px-4 py-2 bg-amber-50 text-amber-700 border border-amber-200/50 hover:bg-teal-100 hover:border-teal-300 transition-colors rounded-lg dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800/50 dark:hover:bg-teal-900/40 dark:hover:border-teal-800"
                    >
                      <Images weight="duotone" className="size-4" />
                      {t("chooseNewAvatar")}
                    </button>
                  </div>
                  {avatarPreview && (
                    <button
                      type="button"
                      onClick={async () => {
                        // If an existing storage URL is present, parse its file path before deletion.
                        if (
                          initialData?.avatar_url &&
                          avatarUrl === initialData.avatar_url
                        ) {
                          try {
                            // Extract just the filename from the end of the URL
                            const _fileName = initialData.avatar_url
                              .split("/")
                              .pop();
                          } catch (err) {
                            console.error(
                              "Failed to parse avatar URL for deletion",
                              err,
                            );
                          }
                        }

                        setAvatarUrl("");
                        setAvatarFile(null);
                        setAvatarPreview(null);
                      }}
                      className="flex items-center gap-2 text-sm text-rose-600 hover:text-rose-700 font-medium px-4 py-2 border border-rose-200 rounded-lg bg-rose-50 hover:bg-rose-100 transition-colors dark:text-rose-400 dark:hover:text-rose-300 dark:border-rose-800 dark:bg-rose-900/30 dark:hover:bg-rose-900/40"
                    >
                      <Trash weight="duotone" className="size-4" />
                      {t("removeAvatar")}
                    </button>
                  )}
                </div>
                <p className="mt-2.5 text-xs text-stone-500 flex items-center gap-1.5 dark:text-stone-400">
                  <Warning weight="duotone" className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
                  {t("avatarHint")}
                </p>
              </div>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {t("solarBirthDate")}
            </label>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="number"
                placeholder={t("day")}
                min="1"
                max="31"
                value={birth.day}
                onChange={(e) => setBirth(withSolar(birth, { day: numberOrEmpty(e.target.value) }))}
                className={dateClasses}
              />
              <input
                type="number"
                placeholder={t("month")}
                min="1"
                max="12"
                value={birth.month}
                onChange={(e) => setBirth(withSolar(birth, { month: numberOrEmpty(e.target.value) }))}
                className={dateClasses}
              />
              <input
                type="number"
                placeholder={t("year")}
                value={birth.year}
                onChange={(e) => setBirth(withSolar(birth, { year: numberOrEmpty(e.target.value) }))}
                onBlur={(e) => checkDuplicates(fullName, e.target.value ? Number(e.target.value) : "")}
                className={dateClasses}
              />
            </div>
          </div>

          <div className={`md:col-span-2 ${rest}`}>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {t("lunarBirthDate")}
              <span className="text-xs font-normal text-stone-500 dark:text-stone-400 ml-1">({t("optional")})</span>
            </label>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="number"
                placeholder={t("lunarDay")}
                min="1"
                max="30"
                value={birth.lunarDay}
                onChange={(e) => setBirth(withLunar(birth, { lunarDay: numberOrEmpty(e.target.value) }))}
                className={dateClasses}
              />
              <input
                type="number"
                placeholder={t("lunarMonth")}
                min="1"
                max="12"
                value={birth.lunarMonth}
                onChange={(e) => setBirth(withLunar(birth, { lunarMonth: numberOrEmpty(e.target.value) }))}
                className={dateClasses}
              />
              <input
                type="number"
                placeholder={t("lunarYear")}
                value={birth.lunarYear}
                onChange={(e) => setBirth(withLunar(birth, { lunarYear: numberOrEmpty(e.target.value) }))}
                className={dateClasses}
              />
            </div>
            <label className="flex items-center gap-2 mt-2 text-xs font-medium text-stone-600 cursor-pointer select-none dark:text-stone-300">
              <input
                type="checkbox"
                checked={birth.lunarIsLeap}
                onChange={(e) => setBirth(withLunar(birth, { lunarIsLeap: e.target.checked }))}
                className="size-4 accent-teal-600 rounded"
              />
              {t("lunarLeapMonth")}
            </label>
          </div>

          <label className={`md:col-span-2 ${rest}`}>
            <span className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {t("birthHour")}
              <span className="text-xs font-normal text-stone-500 dark:text-stone-400 ml-1">({t("optional")})</span>
            </span>
            <HourSelect value={birthHour} onChange={setBirthHour} className="input-base min-h-11 w-full" />
          </label>

          <div className="md:col-span-2 bg-stone-50/50 p-5 rounded-2xl border border-stone-200/60 shadow-xs dark:bg-stone-800/60 dark:border-stone-700/60">
            <div className="flex flex-col gap-4">
              <label className="flex items-center gap-3 group">
                <div className="relative flex items-center">
                  <input
                    type="checkbox"
                    checked={isDeceased}
                    onChange={(e) => {
                      setIsDeceased(e.target.checked);
                      if (!e.target.checked) {
                        setDeath(EMPTY_DUAL_DATE);
                      }
                    }}
                    className="peer sr-only"
                  />
                  <div className="size-5 border-2 border-stone-300 rounded peer-checked:bg-stone-600 peer-checked:border-stone-600 transition-colors flex items-center justify-center dark:border-stone-600">
                    <motion.svg
                      initial={false}
                      animate={{
                        opacity: isDeceased ? 1 : 0,
                        scale: isDeceased ? 1 : 0.5,
                      }}
                      className="size-3 text-white pointer-events-none"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={4}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </motion.svg>
                  </div>
                </div>
                <span className="text-sm font-semibold text-stone-700 group-hover:text-stone-900 transition-colors dark:text-stone-200 dark:group-hover:text-stone-100">
                  {t("deceased")}
                </span>
              </label>
            </div>

            <AnimatePresence>
              {isDeceased && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: 20 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  className="overflow-hidden"
                >
                  <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                    {t("deathDate")}
                  </label>
                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <input
                      type="number"
                      placeholder={t("day")}
                      min="1"
                      max="31"
                      value={death.day}
                      onChange={(e) => setDeath(withSolar(death, { day: numberOrEmpty(e.target.value) }))}
                      className={dateClasses}
                    />
                    <input
                      type="number"
                      placeholder={t("month")}
                      min="1"
                      max="12"
                      value={death.month}
                      onChange={(e) => setDeath(withSolar(death, { month: numberOrEmpty(e.target.value) }))}
                      className={dateClasses}
                    />
                    <input
                      type="number"
                      placeholder={t("year")}
                      value={death.year}
                      onChange={(e) => setDeath(withSolar(death, { year: numberOrEmpty(e.target.value) }))}
                      className={dateClasses}
                    />
                  </div>

                  <label className="block text-sm font-semibold text-stone-700 mt-4 mb-1.5 dark:text-stone-200">
                    {t("lunarDeathDate")}
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <input
                      type="number"
                      placeholder={t("lunarDay")}
                      min="1"
                      max="30"
                      value={death.lunarDay}
                      onChange={(e) => setDeath(withLunar(death, { lunarDay: numberOrEmpty(e.target.value) }))}
                      className={dateClasses}
                    />
                    <input
                      type="number"
                      placeholder={t("lunarMonth")}
                      min="1"
                      max="12"
                      value={death.lunarMonth}
                      onChange={(e) => setDeath(withLunar(death, { lunarMonth: numberOrEmpty(e.target.value) }))}
                      className={dateClasses}
                    />
                    <input
                      type="number"
                      placeholder={t("lunarYear")}
                      value={death.lunarYear}
                      onChange={(e) => setDeath(withLunar(death, { lunarYear: numberOrEmpty(e.target.value) }))}
                      className={dateClasses}
                    />
                  </div>
                  <label className="flex items-center gap-2 mt-2 text-xs font-medium text-stone-600 cursor-pointer select-none dark:text-stone-300">
                    <input
                      type="checkbox"
                      checked={death.lunarIsLeap}
                      onChange={(e) => setDeath(withLunar(death, { lunarIsLeap: e.target.checked }))}
                      className="size-4 accent-teal-600 rounded"
                    />
                    {t("lunarLeapMonth")}
                  </label>
                </motion.div>


              )}
            </AnimatePresence>
          </div>

          <div className={`md:col-span-2 ${rest}`}>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {memberT("notes")}
            </label>
            <RichNoteEditor
              value={note}
              onChange={setNote}
              placeholder={t("notesPlaceholder")}
            />
          </div>
        </div>
      </motion.div>

      {!isEditing && (
        <motion.div
          variants={formSectionVariants}
          initial="hidden"
          animate="show"
          className="bg-white/80 dark:bg-stone-800/80 p-5 sm:p-8 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-700/80"
        >
          <h3 className="text-lg sm:text-xl font-serif font-bold text-stone-800 mb-2 flex items-center gap-2 dark:text-stone-100">
            <UsersThree weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
            {t("memberForm.relatives")}
          </h3>
          <p className="mb-6 border-b border-stone-100 pb-4 text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">{t("memberForm.relativesHint")}</p>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <PersonSearchField
              label={t("memberForm.parent")}
              value={parents[0]}
              onChange={(person) => {
                setParents([person, parents[1]]);
                if (person?.generation != null && generation === "") setGeneration(person.generation + 1);
              }}
              excludeIds={relativeIds}
            />
            <PersonSearchField
              label={t("memberForm.otherParent")}
              value={parents[1]}
              onChange={(person) => {
                setParents([parents[0], person]);
                if (person?.generation != null && generation === "") setGeneration(person.generation + 1);
              }}
              excludeIds={relativeIds}
            />
            <PersonSearchField
              label={t("memberForm.spouse")}
              value={spouse}
              onChange={(person) => {
                setSpouse(person);
                if (person?.generation != null && generation === "") setGeneration(person.generation);
              }}
              excludeIds={relativeIds}
            />
          </div>
        </motion.div>
      )}

      {!everything && (
        <button
          type="button"
          onClick={() => setEverything(true)}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-teal-400 px-4 py-3 text-base font-semibold text-teal-700 transition-colors hover:bg-teal-50 dark:border-teal-700 dark:text-teal-300 dark:hover:bg-stone-800"
        >
          <CaretDown weight="bold" className="size-4" aria-hidden="true" />
          {t("memberForm.showEverything")}
        </button>
      )}

      {/* Extended Profile Section */}
      <motion.div
        variants={formSectionVariants}
        initial="hidden"
        animate="show"
        transition={{ delay: 0.05 }}
        className={`${rest} bg-white/80 dark:bg-stone-800/80 p-5 sm:p-8 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-700/80`}
      >
        <h3 className="text-lg sm:text-xl font-serif font-bold text-stone-800 mb-6 border-b border-stone-100 pb-4 flex items-center gap-2 dark:text-stone-100 dark:border-stone-700">
          <BookOpenText weight="duotone" className="size-5 text-teal-600 dark:text-teal-400" />
          {t("extendedProfile")}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-2">
            <label htmlFor="field-hometown" className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {memberT("hometown")}
            </label>
            <PlaceInput id="field-hometown" value={placeOfBirth} onChange={setPlaceOfBirth} className={inputClasses} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {memberT("birthName")}
            </label>
            <input
              type="text"
              value={birthName}
              onChange={(e) => setBirthName(e.target.value)}
              className={inputClasses}
              placeholder={t("memberForm.birthNamePlaceholder")}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {memberT("commonName")}
            </label>
            <input
              type="text"
              value={commonName}
              onChange={(e) => setCommonName(e.target.value)}
              className={inputClasses}
              placeholder={t("memberForm.commonNamePlaceholder")}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              <span className="flex items-center gap-1.5"><Cross weight="duotone" className="size-3.5" />{memberT("religion")}</span>
            </label>
            <div className="relative">
              <select
                value={religion}
                onChange={(e) => setReligion(e.target.value as Religion)}
                className={`${inputClasses} appearance-none`}
              >
                <option value="none">{t("religionNone")}</option>
                <option value="buddhist">{memberT("buddhist")}</option>
                <option value="catholic">{memberT("catholic")}</option>
                <option value="protestant">{memberT("protestant")}</option>
                <option value="islam">{memberT("islam")}</option>
                <option value="cao_dai">{memberT("caoDai")}</option>
                <option value="hoa_hao">{memberT("hoaHao")}</option>
                <option value="other">{memberT("otherReligion")}</option>
              </select>
            </div>
          </div>

          {religion === "catholic" && (
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("saintName")}
              </label>
              <input
                type="text"
                value={saintName}
                onChange={(e) => setSaintName(e.target.value)}
                className={inputClasses}
                placeholder={t("memberForm.saintNamePlaceholder")}
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              <span className="flex items-center gap-1.5"><StarFour weight="duotone" className="size-3.5" />{memberT("religiousTitle")}</span>
            </label>
            <input
              type="text"
              value={religiousTitle}
              onChange={(e) => setReligiousTitle(e.target.value)}
              className={inputClasses}
              placeholder={t("memberForm.religiousTitlePlaceholder")}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              <span className="flex items-center gap-1.5"><Briefcase weight="duotone" className="size-3.5" />{memberT("civilTitle")}</span>
            </label>
            <input
              type="text"
              value={civilTitle}
              onChange={(e) => setCivilTitle(e.target.value)}
              className={inputClasses}
              placeholder={t("memberForm.civilTitlePlaceholder")}
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
              {memberT("biography")}
            </label>
            {isEditing && initialData?.id && (
              <BiographyDraftButton
                personId={initialData.id}
                onDraft={(draft) => setCareerDescription((text) => (text.trim() ? `${text.trimEnd()}\n\n${draft}` : draft))}
              />
            )}
            <RichNoteEditor
              value={careerDescription}
              onChange={setCareerDescription}
              placeholder={t("memberForm.biographyPlaceholder")}
            />
          </div>
        </div>
      </motion.div>

      {/* Collapsible Extended Sections */}
      <motion.div
        variants={formSectionVariants}
        initial="hidden"
        animate="show"
        transition={{ delay: 0.06 }}
        className={`${rest} space-y-4`}
      >
        <CollapsibleSection title={memberT("sectionOccupation")}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("occupationDetail")}
              </label>
              <input
                type="text"
                value={occupationDetail}
                onChange={(e) => setOccupationDetail(e.target.value)}
                className={inputClasses}
                placeholder={t("memberForm.occupationDetailPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("company")}
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className={inputClasses}
                placeholder={t("memberForm.companyPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("positionTitle")}
              </label>
              <input
                type="text"
                value={positionTitle}
                onChange={(e) => setPositionTitle(e.target.value)}
                className={inputClasses}
                placeholder={t("memberForm.positionPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("educationLevel")}
              </label>
              <div className="relative">
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className={`${inputClasses} appearance-none`}
                >
                  <option value="">— {t("selectEducation")} —</option>
                  <option value="Tiểu học">{t("memberForm.education.elementary")}</option>
                  <option value="THCS">{t("memberForm.education.middleSchool")}</option>
                  <option value="THPT">{t("memberForm.education.highSchool")}</option>
                  <option value="Cao đẳng">{t("memberForm.education.college")}</option>
                  <option value="Đại học">{t("memberForm.education.university")}</option>
                  <option value="Thạc sĩ">{t("memberForm.education.masters")}</option>
                  <option value="Tiến sĩ">{t("memberForm.education.doctorate")}</option>
                  <option value="Khác">{memberT("other")}</option>
                </select>
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("schoolName")}
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className={inputClasses}
                placeholder={t("memberForm.schoolPlaceholder")}
              />
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title={memberT("sectionPersonal")}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("hobbies")}
              </label>
              <textarea
                value={hobbies}
                onChange={(e) => setHobbies(e.target.value)}
                className={inputClasses}
                rows={3}
                placeholder={t("memberForm.hobbiesPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("lastWords")}
              </label>
              <textarea
                value={lastWords}
                onChange={(e) => setLastWords(e.target.value)}
                className={inputClasses}
                rows={3}
                placeholder={t("memberForm.lastWordsPlaceholder")}
              />
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title={memberT("sectionContact")}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("personalEmail")}
              </label>
              <input
                type="email"
                value={personalEmail}
                onChange={(e) => setPersonalEmail(e.target.value)}
                className={inputClasses}
                placeholder="email@example.com"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                {memberT("address")}
              </label>
              <PlaceInput
                label={memberT("address")}
                value={address}
                onChange={setAddress}
                className={inputClasses}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                Facebook
              </label>
              <input
                type="text"
                value={socialFacebook}
                onChange={(e) => setSocialFacebook(e.target.value)}
                className={inputClasses}
                placeholder={t("memberForm.facebookPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                Zalo
              </label>
              <input
                type="text"
                value={socialZalo}
                onChange={(e) => setSocialZalo(e.target.value)}
                className={inputClasses}
                placeholder={t("memberForm.zaloPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5 dark:text-stone-200">
                TikTok
              </label>
              <input
                type="text"
                value={socialTiktok}
                onChange={(e) => setSocialTiktok(e.target.value)}
                className={inputClasses}
                placeholder={t("memberForm.tiktokPlaceholder")}
              />
            </div>
          </div>
        </CollapsibleSection>
      </motion.div>

      {/* Private Information Section (Admin Only) */}
      {isAdmin && everything && (
        <motion.div
          variants={formSectionVariants}
          initial="hidden"
          animate="show"
          transition={{ delay: 0.1 }}
          className="bg-linear-to-br from-amber-50/80 to-stone-50/80 p-5 sm:p-8 rounded-2xl border border-amber-200/50 shadow-sm relative overflow-hidden dark:border-amber-800/50 dark:from-amber-950/40 dark:to-stone-800"
        >
          {/* Decorative Background Icon */}
          <Lock weight="duotone" className="absolute -right-6 -bottom-6 w-32 h-32 text-amber-500/5 rotate-12" />

          <h3 className="text-lg sm:text-xl font-serif font-bold text-amber-900 mb-6 border-b border-amber-200/50 pb-4 flex items-center gap-2 relative z-10 dark:text-amber-300 dark:border-amber-800/50">
            <span className="p-1.5 bg-amber-100/80 text-amber-700 rounded-lg shadow-xs dark:bg-amber-900/40 dark:text-amber-300">
              <Lock weight="duotone" className="size-4" />
            </span>
            <span>{t("privateInformation")}</span>
            <span className="text-xs ml-auto sm:ml-2 font-bold bg-amber-200/80 text-amber-800 uppercase tracking-wider px-2.5 py-1 rounded-md shadow-xs border border-amber-300/60 dark:bg-amber-900/50 dark:text-amber-300 dark:border-amber-800/60">
              {t("adminOnly")}
            </span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5 dark:text-amber-300">
                <Phone weight="duotone" className="size-4" /> {memberT("phone")}
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                disabled={isDeceased}
                placeholder={t("memberForm.phonePlaceholder")}
                className={`${inputClasses} disabled:bg-stone-100 disabled:text-stone-400 disabled:cursor-not-allowed dark:disabled:bg-stone-700`}
              />
              {isDeceased && (
                <p className="text-xs font-medium text-rose-500 mt-1.5 flex items-center gap-1">
                  <Warning weight="duotone" className="size-3" />
                  {t("memberForm.deceasedPhoneDisabled")}
                </p>
              )}
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5 dark:text-amber-300">
                <Briefcase weight="duotone" className="size-4" /> {memberT("occupation")}
              </label>
              <input
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder={t("memberForm.occupationPlaceholder")}
                className={inputClasses}
              />
            </div>

            <div className="md:col-span-2">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5 dark:text-amber-300">
                <MapPin weight="duotone" className="size-4" /> {memberT("residence")}
              </label>
              <PlaceInput
                label={memberT("residence")}
                value={currentResidence}
                onChange={setCurrentResidence}
                className={inputClasses}
              />
            </div>

            {branches.length > 0 && (
              <div className="md:col-span-2">
                <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5 dark:text-amber-300">
                  {memberT("branch")}
                </label>
                <div className="relative">
                  <SearchSelect label={memberT("branch")} value={branchId} onChange={setBranchId} options={branches.map(({ id, name }) => ({ value: id, label: name }))} empty={memberT("noBranch")} className={inputClasses} />
                </div>
              </div>
            )}

            <div className="md:col-span-2">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5 dark:text-amber-300">
                <Eye weight="duotone" className="size-4" /> {t("publicVisibility")}
              </label>
              <div className="relative">
                <select
                  value={isDeceased ? "public" : privacyLevel}
                  onChange={(e) => setPrivacyLevel(e.target.value as PrivacyLevel)}
                  disabled={isDeceased}
                  className={`${inputClasses} appearance-none disabled:bg-stone-100 disabled:text-stone-400 disabled:cursor-not-allowed dark:disabled:bg-stone-700`}
                >
                  <option value="public">{t("visibilityPublic")}</option>
                  <option value="masked">{t("visibilityMasked")}</option>
                  <option value="private">{t("visibilityPrivate")}</option>
                </select>
              </div>
              {isDeceased && (
                <p className="text-xs font-medium text-amber-700 mt-1.5 flex items-center gap-1 dark:text-amber-300">
                  <Warning weight="duotone" className="size-3" />
                  {t("deceasedAlwaysPublic")}
                </p>
              )}
            </div>

            {!isDeceased && (
              <div className="md:col-span-2">
                <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5 dark:text-amber-300">
                  <Lock weight="duotone" className="size-4 text-amber-700 dark:text-amber-300" aria-hidden="true" /> {memberT("nationalId")}
                </label>
                <input
                  type="text"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  placeholder={t("memberForm.nationalIdPlaceholder")}
                  maxLength={12}
                  className={inputClasses}
                />
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                  {t("nationalIdHint")}
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="text-rose-700 text-sm font-medium bg-rose-50 border border-rose-200 p-4 rounded-xl flex items-start gap-3 shadow-sm dark:text-rose-300 dark:bg-rose-900/30 dark:border-rose-800"
          >
            <Warning weight="duotone" className="size-5 shrink-0 mt-0.5" />
            <p>{error}</p>
          </motion.div>
        )}

        {planLimit && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="rounded-xl border border-amber-200 dark:border-amber-700/50 bg-gradient-to-r from-amber-50 to-teal-50 dark:from-amber-900/20 dark:to-teal-900/20 p-4 mt-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
          >
            <div>
              <p className="font-semibold text-sm text-stone-800 dark:text-stone-100">
                {t("memberForm.planLimitTitle")}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                {t("memberForm.planLimitHint")}
              </p>
            </div>
            <UpgradeProButton compact className="bg-teal-600 hover:bg-teal-700 text-white shrink-0" />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        variants={formSectionVariants}
        initial="hidden"
        animate="show"
        transition={{ delay: 0.2 }}
        className="flex justify-end gap-3 sm:gap-4 pt-6"
      >
        {isMobile ? (
          <div className="sticky bottom-0 z-30 bg-white/95 dark:bg-stone-900/95 backdrop-blur border-t border-stone-200 dark:border-stone-700 px-4 py-3 pb-[env(safe-area-inset-bottom)] flex gap-2 shadow-lg">
            <button
              type="button"
              onClick={() => (onCancel ? onCancel() : router.back())}
              disabled={loading}
              className="flex-1 min-h-11 px-4 py-2.5 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 rounded-xl font-medium hover:bg-stone-200 dark:hover:bg-stone-700 disabled:opacity-50 transition-colors"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              form="member-form"
              disabled={loading}
              className="flex-1 min-h-11 px-4 py-2.5 bg-teal-600 text-white rounded-xl font-semibold hover:bg-teal-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              {loading && <CircleNotch className="size-4 animate-spin" />}
              {loading
                ? t("saving")
                : isEditing
                  ? t("saveChanges")
                  : t("addMember")}
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => (onCancel ? onCancel() : router.back())}
              className="btn"
            >
              {t("cancel")}
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading && <CircleNotch className="size-4 animate-spin" />}
              {loading
                ? t("saving")
                : isEditing
                  ? t("saveChanges")
                  : t("addMember")}
            </button>
          </>
        )}
      </motion.div>

      {/* Avatar crop (upload → crop → zoom → confirm → save) */}
      <AvatarCropDialog
        open={cropOpen}
        file={cropFile}
        onCancel={() => {
          setCropOpen(false);
          setCropFile(null);
        }}
        onConfirm={(cropped) => {
          if (blobUrlRef.current) {
            URL.revokeObjectURL(blobUrlRef.current);
          }
          const newBlobUrl = URL.createObjectURL(cropped);
          blobUrlRef.current = newBlobUrl;
          setAvatarFile(cropped);
          setAvatarPreview(newBlobUrl);
          setCropOpen(false);
          setCropFile(null);
        }}
      />
      </fieldset>
    </form>
  );
}
