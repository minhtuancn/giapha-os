"use client";

import { apiClient } from "@/utils/api/client";
import { Branch } from "@/types";
import { AnimatePresence, motion } from "framer-motion";
import { Filter, Loader2, Search, User, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface SearchResult {
  id: string;
  full_name: string;
  birth_year: number | null;
  gender: string;
  avatar_url: string | null;
  generation: number | null;
  is_deceased: boolean;
}

interface AdvancedSearchProps {
  branches?: Branch[];
}

export default function AdvancedSearch({ branches: propBranches }: AdvancedSearchProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [birthYearMin, setBirthYearMin] = useState("");
  const [birthYearMax, setBirthYearMax] = useState("");
  const [deathYearMin, setDeathYearMin] = useState("");
  const [deathYearMax, setDeathYearMax] = useState("");
  const [generationMin, setGenerationMin] = useState("");
  const [generationMax, setGenerationMax] = useState("");
  const [status, setStatus] = useState("all");
  const [gender, setGender] = useState("all");
  const [branchId, setBranchId] = useState("all");
  const [sortBy, setSortBy] = useState("birth_year");
  const [sortDir, setSortDir] = useState("desc");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [branches, setBranches] = useState<Branch[]>(propBranches || []);

  useEffect(() => {
    if (!open || branches.length > 0) return;
    apiClient
      .get("/api/v1/branches?limit=1000&order_by=display_order")
      .then((res) => {
        if (!res.error) {
          setBranches((res.data as any)?.branches || []);
        }
      })
      .catch((err) => console.error("Failed to load branches", err));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const hasFilters = useMemo(
    () => query || birthYearMin || birthYearMax || deathYearMin || deathYearMax || generationMin || generationMax || status !== "all" || gender !== "all" || branchId !== "all",
    [query, birthYearMin, birthYearMax, deathYearMin, deathYearMax, generationMin, generationMax, status, gender, branchId],
  );

  const doSearch = useCallback(async () => {
    if (!hasFilters) return;
    setLoading(true);
    setSearched(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (birthYearMin) params.set("birth_year_min", birthYearMin);
      if (birthYearMax) params.set("birth_year_max", birthYearMax);
      if (deathYearMin) params.set("death_year_min", deathYearMin);
      if (deathYearMax) params.set("death_year_max", deathYearMax);
      if (generationMin) params.set("generation_min", generationMin);
      if (generationMax) params.set("generation_max", generationMax);
      if (status !== "all") params.set("is_deceased", status === "deceased" ? "true" : "false");
      if (gender !== "all") params.set("gender", gender);
      if (branchId !== "all") params.set("branch_id", branchId);
      params.set("sort_by", sortBy);
      params.set("sort_direction", sortDir);
      params.set("limit", "200");

      const response = await apiClient.get(`/api/v1/persons/search?${params.toString()}`);
      if (response.error) throw new Error(response.error.message || "Search failed");
      const data = (response.data as any)?.persons || [];
      setResults(data);
      setActiveIndex(0);
    } catch (err) {
      console.error("Search error:", err);
    } finally {
      setLoading(false);
    }
  }, [query, birthYearMin, birthYearMax, deathYearMin, deathYearMax, generationMin, generationMax, status, gender, branchId, sortBy, sortDir, hasFilters]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    doSearch();
  };

  const clearFilters = () => {
    setQuery("");
    setBirthYearMin("");
    setBirthYearMax("");
    setDeathYearMin("");
    setDeathYearMax("");
    setGenerationMin("");
    setGenerationMax("");
    setStatus("all");
    setGender("all");
    setBranchId("all");
    setSortBy("birth_year");
    setSortDir("desc");
    setResults([]);
    setSearched(false);
  };

  const handleSelect = (person: SearchResult) => {
    setOpen(false);
    router.push(`/dashboard/members/${person.id}`);
  };

  const inputClasses =
    "bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 placeholder-stone-400 block w-full rounded-xl border border-stone-300 dark:border-stone-600 shadow-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-sm px-4 py-2.5 transition-all outline-none!";

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm text-stone-500 bg-stone-100 hover:bg-stone-200 border border-stone-200 transition-colors"
        title="Tìm kiếm nâng cao"
      >
        <Filter className="size-4" />
        <span className="hidden sm:inline">Bộ lọc</span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50"
              onClick={() => setOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -20 }}
              className="fixed top-[5%] left-1/2 -translate-x-1/2 w-full max-w-2xl z-50 px-4 max-h-[90vh] flex flex-col"
            >
              <div className="bg-white dark:bg-stone-800 rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-700 overflow-hidden flex flex-col max-h-[90vh]">
                <form onSubmit={handleSubmit}>
                  <div className="flex items-center gap-3 px-4 py-3 border-b border-stone-100">
                    <Search className="size-5 text-stone-400 shrink-0" />
                    <input
                      ref={inputRef}
                      type="text"
                      aria-label="Tìm kiếm nâng cao"
                      placeholder="Tên thành viên..."
                      className="flex-1 text-stone-900 dark:text-stone-100 placeholder-stone-400 bg-transparent outline-none text-base"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(e); }}
                    />
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="text-stone-400 hover:text-stone-600 transition-colors ml-1"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  <div className="px-4 py-3 border-b border-stone-100 grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Năm sinh (từ)</label>
                      <input
                        type="number"
                        value={birthYearMin}
                        onChange={(e) => setBirthYearMin(e.target.value)}
                        placeholder="Vd: 1950"
                        className={inputClasses}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Năm sinh (đến)</label>
                      <input
                        type="number"
                        value={birthYearMax}
                        onChange={(e) => setBirthYearMax(e.target.value)}
                        placeholder="Vd: 2000"
                        className={inputClasses}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Năm mất (từ)</label>
                      <input
                        type="number"
                        value={deathYearMin}
                        onChange={(e) => setDeathYearMin(e.target.value)}
                        placeholder="Vd: 2010"
                        className={inputClasses}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Năm mất (đến)</label>
                      <input
                        type="number"
                        value={deathYearMax}
                        onChange={(e) => setDeathYearMax(e.target.value)}
                        placeholder="Vd: 2020"
                        className={inputClasses}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Đời (từ)</label>
                      <input
                        type="number"
                        value={generationMin}
                        onChange={(e) => setGenerationMin(e.target.value)}
                        placeholder="Vd: 1"
                        className={inputClasses}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Đời (đến)</label>
                      <input
                        type="number"
                        value={generationMax}
                        onChange={(e) => setGenerationMax(e.target.value)}
                        placeholder="Vd: 5"
                        className={inputClasses}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Giới tính</label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className={`${inputClasses} appearance-none`}
                      >
                        <option value="all">Tất cả</option>
                        <option value="male">Nam</option>
                        <option value="female">Nữ</option>
                        <option value="other">Khác</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Tình trạng</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className={`${inputClasses} appearance-none`}
                      >
                        <option value="all">Tất cả</option>
                        <option value="alive">Còn sống</option>
                        <option value="deceased">Đã mất</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Chi/nhánh</label>
                      <select
                        value={branchId}
                        onChange={(e) => setBranchId(e.target.value)}
                        className={`${inputClasses} appearance-none`}
                      >
                        <option value="all">Tất cả</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.icon ?? ""} {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Sắp xếp theo</label>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className={`${inputClasses} appearance-none`}
                      >
                        <option value="birth_year">Năm sinh</option>
                        <option value="death_year">Năm mất</option>
                        <option value="generation">Đời</option>
                        <option value="full_name">Tên</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-500 mb-1">Thứ tự</label>
                      <select
                        value={sortDir}
                        onChange={(e) => setSortDir(e.target.value)}
                        className={`${inputClasses} appearance-none`}
                      >
                        <option value="desc">Giảm dần</option>
                        <option value="asc">Tăng dần</option>
                      </select>
                    </div>
                  </div>

                  <div className="px-4 py-2 flex items-center gap-2 border-b border-stone-100">
                    <button
                      type="submit"
                      disabled={loading || !hasFilters}
                      className="btn-primary text-sm"
                    >
                      {loading ? <Loader2 className="size-4 animate-spin mr-1 inline" /> : <Search className="size-4 mr-1 inline" />}
                      Tìm kiếm
                    </button>
                    {searched && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="text-xs text-stone-400 hover:text-stone-600 ml-2"
                      >
                        Xoá bộ lọc
                      </button>
                    )}
                    <span className="ml-auto text-xs text-stone-400">
                      {searched ? `${results.length} kết quả` : ""}
                    </span>
                  </div>
                </form>

                <div className="overflow-y-auto flex-1">
                  {loading ? (
                    <div className="py-12 flex items-center justify-center">
                      <Loader2 className="size-6 text-stone-400 animate-spin" />
                    </div>
                  ) : searched && results.length === 0 ? (
                    <div className="py-10 text-center space-y-1">
                      <p className="text-stone-400 text-sm">Không tìm thấy kết quả</p>
                      <p className="text-stone-300 text-xs">Thử thay đổi bộ lọc</p>
                    </div>
                  ) : (
                    <ul className="py-2">
                      {results.map((person, i) => (
                        <li key={person.id}>
                          <button
                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                              i === activeIndex
                                ? "bg-amber-50 text-amber-900"
                                : "hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200"
                            }`}
                            onClick={() => handleSelect(person)}
                            onMouseEnter={() => setActiveIndex(i)}
                          >
                            <div className="shrink-0 size-9 rounded-full overflow-hidden border border-stone-200 bg-stone-100 flex items-center justify-center">
                              {person.avatar_url ? (
                                <Image
                                  src={person.avatar_url}
                                  alt={person.full_name}
                                  width={36}
                                  height={36}
                                  className="object-cover size-full"
                                />
                              ) : (
                                <User className="size-4 text-stone-400" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-semibold text-sm truncate">{person.full_name}</p>
                              <p className="text-xs text-stone-400 truncate flex items-center gap-2">
                                {person.birth_year && <span>S. {person.birth_year}</span>}
                                {person.generation && <span>· Đời {person.generation}</span>}
                                {person.is_deceased && <span>· Đã mất</span>}
                              </p>
                            </div>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              person.gender === "male"
                                ? "text-blue-600 bg-blue-50"
                                : person.gender === "female"
                                ? "text-pink-600 bg-pink-50"
                                : "text-stone-400 bg-stone-100"
                            }`}>
                              {person.gender === "male" ? "Nam" : person.gender === "female" ? "Nữ" : "Khác"}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
