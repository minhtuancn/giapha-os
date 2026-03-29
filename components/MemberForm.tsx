"use client";

import { logAudit } from "@/utils/auditLog";
import RichNoteEditor from "@/components/RichNoteEditor";
import { Gender, Person, PrivacyLevel, Religion } from "@/types";
import { getClientStorage } from "@/lib/storage/client";
import { apiClient } from "@/utils/api/client";
import { AnimatePresence, motion, Variants } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  Briefcase,
  Cross,
  ExternalLink,
  Eye,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
  Phone,
  Settings2,
  Star,
  Trash2,
  User,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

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
  initialData?: Person;
  isEditing?: boolean;
  isAdmin?: boolean;
  branches?: Array<{ id: string; name: string }>;
  /** Called with the saved person's ID after a successful save. Overrides default router.push. */
  onSuccess?: (personId: string) => void;
  /** Called when user clicks Cancel. Overrides default router.back(). */
  onCancel?: () => void;
}

export default function MemberForm({
  initialData,
  isEditing = false,
  isAdmin = false,
  branches = [],
  onSuccess,
  onCancel,
}: MemberFormProps) {
  const router = useRouter();
  const t = useTranslations("members");
  // Storage provider for avatar uploads
  const storage = getClientStorage();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form states
  const [fullName, setFullName] = useState(initialData?.full_name || "");
  const [otherNames, setOtherNames] = useState(initialData?.other_names || "");
  const [gender, setGender] = useState<Gender>(initialData?.gender || "male");
  const [birthYear, setBirthYear] = useState<number | "">(
    initialData?.birth_year || "",
  );
  const [birthMonth, setBirthMonth] = useState<number | "">(
    initialData?.birth_month || "",
  );
  const [birthDay, setBirthDay] = useState<number | "">(
    initialData?.birth_day || "",
  );

  const [deathYear, setDeathYear] = useState<number | "">(
    initialData?.death_year || "",
  );
  const [deathMonth, setDeathMonth] = useState<number | "">(
    initialData?.death_month || "",
  );
  const [deathDay, setDeathDay] = useState<number | "">(
    initialData?.death_day || "",
  );

  // Lunar date fields (âm lịch)
  const [lunarBirthMonth, setLunarBirthMonth] = useState<number | "">(
    initialData?.lunar_birth_month || "",
  );
  const [lunarBirthDay, setLunarBirthDay] = useState<number | "">(
    initialData?.lunar_birth_day || "",
  );
  const [lunarDeathMonth, setLunarDeathMonth] = useState<number | "">(
    initialData?.lunar_death_month || "",
  );
  const [lunarDeathDay, setLunarDeathDay] = useState<number | "">(
    initialData?.lunar_death_day || "",
  );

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

  const [avatarUrl, setAvatarUrl] = useState(initialData?.avatar_url || "");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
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

    if (!isValidDate(birthDay, birthMonth, birthYear)) {
      setError("Ngày sinh không hợp lệ. Vui lòng kiểm tra lại.");
      setLoading(false);
      return;
    }

    if (isDeceased && !isValidDate(deathDay, deathMonth, deathYear)) {
      setError("Ngày mất không hợp lệ. Vui lòng kiểm tra lại.");
      setLoading(false);
      return;
    }

    if (
      isDeceased &&
      birthYear !== "" &&
      deathYear !== "" &&
      deathYear < birthYear
    ) {
      setError("Năm mất phải lớn hơn hoặc bằng năm sinh.");
      setLoading(false);
      return;
    }

    try {
      let finalAvatarUrl = avatarUrl;

      // 0. Handle Avatar Upload if a new file is selected (still using Supabase Storage)
      if (avatarFile) {
        // Delete old avatar from storage if it exists
        if (initialData?.avatar_url) {
          try {
            const oldFileName = initialData.avatar_url.split("/").pop();
            if (oldFileName) {
              await storage.delete("avatars", [oldFileName]);
            }
          } catch (err) {
            console.error("Failed to delete old avatar:", err);
          }
        }

        const fileExt = avatarFile.name.split(".").pop();
        const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`;
        const filePath = `${fileName}`;

        const result = await storage.upload("avatars", filePath, avatarFile);
        if (result.error) throw new Error(result.error);

        finalAvatarUrl = result.url!;
      }

      // 1. Prepare public data
      const personData = {
        full_name: fullName,
        gender,
        birth_year: birthYear === "" ? null : Number(birthYear),
        birth_month: birthMonth === "" ? null : Number(birthMonth),
        birth_day: birthDay === "" ? null : Number(birthDay),
        death_year: isDeceased && deathYear !== "" ? Number(deathYear) : null,
        death_month:
          isDeceased && deathMonth !== "" ? Number(deathMonth) : null,
        death_day: isDeceased && deathDay !== "" ? Number(deathDay) : null,
        lunar_birth_month: lunarBirthMonth === "" ? null : Number(lunarBirthMonth),
        lunar_birth_day: lunarBirthDay === "" ? null : Number(lunarBirthDay),
        lunar_death_month: isDeceased && lunarDeathMonth !== "" ? Number(lunarDeathMonth) : null,
        lunar_death_day: isDeceased && lunarDeathDay !== "" ? Number(lunarDeathDay) : null,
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
        
        await logAudit({
          personId,
          personName: fullName,
          action: "update",
          fieldChanged: "profile",
          oldValue: initialData?.full_name,
          newValue: fullName,
        });
      } else {
        // Use API client for CREATE
        const response = await apiClient.post("/api/v1/persons", personData);
        if (response.error) throw response.error;
        
        const newPerson = (response.data as any)?.person;
        if (!newPerson?.id) throw new Error("No person ID returned from API");
        
        personId = newPerson.id;
        await logAudit({
          personId,
          personName: fullName,
          action: "create",
        });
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
          throw new Error("Failed to save private details: " + response.error.message);
        }
      }

      // After save: use callback if provided, otherwise fall back to page navigation
      if (!personId)
        throw new Error("Không lấy được ID thành viên sau khi lưu.");
      if (onSuccess) {
        onSuccess(personId);
      } else {
        router.push("/dashboard/members/" + personId);
        router.refresh();
      }
    } catch (err) {
      console.error("Error saving member:", err);
      setError((err as Error).message || "Failed to save member");
    } finally {
      setLoading(false);
    }
  };

  const formSectionVariants: Variants = {
    hidden: { opacity: 0, y: 10 },
    show: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 300, damping: 24 },
    },
  };

  const inputClasses =
    "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-500 dark:placeholder-stone-400 block w-full rounded-xl border border-stone-300 shadow-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:bg-white dark:focus:bg-stone-800 text-sm px-4 py-3 transition-all outline-none!";

  return (
    <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
      <motion.div
        variants={formSectionVariants}
        initial="hidden"
        animate="show"
        className="bg-white/80 dark:bg-stone-800/80 p-5 sm:p-8 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-700/80"
      >
        <h3 className="text-lg sm:text-xl font-serif font-bold text-stone-800 mb-6 border-b border-stone-100 pb-4 flex items-center gap-2">
          <User className="size-5 text-amber-600" />
          Thông tin chung
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="md:col-span-1">
            <label htmlFor="field-fullname" className="block text-sm font-semibold text-stone-700 mb-1.5">
              Họ và Tên <span className="text-red-500">*</span>
            </label>
            <input
              id="field-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              onBlur={(e) => checkDuplicates(e.target.value, birthYear)}
              className={inputClasses}
              placeholder="Nhập họ và tên..."
            />
            {checkingDuplicates && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-400">
                <Loader2 className="size-3 animate-spin" />
                Đang kiểm tra trùng lặp...
              </p>
            )}
            {!checkingDuplicates && duplicates.length > 0 && (
              <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">
                <p className="flex items-center gap-1.5 font-semibold text-amber-800 mb-2">
                  <AlertTriangle className="size-4 shrink-0" />
                  Có thể trùng lặp: tìm thấy {duplicates.length} thành viên tương tự:
                </p>
                <ul className="space-y-1.5">
                  {duplicates.map((d) => (
                    <li key={d.id} className="flex items-center gap-2 text-amber-900">
                      <User className="size-3.5 shrink-0 text-amber-600" />
                      <span className="flex-1 truncate">
                        {d.full_name}
                        {d.birth_year ? ` (${d.birth_year})` : ""}
                      </span>
                      <a
                        href={`/dashboard/members/${d.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 text-amber-600 hover:text-amber-800"
                        title="Xem chi tiết"
                      >
                        <ExternalLink className="size-3.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="md:col-span-1">
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Tên gọi khác
            </label>
            <input
              type="text"
              value={otherNames}
              onChange={(e) => setOtherNames(e.target.value)}
              className={inputClasses}
              placeholder="Nickname, tên thánh, bí danh..."
            />
          </div>

          <div>
            <label htmlFor="field-gender" className="block text-sm font-semibold text-stone-700 mb-1.5">
              Giới tính <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <select
                id="field-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className={`${inputClasses} appearance-none`}
              >
                <option value="male">Nam</option>
                <option value="female">Nữ</option>
                <option value="other">Khác</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-stone-500">
                <Settings2 className="size-4" />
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
                <div className="size-5 border-2 border-stone-300 rounded peer-checked:bg-amber-500 peer-checked:border-amber-500 transition-colors flex items-center justify-center">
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
              <span className="text-sm font-semibold text-stone-700 group-hover:text-amber-700 transition-colors">
                Là con Dâu hoặc con Rể
              </span>
            </label>
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Thứ tự sinh trong gia đình
            </label>
            <input
              type="number"
              min="1"
              placeholder="Ví dụ: 1 (con trưởng), 2 (con thứ hai)..."
              value={birthOrder}
              onChange={(e) =>
                setBirthOrder(e.target.value ? Number(e.target.value) : "")
              }
              className={inputClasses}
            />
            <p className="mt-1.5 text-xs text-stone-400 flex items-center gap-1">
              <span>💡</span> Để trống nếu không rõ
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Thuộc đời thứ
            </label>
            <input
              type="number"
              min="1"
              placeholder="Ví dụ: 1, 2, 3..."
              value={generation}
              onChange={(e) =>
                setGeneration(e.target.value ? Number(e.target.value) : "")
              }
              className={inputClasses}
            />
            <p className="mt-1.5 text-xs text-stone-400 flex items-center gap-1">
              <span>💡</span> Để trống nếu không rõ
            </p>
          </div>

          <div className="md:col-span-2 mt-2">
            <label className="block text-sm font-semibold text-stone-700 mb-2.5">
              Ảnh đại diện
            </label>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 bg-stone-50/50 p-4 rounded-xl border border-stone-100">
              <div
                className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center text-xl font-bold text-white overflow-hidden shrink-0 shadow-md border-4 border-white
                  ${!avatarPreview ? (gender === "male" ? "bg-linear-to-br from-sky-400 to-sky-700" : gender === "female" ? "bg-linear-to-br from-rose-400 to-rose-700" : "bg-linear-to-br from-stone-400 to-stone-600") : ""}`}
              >
                {avatarPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarPreview}
                    alt="Avatar preview"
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
                          if (blobUrlRef.current) {
                            URL.revokeObjectURL(blobUrlRef.current);
                          }
                          const newBlobUrl = URL.createObjectURL(file);
                          blobUrlRef.current = newBlobUrl;
                          setAvatarFile(file);
                          setAvatarPreview(newBlobUrl);
                        }
                      }}
                      className="absolute inset-0 w-full h-full opacity-0"
                    />
                    <button
                      type="button"
                      className="flex items-center gap-2 text-sm font-medium px-4 py-2 bg-amber-50 text-amber-700 border border-amber-200/50 hover:bg-amber-100 hover:border-amber-300 transition-colors rounded-lg"
                    >
                      <ImageIcon className="size-4" />
                      Chọn ảnh mới
                    </button>
                  </div>
                  {avatarPreview && (
                    <button
                      type="button"
                      onClick={async () => {
                        // If there is an existing URL from Supabase, try to extract the file path to delete it
                        if (
                          initialData?.avatar_url &&
                          avatarUrl === initialData.avatar_url
                        ) {
                          try {
                            // Extract just the filename from the end of the URL
                            const fileName = initialData.avatar_url
                              .split("/")
                              .pop();
                            if (fileName) {
                              const { error: removeError } =
                                await storage.delete("avatars", [fileName]);
                              if (removeError) {
                                console.error(
                                  "Error removing avatar from storage:",
                                  removeError,
                                );
                              }
                            }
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
                      className="flex items-center gap-2 text-sm text-rose-600 hover:text-rose-700 font-medium px-4 py-2 border border-rose-200 rounded-lg bg-rose-50 hover:bg-rose-100 transition-colors"
                    >
                      <Trash2 className="size-4" />
                      Xóa ảnh
                    </button>
                  )}
                </div>
                <p className="mt-2.5 text-xs text-stone-500 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-stone-400" />
                  Hỗ trợ PNG, JPG, GIF tối đa 5MB.
                </p>
              </div>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Ngày sinh dương lịch
            </label>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="number"
                placeholder="Ngày"
                min="1"
                max="31"
                value={birthDay}
                onChange={(e) =>
                  setBirthDay(e.target.value ? Number(e.target.value) : "")
                }
                className={inputClasses}
              />
              <input
                type="number"
                placeholder="Tháng"
                min="1"
                max="12"
                value={birthMonth}
                onChange={(e) =>
                  setBirthMonth(e.target.value ? Number(e.target.value) : "")
                }
                className={inputClasses}
              />
              <input
                type="number"
                placeholder="Năm"
                value={birthYear}
                onChange={(e) =>
                  setBirthYear(e.target.value ? Number(e.target.value) : "")
                }
                onBlur={(e) => checkDuplicates(fullName, e.target.value ? Number(e.target.value) : "")}
                className={inputClasses}
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Ngày sinh âm lịch
              <span className="text-xs font-normal text-stone-400 ml-1">(tùy chọn)</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                placeholder="Ngày âm"
                min="1"
                max="30"
                value={lunarBirthDay}
                onChange={(e) =>
                  setLunarBirthDay(e.target.value ? Number(e.target.value) : "")
                }
                className={inputClasses}
              />
              <input
                type="number"
                placeholder="Tháng âm"
                min="1"
                max="12"
                value={lunarBirthMonth}
                onChange={(e) =>
                  setLunarBirthMonth(e.target.value ? Number(e.target.value) : "")
                }
                className={inputClasses}
              />
            </div>
          </div>

          <div className="md:col-span-2 bg-stone-50/50 p-5 rounded-2xl border border-stone-200/60 shadow-xs">
            <div className="flex flex-col gap-4">
              <label className="flex items-center gap-3 group">
                <div className="relative flex items-center">
                  <input
                    type="checkbox"
                    checked={isDeceased}
                    onChange={(e) => {
                      setIsDeceased(e.target.checked);
                      if (!e.target.checked) {
                        setDeathYear("");
                        setDeathMonth("");
                        setDeathDay("");
                        setLunarDeathMonth("");
                        setLunarDeathDay("");
                      }
                    }}
                    className="peer sr-only"
                  />
                  <div className="size-5 border-2 border-stone-300 rounded peer-checked:bg-stone-600 peer-checked:border-stone-600 transition-colors flex items-center justify-center">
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
                <span className="text-sm font-semibold text-stone-700 group-hover:text-stone-900 transition-colors">
                  Đã qua đời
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
                  <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                    Ngày mất
                  </label>
                  <div className="grid grid-cols-3 gap-3 pt-1">
                    <input
                      type="number"
                      placeholder="Ngày"
                      min="1"
                      max="31"
                      value={deathDay}
                      onChange={(e) =>
                        setDeathDay(
                          e.target.value ? Number(e.target.value) : "",
                        )
                      }
                      className={inputClasses}
                    />
                    <input
                      type="number"
                      placeholder="Tháng"
                      min="1"
                      max="12"
                      value={deathMonth}
                      onChange={(e) =>
                        setDeathMonth(
                          e.target.value ? Number(e.target.value) : "",
                        )
                      }
                      className={inputClasses}
                    />
                    <input
                      type="number"
                      placeholder="Năm"
                      value={deathYear}
                      onChange={(e) =>
                        setDeathYear(
                          e.target.value ? Number(e.target.value) : "",
                        )
                      }
                      className={inputClasses}
                    />
                  </div>

                  <label className="block text-sm font-semibold text-stone-700 mt-4 mb-1.5">
                    Ngày mất âm lịch (ngày giỗ)
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      placeholder="Ngày âm"
                      min="1"
                      max="30"
                      value={lunarDeathDay}
                      onChange={(e) =>
                        setLunarDeathDay(e.target.value ? Number(e.target.value) : "")
                      }
                      className={inputClasses}
                    />
                    <input
                      type="number"
                      placeholder="Tháng âm"
                      min="1"
                      max="12"
                      value={lunarDeathMonth}
                      onChange={(e) =>
                        setLunarDeathMonth(e.target.value ? Number(e.target.value) : "")
                      }
                      className={inputClasses}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Ghi chú
            </label>
            <RichNoteEditor
              value={note}
              onChange={setNote}
              placeholder="Thêm thông tin bổ sung, tiểu sử..."
            />
          </div>
        </div>
      </motion.div>

      {/* Extended Profile Section */}
      <motion.div
        variants={formSectionVariants}
        initial="hidden"
        animate="show"
        transition={{ delay: 0.05 }}
        className="bg-white/80 dark:bg-stone-800/80 p-5 sm:p-8 rounded-2xl shadow-sm border border-stone-200/80 dark:border-stone-700/80"
      >
        <h3 className="text-lg sm:text-xl font-serif font-bold text-stone-800 mb-6 border-b border-stone-100 pb-4 flex items-center gap-2">
          <BookOpen className="size-5 text-amber-600" />
          Hồ sơ mở rộng
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Tên khai sinh
            </label>
            <input
              type="text"
              value={birthName}
              onChange={(e) => setBirthName(e.target.value)}
              className={inputClasses}
              placeholder="Tên đầy đủ theo giấy khai sinh..."
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Tên gọi thường
            </label>
            <input
              type="text"
              value={commonName}
              onChange={(e) => setCommonName(e.target.value)}
              className={inputClasses}
              placeholder="Tên thường gọi trong gia đình..."
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              <span className="flex items-center gap-1.5"><Cross className="size-3.5" />Tôn giáo</span>
            </label>
            <div className="relative">
              <select
                value={religion}
                onChange={(e) => setReligion(e.target.value as Religion)}
                className={`${inputClasses} appearance-none`}
              >
                <option value="none">Không theo tôn giáo</option>
                <option value="buddhist">Phật giáo</option>
                <option value="catholic">Công giáo (Thiên Chúa)</option>
                <option value="protestant">Tin lành</option>
                <option value="islam">Hồi giáo</option>
                <option value="cao_dai">Cao Đài</option>
                <option value="hoa_hao">Hòa Hảo</option>
                <option value="other">Tôn giáo khác</option>
              </select>
            </div>
          </div>

          {religion === "catholic" && (
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Tên thánh
              </label>
              <input
                type="text"
                value={saintName}
                onChange={(e) => setSaintName(e.target.value)}
                className={inputClasses}
                placeholder="Ví dụ: Maria, Giuse, Gioan..."
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              <span className="flex items-center gap-1.5"><Star className="size-3.5" />Chức sắc tôn giáo</span>
            </label>
            <input
              type="text"
              value={religiousTitle}
              onChange={(e) => setReligiousTitle(e.target.value)}
              className={inputClasses}
              placeholder="Ví dụ: Linh mục, Hòa thượng, Mục sư..."
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              <span className="flex items-center gap-1.5"><Briefcase className="size-3.5" />Chức danh / Chức vụ</span>
            </label>
            <input
              type="text"
              value={civilTitle}
              onChange={(e) => setCivilTitle(e.target.value)}
              className={inputClasses}
              placeholder="Ví dụ: Cán bộ, Bộ trưởng, Giáo viên..."
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Mô tả sự nghiệp / Tiểu sử cuộc đời
            </label>
            <RichNoteEditor
              value={careerDescription}
              onChange={setCareerDescription}
              placeholder="Quá trình công tác, thành tích, đóng góp..."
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
        className="space-y-4"
      >
        <CollapsibleSection title={t("sectionOccupation") || "Nghề nghiệp & Học vấn"}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Chi tiết nghề nghiệp
              </label>
              <input
                type="text"
                value={occupationDetail}
                onChange={(e) => setOccupationDetail(e.target.value)}
                className={inputClasses}
                placeholder="Mô tả chi tiết nghề nghiệp..."
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Công ty / Tổ chức
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className={inputClasses}
                placeholder="Tên công ty hoặc tổ chức..."
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Chức vụ
              </label>
              <input
                type="text"
                value={positionTitle}
                onChange={(e) => setPositionTitle(e.target.value)}
                className={inputClasses}
                placeholder="Ví dụ: Trưởng phòng, Giám đốc..."
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Trình độ học vấn
              </label>
              <div className="relative">
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className={`${inputClasses} appearance-none`}
                >
                  <option value="">— Chọn trình độ —</option>
                  <option value="Tiểu học">Tiểu học</option>
                  <option value="THCS">THCS</option>
                  <option value="THPT">THPT</option>
                  <option value="Cao đẳng">Cao đẳng</option>
                  <option value="Đại học">Đại học</option>
                  <option value="Thạc sĩ">Thạc sĩ</option>
                  <option value="Tiến sĩ">Tiến sĩ</option>
                  <option value="Khác">Khác</option>
                </select>
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Trường học
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className={inputClasses}
                placeholder="Tên trường đã học..."
              />
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title={t("sectionPersonal") || "Cá nhân"}>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Sở thích
              </label>
              <textarea
                value={hobbies}
                onChange={(e) => setHobbies(e.target.value)}
                className={inputClasses}
                rows={3}
                placeholder="Sở thích, đam mê..."
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Lời dặn dò / Di ngôn
              </label>
              <textarea
                value={lastWords}
                onChange={(e) => setLastWords(e.target.value)}
                className={inputClasses}
                rows={3}
                placeholder="Lời nhắn nhủ cho con cháu..."
              />
            </div>
          </div>
        </CollapsibleSection>

        <CollapsibleSection title={t("sectionContact") || "Liên hệ & Mạng xã hội"}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Email cá nhân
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
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Địa chỉ
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={inputClasses}
                placeholder="Địa chỉ liên hệ..."
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Facebook
              </label>
              <input
                type="text"
                value={socialFacebook}
                onChange={(e) => setSocialFacebook(e.target.value)}
                className={inputClasses}
                placeholder="Link Facebook..."
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                Zalo
              </label>
              <input
                type="text"
                value={socialZalo}
                onChange={(e) => setSocialZalo(e.target.value)}
                className={inputClasses}
                placeholder="Số Zalo hoặc link..."
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                TikTok
              </label>
              <input
                type="text"
                value={socialTiktok}
                onChange={(e) => setSocialTiktok(e.target.value)}
                className={inputClasses}
                placeholder="Link TikTok..."
              />
            </div>
          </div>
        </CollapsibleSection>
      </motion.div>

      {/* Private Information Section (Admin Only) */}
      {isAdmin && (
        <motion.div
          variants={formSectionVariants}
          initial="hidden"
          animate="show"
          transition={{ delay: 0.1 }}
          className="bg-linear-to-br from-amber-50/80 to-stone-50/80 p-5 sm:p-8 rounded-2xl border border-amber-200/50 shadow-sm relative overflow-hidden"
        >
          {/* Decorative Background Icon */}
          <Lock className="absolute -right-6 -bottom-6 w-32 h-32 text-amber-500/5 rotate-12" />

          <h3 className="text-lg sm:text-xl font-serif font-bold text-amber-900 mb-6 border-b border-amber-200/50 pb-4 flex items-center gap-2 relative z-10">
            <span className="p-1.5 bg-amber-100/80 text-amber-700 rounded-lg shadow-xs">
              <Lock className="size-4" />
            </span>
            <span>Thông tin riêng tư</span>
            <span className="text-[10px] ml-auto sm:ml-2 font-bold bg-amber-200/80 text-amber-800 uppercase tracking-wider px-2.5 py-1 rounded-md shadow-xs border border-amber-300/60">
              Chỉ Admin
            </span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5">
                <Phone className="size-4" /> Số điện thoại
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                disabled={isDeceased}
                placeholder="Ví dụ: 0912345678"
                className={`${inputClasses} disabled:bg-stone-100 disabled:text-stone-400 disabled:cursor-not-allowed`}
              />
              {isDeceased && (
                <p className="text-[11px] font-medium text-rose-500 mt-1.5 flex items-center gap-1">
                  <AlertCircle className="size-3" />
                  Không thể nhập SĐT cho người đã mất
                </p>
              )}
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5">
                <Briefcase className="size-4" /> Nghề nghiệp
              </label>
              <input
                type="text"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="Ví dụ: Kỹ sư, Bác sĩ..."
                className={inputClasses}
              />
            </div>

            <div className="md:col-span-2">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5">
                <MapPin className="size-4" /> Nơi ở hiện tại
              </label>
              <input
                type="text"
                value={currentResidence}
                onChange={(e) => setCurrentResidence(e.target.value)}
                placeholder="Địa chỉ cư trú..."
                className={inputClasses}
              />
            </div>

            {branches.length > 0 && (
              <div className="md:col-span-2">
                <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5">
                  Chi / Nhánh
                </label>
                <div className="relative">
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                    className={`${inputClasses} appearance-none`}
                  >
                    <option value="">— Chưa phân chi —</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="md:col-span-2">
              <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5">
                <Eye className="size-4" /> Chế độ hiển thị công khai
              </label>
              <div className="relative">
                <select
                  value={isDeceased ? "public" : privacyLevel}
                  onChange={(e) => setPrivacyLevel(e.target.value as PrivacyLevel)}
                  disabled={isDeceased}
                  className={`${inputClasses} appearance-none disabled:bg-stone-100 disabled:text-stone-400 disabled:cursor-not-allowed`}
                >
                  <option value="public">Công khai — Hiển thị đầy đủ tên</option>
                  <option value="masked">Ẩn một phần — Che phần cuối tên (mặc định)</option>
                  <option value="private">Riêng tư — Ẩn hoàn toàn với khách</option>
                </select>
              </div>
              {isDeceased && (
                <p className="text-[11px] font-medium text-amber-700 mt-1.5 flex items-center gap-1">
                  <AlertCircle className="size-3" />
                  Người đã mất luôn hiển thị công khai
                </p>
              )}
            </div>

            {!isDeceased && (
              <div className="md:col-span-2">
                <label className="flex items-center gap-1.5 text-sm font-semibold text-amber-900/80 mb-1.5">
                  <span className="text-amber-700 font-bold text-xs">🪪</span> Số CCCD / CMND
                </label>
                <input
                  type="text"
                  value={nationalId}
                  onChange={(e) => setNationalId(e.target.value.replace(/\D/g, "").slice(0, 12))}
                  placeholder="Nhập số CCCD (9–12 chữ số)"
                  maxLength={12}
                  className={inputClasses}
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Dùng làm mã định danh duy nhất. Không hiển thị công khai.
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
            className="text-rose-700 text-sm font-medium bg-rose-50 border border-rose-200 p-4 rounded-xl flex items-start gap-3 shadow-sm"
          >
            <AlertCircle className="size-5 shrink-0 mt-0.5" />
            <p>{error}</p>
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
        <button
          type="button"
          onClick={() => (onCancel ? onCancel() : router.back())}
          className="btn"
        >
          Hủy bỏ
        </button>
        <button type="submit" disabled={loading} className="btn-primary">
          {loading && <Loader2 className="size-4 animate-spin" />}
          {loading
            ? "Đang lưu..."
            : isEditing
              ? "Lưu thay đổi"
              : "Thêm thành viên"}
        </button>
      </motion.div>
    </form>
  );
}
