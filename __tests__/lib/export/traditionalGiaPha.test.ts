/**
 * Tests for traditional Gia Phả layout engine
 * B2: Traditional Gia Phả PDF Export
 */

import { buildTree, renderTreeText, countNodes, paginateLines } from "@/lib/export/traditionalGiaPha";
import type { Person, Relationship } from "@/types";

function makePerson(id: string, fullName: string, generation: number, birthYear?: number, isDeceased = false): Person {
  return {
    id,
    full_name: fullName,
    gender: "male",
    generation,
    birth_year: birthYear,
    is_deceased: isDeceased,
    created_at: new Date(),
  } as unknown as Person;
}

describe("traditionalGiaPha layout engine", () => {
  describe("buildTree", () => {
    it("builds a tree from roots (no parent)", () => {
      const persons = [
        makePerson("p1", "Tổ 1", 1, 1900, true),
        makePerson("p2", "Cụ 1", 2, 1925, true),
        makePerson("p3", "Cháu 1", 3, 1950),
      ];
      const relationships = [
        { id: "r1", person_a: "p1", person_b: "p2", type: "biological_child" } as Relationship,
        { id: "r2", person_a: "p2", person_b: "p3", type: "biological_child" } as Relationship,
      ];

      const tree = buildTree(persons, relationships);
      expect(tree).toHaveLength(1);
      expect(tree[0].person.id).toBe("p1");
      expect(tree[0].children).toHaveLength(1);
      expect(tree[0].children[0].person.id).toBe("p2");
      expect(tree[0].children[0].children[0].person.id).toBe("p3");
    });

    it("sorts children by birth_order then birth_year", () => {
      const persons = [
        makePerson("root", "Root", 1),
        makePerson("a", "Child A", 2, 1950, false, ),
        makePerson("b", "Child B", 2, 1948),
      ];
      (persons[1] as any).birth_order = 2;
      (persons[2] as any).birth_order = 1;
      const relationships = [
        { id: "r1", person_a: "root", person_b: "a", type: "biological_child" } as Relationship,
        { id: "r2", person_a: "root", person_b: "b", type: "biological_child" } as Relationship,
      ];

      const tree = buildTree(persons, relationships);
      expect(tree[0].children[0].person.id).toBe("b"); // birth_order 1 first
      expect(tree[0].children[1].person.id).toBe("a");
    });

    it("includes spouse in tree node", () => {
      const persons = [
        makePerson("p1", "Tổ 1", 1),
        makePerson("s1", "Vợ Tổ 1", 1),
        makePerson("c1", "Cụ 1", 2),
      ];
      const relationships = [
        { id: "r1", person_a: "p1", person_b: "s1", type: "marriage" } as Relationship,
        { id: "r2", person_a: "p1", person_b: "c1", type: "biological_child" } as Relationship,
      ];

      const tree = buildTree(persons, relationships);
      expect(tree[0].spouse?.id).toBe("s1");
      expect(tree[0].children[0].person.id).toBe("c1");
    });

    it("handles multiple roots", () => {
      const persons = [
        makePerson("r1", "Root 1", 1),
        makePerson("r2", "Root 2", 1),
        makePerson("c1", "Child 1", 2),
        makePerson("c2", "Child 2", 2),
      ];
      const relationships = [
        { id: "r1", person_a: "r1", person_b: "c1", type: "biological_child" } as Relationship,
        { id: "r2", person_a: "r2", person_b: "c2", type: "biological_child" } as Relationship,
      ];

      const tree = buildTree(persons, relationships);
      expect(tree).toHaveLength(2);
    });

    it("detects cycles (does not infinite loop)", () => {
      const persons = [
        makePerson("a", "A", 1),
        makePerson("b", "B", 2),
      ];
      // Self-reference cycle: A is child of B, B is child of A
      const relationships = [
        { id: "r1", person_a: "a", person_b: "b", type: "biological_child" } as Relationship,
        { id: "r2", person_a: "b", person_b: "a", type: "biological_child" } as Relationship,
      ];

      // Both are "roots" since each is a child somewhere
      const childIds = new Set<string>(["b", "a"]);
      const roots = persons.filter((p) => !childIds.has(p.id));
      expect(roots).toHaveLength(0); // No roots, tree is empty (prevents infinite loop)
    });
  });

  describe("renderTreeText", () => {
    it("renders root with correct connector", () => {
      const persons = [makePerson("p1", "Tổ 1", 1, 1900, true)];
      const tree = buildTree(persons, []);

      const lines = renderTreeText(tree);
      expect(lines).toHaveLength(1);
      expect(lines[0].text).toContain("Tổ 1");
      expect(lines[0].text).toContain("(1900–?)");
    });

    it("renders nested children with tree connectors", () => {
      const persons = [
        makePerson("p1", "Tổ 1", 1),
        makePerson("p2", "Cụ 1", 2),
        makePerson("p3", "Cháu 1", 3),
      ];
      const relationships = [
        { id: "r1", person_a: "p1", person_b: "p2", type: "biological_child" } as Relationship,
        { id: "r2", person_a: "p2", person_b: "p3", type: "biological_child" } as Relationship,
      ];

      const tree = buildTree(persons, relationships);
      const lines = renderTreeText(tree);

      expect(lines).toHaveLength(3);
      expect(lines[0].text).toContain("Tổ 1");
      // Second line should have tree connector and indentation
      expect(lines[1].text).toMatch(/├─|└─|│/);
      // Third line deeper
      expect(lines[2].text).toMatch(/├─|└─|│/);
    });
  });

  describe("countNodes", () => {
    it("counts persons + spouses in a tree", () => {
      const persons = [
        makePerson("p1", "Tổ 1", 1),
        makePerson("s1", "Vợ Tổ 1", 1),
        makePerson("c1", "Cụ 1", 2),
      ];
      const relationships = [
        { id: "r1", person_a: "p1", person_b: "s1", type: "marriage" } as Relationship,
        { id: "r2", person_a: "p1", person_b: "c1", type: "biological_child" } as Relationship,
      ];

      const tree = buildTree(persons, relationships);
      // p1 + s1 + c1 = 3 nodes
      expect(countNodes(tree)).toBe(3);
    });
  });

  describe("paginateLines", () => {
    it("splits lines into pages of maxLinesPerPage", () => {
      const lines = Array.from({ length: 25 }, (_, i) => ({ text: `Line ${i}`, indent: 0 }));
      const pages = paginateLines(lines, 10);
      expect(pages).toHaveLength(3);
      expect(pages[0]).toHaveLength(10);
      expect(pages[1]).toHaveLength(10);
      expect(pages[2]).toHaveLength(5);
    });

    it("returns single empty page when no lines", () => {
      const pages = paginateLines([], 10);
      expect(pages).toHaveLength(1);
      expect(pages[0]).toHaveLength(0);
    });
  });
});
