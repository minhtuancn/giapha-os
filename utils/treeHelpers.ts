import { Person, Relationship } from "@/types";

export interface SpouseData {
  person: Person;
  note?: string | null;
  marriage_order?: number | null;
}

export interface AdjacencyLists {
  spousesByPersonId: Map<string, SpouseData[]>;
  childrenByPersonId: Map<string, Person[]>;
}

export interface TreeFilterOptions {
  /** @deprecated use hideRes + hideDau instead */
  hideSpouses?: boolean;
  hideRes: boolean;
  hideDau: boolean;
  hideMales: boolean;
  hideFemales: boolean;
}

/**
 * Xây dựng danh sách kề (adjacency lists) cho vợ/chồng và con cái từ dữ liệu thô.
 * Giúp tối ưu truy vấn từ O(N) xuống O(1).
 */
export function buildAdjacencyLists(
  relationships: Relationship[],
  personsMap: Map<string, Person>
): AdjacencyLists {
  const spouses = new Map<string, SpouseData[]>();
  const children = new Map<string, Person[]>();

  relationships.forEach((r) => {
    if (r.type === "marriage" || r.type === "spouse") {
      if (!spouses.has(r.person_a)) spouses.set(r.person_a, []);
      if (!spouses.has(r.person_b)) spouses.set(r.person_b, []);

      const pB = personsMap.get(r.person_b);
      if (pB) spouses.get(r.person_a)!.push({ person: pB, note: r.note, marriage_order: r.marriage_order });

      const pA = personsMap.get(r.person_a);
      if (pA) spouses.get(r.person_b)!.push({ person: pA, note: r.note, marriage_order: r.marriage_order });
    } else if (r.type === "biological_child" || r.type === "adopted_child" || r.type === "parent_child") {
      if (!children.has(r.person_a)) children.set(r.person_a, []);
      const child = personsMap.get(r.person_b);
      if (child) children.get(r.person_a)!.push(child);
    }
  });

  // Sắp xếp con cái theo thứ tự sinh hoặc năm sinh
  children.forEach((childArray) => {
    childArray.sort((a, b) => {
      const aOrder = a.birth_order ?? Infinity;
      const bOrder = b.birth_order ?? Infinity;
      if (aOrder !== bOrder) return aOrder - bOrder;
      const aYear = a.birth_year ?? Infinity;
      const bYear = b.birth_year ?? Infinity;
      return aYear - bYear;
    });
  });

  // Sắp xếp vợ/chồng theo marriage_order, sau đó marriage_start_year
  spouses.forEach((spouseArray) => {
    spouseArray.sort((a, b) => {
      const aOrder = a.marriage_order ?? Infinity;
      const bOrder = b.marriage_order ?? Infinity;
      return aOrder - bOrder;
    });
  });

  return { spousesByPersonId: spouses, childrenByPersonId: children };
}

/**
 * Lấy dữ liệu của một node trong cây (vợ chồng, con cái) đã qua bộ lọc.
 */
export function getFilteredTreeData(
  personId: string,
  personsMap: Map<string, Person>,
  adj: AdjacencyLists,
  filters: TreeFilterOptions
) {
  const { hideRes, hideDau, hideMales, hideFemales } = filters;

  let spousesList = adj.spousesByPersonId.get(personId) || [];
  spousesList = spousesList.filter((s) => {
    if (hideRes && s.person.gender === "male") return false;
    if (hideDau && s.person.gender === "female") return false;
    if (hideMales && s.person.gender === "male") return false;
    if (hideFemales && s.person.gender === "female") return false;
    return true;
  });

  let childrenList = adj.childrenByPersonId.get(personId) || [];
  childrenList = childrenList.filter((c) => {
    if (hideMales && c.gender === "male") return false;
    if (hideFemales && c.gender === "female") return false;
    // Khi ẩn nữ, cũng ẩn luôn con dâu/rể (is_in_law) để chỉ hiện đinh
    if (hideFemales && c.is_in_law) return false;
    return true;
  });

  return {
    person: personsMap.get(personId)!,
    spouses: spousesList,
    children: childrenList,
  };
}

/**
 * Tính tập các node sẽ được highlight khi hover vào `personId`:
 *  - `personId` (node gốc)
 *  - Tất cả ancestors (cha/mẹ + ancestors của cha/mẹ) — leo ngược tới root
 *  - Tất cả descendants (con + con của con, ...) — đệ quy xuống
 *  - Spouses của các ancestor trên đường đi lên (cha có vợ, ông có bà, ...)
 *  - Spouses của các descendant trên đường đi xuống (con có vợ/chồng, ...)
 *
 * Trả về `Set<string>` chứa ID của tất cả các person nằm trên nhánh.
 * Dùng cho tính năng "highlight nhánh khi hover" trên cây gia phả.
 */
export function computeHighlightPath(
  personId: string,
  adj: AdjacencyLists
): Set<string> {
  const highlighted = new Set<string>();
  const ancestors = new Set<string>();
  const descendants = new Set<string>();

  // ── Descendants (DFS xuống) ────────────────────────────────────────────
  const collectDescendants = (id: string) => {
    if (descendants.has(id)) return;
    descendants.add(id);
    const children = adj.childrenByPersonId.get(id) || [];
    for (const child of children) collectDescendants(child.id);
  };

  // ── Ancestors (DFS lên) ────────────────────────────────────────────────
  // childrenByPersonId chỉ lưu chiều cha → con. Để leo lên, ta build
  // một map ngược child → parents ở đây (lazy).
  const parentsByChildId = new Map<string, string[]>();
  adj.childrenByPersonId.forEach((children, parentId) => {
    for (const child of children) {
      if (!parentsByChildId.has(child.id)) parentsByChildId.set(child.id, []);
      parentsByChildId.get(child.id)!.push(parentId);
    }
  });

  const collectAncestors = (id: string) => {
    if (ancestors.has(id)) return;
    ancestors.add(id);
    const parents = parentsByChildId.get(id) || [];
    for (const parent of parents) collectAncestors(parent);
  };

  collectDescendants(personId);
  collectAncestors(personId);

  // ── Spouses trên nhánh ─────────────────────────────────────────────────
  for (const id of descendants) {
    const spouses = adj.spousesByPersonId.get(id) || [];
    for (const s of spouses) highlighted.add(s.person.id);
  }
  for (const id of ancestors) {
    const spouses = adj.spousesByPersonId.get(id) || [];
    for (const s of spouses) highlighted.add(s.person.id);
  }

  // Gộp mọi thứ vào một Set
  for (const id of descendants) highlighted.add(id);
  for (const id of ancestors) highlighted.add(id);

  return highlighted;
}
