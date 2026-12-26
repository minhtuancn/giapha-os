"use server";

import { getDb } from "@/lib/db";
import { getIsAdmin, getProfile } from "@/utils/auth/queries";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { customFetch } from "@/utils/api/fetch";

async function requireAdmin() {
  const profile = await getProfile();
  if (!(await getIsAdmin())) redirect("/dashboard");
  return profile;
}

export async function addWard(
  provinceId: number,
  name: string,
  code: string,
  type: "xa" | "phuong" | "thi-tran",
) {
  await requireAdmin();
  const db = getDb();
  const id = provinceId * 100000 + Math.floor(Math.random() * 9000 + 1000);

  const { error } = await db
    .from("wards")
    .insert({ id, province_id: provinceId, name: name.trim(), code: code.trim(), type })
    .execute();

  if (error) throw new Error(error);
  revalidateTag(`wards-province-${provinceId}`, { expire: 0 });
}

export async function updateWard(
  id: number,
  name: string,
  type: "xa" | "phuong" | "thi-tran",
) {
  await requireAdmin();
  const db = getDb();

  const { data: existing } = await db
    .from("wards")
    .select("province_id")
    .eq("id", id)
    .single();

  const { error } = await db
    .from("wards")
    .update({ name: name.trim(), type })
    .eq("id", id)
    .execute();

  if (error) throw new Error(error);
  if (existing?.province_id) {
    revalidateTag(`wards-province-${existing.province_id}`, { expire: 0 });
  }
}

export async function deleteWard(id: number) {
  await requireAdmin();
  const db = getDb();

  const { data: existing } = await db
    .from("wards")
    .select("province_id")
    .eq("id", id)
    .single();

  const { error } = await db
    .from("wards")
    .delete()
    .eq("id", id)
    .execute();

  if (error) throw new Error(error);
  if (existing?.province_id) {
    revalidateTag(`wards-province-${existing.province_id}`, { expire: 0 });
  }
}

export async function importFromAPI(): Promise<{ imported: number; error?: string }> {
  await requireAdmin();

  try {
    const res = await customFetch("https://provinces.open-api.vn/api/?depth=2", {
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const provinces: Array<{
      code: number;
      name: string;
      wards: Array<{ code: number; name: string; division_type: string }>;
    }> = await res.json();

    const db = getDb();
    let imported = 0;

    function slugify(n: string) {
      return n.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    }

    function normalizeType(d: string): "xa" | "phuong" | "thi-tran" {
      const t = d.toLowerCase().replace(/\s+/g, "-");
      if (t.includes("phuong")) return "phuong";
      if (t.includes("thi-tran") || t.includes("thi_tran")) return "thi-tran";
      return "xa";
    }

    for (const prov of provinces) {
      await db.from("provinces").upsert(
        { id: prov.code, name: prov.name, code: slugify(prov.name) },
      ).execute();

      const rows = (prov.wards ?? []).map((w) => ({
        id: w.code,
        province_id: prov.code,
        name: w.name,
        code: slugify(w.name),
        type: normalizeType(w.division_type),
      }));

      for (let i = 0; i < rows.length; i += 500) {
        await db.from("wards").upsert(rows.slice(i, i + 500)).execute();
      }

      imported += rows.length;
      revalidateTag(`wards-province-${prov.code}`, { expire: 0 });
    }

    revalidateTag("provinces-all", { expire: 0 });
    return { imported };
  } catch (err) {
    return { imported: 0, error: (err as Error).message };
  }
}