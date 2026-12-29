/* eslint-disable @next/next/no-img-element */
"use client";

import { useLoad } from "@/hooks/useLoad";
import { customFetch } from "@/utils/api/fetch";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { UsersThree, Plus, Trash, ChatCircleDots, QrCode, Crown, ShieldCheck, User, X } from "@phosphor-icons/react";
import PostCard from "@/components/social/PostCard";

interface FamilyOption { id: string; name: string; slug: string }
interface SocialGroup { id: string; name: string; slug?: string | null; invite_code?: string | null; description?: string | null; is_public: boolean; created_at: string; member_count?: number }
interface Post { id: string; content: string; created_at: string; family_id: string; group_id?: string | null; author?: { full_name?: string } | null }
interface GroupMember { id: string; user_id?: string; role: string; is_me?: boolean; display_name?: string | null; user?: { id?: string } | null }

interface GroupsClientProps { families: FamilyOption[] }

/**
 * GroupsClient — user-created family groups with a simple posts feed per group.
 */
export default function GroupsClient({ families }: GroupsClientProps) {
  const t = useTranslations("social");
  const [selectedFamily, setSelectedFamily] = useState<string>(families[0]?.id ?? "");
  const [groups, setGroups] = useState<SocialGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<SocialGroup | null>(null);
  const selectedFamilyName = families.find((f) => f.id === selectedFamily)?.name ?? "";
  const [posts, setPosts] = useState<Post[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [postContent, setPostContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [joinCode, setJoinCode] = useState("");
  // This page can show a family other than the one picked in the switcher.
  const familyFetch = (url: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    headers.set("x-family-id", selectedFamily);
    return customFetch(url, { ...init, headers });
  };
  const [groupTab, setGroupTab] = useState<"posts" | "media">("posts");
  const [media, setMedia] = useState<Array<{ id: string; image_url: string; content?: string }>>([]);

  const loadGroups = useCallback(async (familyId: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await customFetch(`/api/v1/groups?family_id=${encodeURIComponent(familyId)}`, { credentials: "include", headers: { "x-family-id": familyId } });
      if (res.ok) {
        const data = (await res.json()) as { groups: SocialGroup[] };
        setGroups(data.groups ?? []);
        setSelectedGroup(null);
        setPosts([]);
      } else {
        setError(t("loadFailed"));
      }
    } catch {
      setError(t("loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const loadSelected = useCallback(async () => {
    if (selectedFamily) await loadGroups(selectedFamily);
  }, [selectedFamily, loadGroups]);
  useLoad(loadSelected);

  const createGroup = async () => {
    if (!name.trim() || !selectedFamily) return;
    try {
      const res = await familyFetch("/api/v1/groups", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ family_id: selectedFamily, name: name.trim(), description: description.trim(), is_public: isPublic }),
      });
      if (res.ok) {
        setName("");
        setDescription("");
        setIsPublic(false);
        setShowCreate(false);
        void loadGroups(selectedFamily);
      } else {
        setError(t("createFailed"));
      }
    } catch {
      setError(t("createFailed"));
    }
  };

  const deleteGroup = async (id: string) => {
    if (!window.confirm(t("deleteGroupConfirm"))) return;
    try {
      const res = await familyFetch(`/api/v1/groups?id=${encodeURIComponent(id)}`, { method: "DELETE", credentials: "include" });
      if (res.ok) void loadGroups(selectedFamily);
    } catch { /* non-fatal */ }
  };

  const selectGroup = async (group: SocialGroup) => {
    setSelectedGroup(group);
    setGroupTab("posts");
    void loadMembers(group.id);
    void familyFetch("/api/v1/groups/" + encodeURIComponent(group.id) + "/media", { credentials: "include" })
      .then((res) => res.ok ? res.json() : null)
      .then((data) => { if (data) setMedia((data as { media: Array<{ id: string; image_url: string; content?: string }> }).media ?? []); })
      .catch(() => undefined);
    try {
      const res = await familyFetch(`/api/v1/posts?family_id=${encodeURIComponent(selectedFamily)}&group_id=${encodeURIComponent(group.id)}&limit=50`, { credentials: "include" });
      if (res.ok) {
        const data = (await res.json()) as { posts: Post[] };
        setPosts(data.posts ?? []);
      }
    } catch { /* non-fatal */ }
  };

  const [members, setMembers] = useState<GroupMember[]>([]);
  const [myMembership, setMyMembership] = useState<string | null>(null);

  const loadMembers = async (groupId: string) => {
    try {
      const res = await familyFetch(`/api/v1/groups/${encodeURIComponent(groupId)}/members`, { credentials: "include" });
      if (res.ok) {
        const data = (await res.json()) as { members: GroupMember[] };
        setMembers(data.members ?? []);
        setMyMembership((data.members ?? []).find((m) => (m as { is_me?: boolean }).is_me)?.role ?? null);
      }
    } catch { /* non-fatal */ }
  };

  const joinGroup = async (groupId: string) => {
    try {
      const res = await familyFetch(`/api/v1/groups/${encodeURIComponent(groupId)}/members`, { method: "POST", credentials: "include" });
      if (res.ok) {
        void loadGroups(selectedFamily);
        void selectGroup(selectedGroup!);
      }
    } catch { /* non-fatal */ }
  };

  const leaveGroup = async (groupId: string) => {
    try {
      const res = await familyFetch(`/api/v1/groups/${encodeURIComponent(groupId)}/members`, { method: "DELETE", credentials: "include" });
      if (res.ok) {
        void loadGroups(selectedFamily);
        void selectGroup(selectedGroup!);
      }
    } catch { /* non-fatal */ }
  };

  const generateInvite = async (groupId: string) => {
    try {
      const res = await familyFetch(`/api/v1/groups/${encodeURIComponent(groupId)}/invite`, { method: "POST", credentials: "include" });
      if (res.ok) setInviteCode(((await res.json()) as { group?: { invite_code?: string } }).group?.invite_code ?? "");
    } catch { /* non-fatal */ }
  };

  const joinByCode = async () => {
    if (!joinCode.trim()) return;
    try {
      const res = await familyFetch("/api/v1/groups/join", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite_code: joinCode.trim() }),
      });
      if (res.ok) {
        setJoinCode("");
        void loadGroups(selectedFamily);
      }
    } catch { /* non-fatal */ }
  };
  const createPost = async () => {
    if (!postContent.trim() || !selectedGroup) return;
    try {
      const res = await familyFetch("/api/v1/posts", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ family_id: selectedFamily, group_id: selectedGroup.id, content: postContent.trim() }),
      });
      if (res.ok) {
        setPostContent("");
        void selectGroup(selectedGroup);
      }
    } catch { /* non-fatal */ }
  };

  return (
    <div className="space-y-6">
      {/* Family switcher */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium text-stone-600 dark:text-stone-300">{t("family")}</label>
        <select
          value={selectedFamily}
          onChange={(e) => setSelectedFamily(e.target.value)}
          className="min-h-[40px] rounded-lg px-3 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          {families.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
        >
          <Plus weight="bold" className="size-4" /> {t("createGroup")}
        </button>
      </div>

      {/* Join by invite code */}
      <div className="flex items-center gap-2">
        <input
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => { if (e.key === "Enter") void joinByCode(); }}
          placeholder={t("inviteCodePlaceholder")}
          maxLength={8}
          className="min-h-[40px] w-44 rounded-lg px-3 text-sm font-mono uppercase tracking-widest bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
        <button
          type="button"
          onClick={() => void joinByCode()}
          className="min-h-[40px] rounded-lg px-4 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-900/30 transition-colors border border-teal-200/60 dark:border-teal-800/60"
        >
          {t("joinByCode")}
        </button>
      </div>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}

      {/* Create form */}
      {showCreate && (
        <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5 space-y-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("groupNamePlaceholder")}
            maxLength={80}
            className="w-full min-h-[40px] rounded-lg px-3 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("groupDescPlaceholder")}
            rows={2}
            className="w-full rounded-lg px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          <label className="flex items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} className="accent-teal-600" />
            {t("groupPublic")}
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="min-h-[38px] rounded-lg px-4 text-sm font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-700">{t("cancel")}</button>
            <button type="button" onClick={() => void createGroup()} className="min-h-[38px] rounded-lg px-4 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700">{t("save")}</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Group list */}
        <div className="space-y-2">
          {loading ? (
            <p className="text-sm text-stone-500 dark:text-stone-400">{t("loading")}</p>
          ) : groups.length === 0 ? (
            <p className="text-sm text-stone-500 dark:text-stone-400">{t("noGroups")}</p>
          ) : groups.map((g) => (
            <div key={g.id} className={`rounded-2xl border p-4 transition-colors cursor-pointer ${selectedGroup?.id === g.id ? "border-teal-300 bg-teal-50/50 dark:bg-teal-900/20 dark:border-teal-800" : "border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 hover:border-teal-200 dark:hover:border-teal-800"}`} onClick={() => void selectGroup(g)}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-stone-800 dark:text-stone-100 truncate flex items-center gap-1.5">
                    <UsersThree weight="duotone" className="size-4 text-teal-600 shrink-0 dark:text-teal-400" /> {g.name}
                  </p>
                  {g.description && <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-2">{g.description}</p>}
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">{g.member_count ?? 0} {t("members")}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); void deleteGroup(g.id); }}
                  className="p-1.5 text-stone-500 dark:text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 rounded-lg transition-colors dark:hover:text-rose-400"
                  aria-label={t("deleteGroup")}
                >
                  <Trash className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Group detail + posts */}
        <div className="lg:col-span-2">
          {!selectedGroup ? (
            <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
              {t("selectGroupHint")}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-serif font-bold text-lg text-stone-800 dark:text-stone-100">{selectedGroup.name}</h3>
                    {selectedGroup.description && <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">{selectedGroup.description}</p>}
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-2">{t("memberCount", { count: members.length || selectedGroup.member_count || 0 })}</p>
                  </div>
                  {myMembership ? (
                    <button type="button" onClick={() => void leaveGroup(selectedGroup.id)} className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/30 transition-colors border border-rose-200/60 dark:border-rose-800/60">{t("leaveGroup")}</button>
                  ) : (
                    <button type="button" onClick={() => void joinGroup(selectedGroup.id)} className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-900/30 transition-colors border border-teal-200/60 dark:border-teal-800/60">{t("joinGroup")}</button>
                  )}
                </div>
                {members.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {members.map((m) => (
                      <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 dark:bg-stone-700/50 px-2.5 py-1 text-xs font-medium text-stone-600 dark:text-stone-300">
                        {m.role === "owner" ? <Crown weight="duotone" className="size-3.5 text-amber-600" /> : m.role === "admin" ? <ShieldCheck weight="duotone" className="size-3.5 text-teal-600" /> : <User weight="duotone" className="size-3.5" />} {m.display_name ?? m.user?.id ?? m.id.slice(0, 8)}
                        {(myMembership === "owner" || myMembership === "admin") && m.role !== "owner" ? (
                          <select value={m.role} onChange={async (e) => { const res = await familyFetch(`/api/v1/groups/${encodeURIComponent(selectedGroup.id)}/members`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user_id: m.user_id, role: e.target.value }) }); if (res.ok) void loadMembers(selectedGroup.id); }} className="bg-transparent text-xs text-teal-700 dark:text-teal-300 focus:outline-none" aria-label={t("changeRole")}><option value="member">{t("roleMember")}</option><option value="admin">{t("roleAdmin")}</option></select>
                        ) : null}
                        {myMembership === "owner" && m.role !== "owner" ? (
                          <button type="button" onClick={async () => { await familyFetch(`/api/v1/groups/${encodeURIComponent(selectedGroup.id)}/members?user_id=${encodeURIComponent(m.user_id ?? "")}`, { method: "DELETE", credentials: "include" }); void loadMembers(selectedGroup.id); }} className="text-stone-500 dark:text-stone-400 hover:text-rose-600 dark:hover:text-rose-400" aria-label={t("removeMember")}><X weight="bold" className="size-3" /></button>
                        ) : null}
                      </span>
                    ))}
                  </div>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <a
                    href={`/groups/${encodeURIComponent(selectedGroup.slug ?? "")}`}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-900/30 transition-colors border border-teal-200/60 dark:border-teal-800/60"
                  >
                    <QrCode weight="duotone" className="size-3.5" /> {t("groupPageLink")}
                  </a>
                  {myMembership === "owner" || myMembership === "admin" ? (
                    <button type="button" onClick={() => void generateInvite(selectedGroup.id)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-700 transition-colors border border-stone-200 dark:border-stone-600">
                      <QrCode weight="duotone" className="size-3.5" /> {t("generateInvite")}
                    </button>
                  ) : null}
                  {inviteCode ? <span className="font-mono tracking-[0.2em] text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-900/30 px-2 py-1 rounded-lg select-all">{inviteCode}</span> : null}
                </div>
              </div>
              <div className="rounded-2xl border border-stone-200/60 dark:border-stone-700/60 bg-white/80 dark:bg-stone-800/80 p-4">
                <div className="flex gap-2">
                  <textarea
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    placeholder={t("postPlaceholder")}
                    rows={2}
                    className="flex-1 rounded-lg px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-600 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    type="button"
                    onClick={() => void createPost()}
                    className="self-end inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors"
                  >
                    <ChatCircleDots weight="duotone" className="size-4" /> {t("post")}
                  </button>
                </div>
              </div>
              <div className="flex gap-1 border-b border-stone-200 dark:border-stone-700 pb-2">
                <button type="button" onClick={() => setGroupTab("posts")} className={groupTab === "posts" ? "rounded-lg px-3 py-1.5 text-xs font-semibold bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300" : "rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400"}>{t("groupPostsTab")}</button>
                <button type="button" onClick={() => setGroupTab("media")} className={groupTab === "media" ? "rounded-lg px-3 py-1.5 text-xs font-semibold bg-teal-50 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300" : "rounded-lg px-3 py-1.5 text-xs font-semibold text-stone-500 dark:text-stone-400"}>{t("groupMediaTab")}</button>
              </div>
              {groupTab === "media" ? (
                media.length === 0 ? <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-6">{t("noMedia")}</p> : <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{media.map((item) => <img key={item.id} src={item.image_url} alt={item.content || ""} loading="lazy" className="aspect-square w-full rounded-xl object-cover bg-stone-100 dark:bg-stone-700" />)}</div>
              ) : posts.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-stone-400 text-center py-6">{t("noPosts")}</p>
              ) : posts.map((post) => (
                <PostCard key={post.id} post={post} familyName={selectedFamilyName} onChanged={() => void selectGroup(selectedGroup)} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
