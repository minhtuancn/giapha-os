/**
 * Comprehensive kinship helper tests
 * Covers all scenarios from Issues #15 and #29
 */
import { computeKinship, PersonNode } from "@/utils/kinshipHelpers";

// ── Test data factories ──────────────────────────────────────────────

let idCounter = 0;
function makePerson(
  overrides: Partial<PersonNode> & { full_name: string; gender: PersonNode["gender"] },
): PersonNode {
  return {
    id: `p${++idCounter}`,
    birth_year: null,
    birth_order: null,
    generation: null,
    is_in_law: false,
    ...overrides,
  };
}

function rel(type: string, parent: string, child: string) {
  return { type, person_a: parent, person_b: child };
}

function marriage(a: string, b: string) {
  return { type: "marriage", person_a: a, person_b: b };
}

// ── Reset counter between describe blocks ────────────────────────────

beforeEach(() => {
  idCounter = 0;
});

// ── Direct lineage ──────────────────────────────────────────────────

describe("Quan hệ trực hệ", () => {
  test("Bố → Con trai", () => {
    const father = makePerson({ id: "father", full_name: "Bố", gender: "male" });
    const son = makePerson({ id: "son", full_name: "Con Trai", gender: "male" });
    const persons = [father, son];
    const rels = [rel("biological_child", "father", "son")];

    const result = computeKinship(father, son, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Con");
    expect(result!.bCallsA).toBe("Bố");
  });

  test("Bố → Con gái", () => {
    const father = makePerson({ id: "father", full_name: "Bố", gender: "male" });
    const daughter = makePerson({ id: "daughter", full_name: "Con Gái", gender: "female" });
    const persons = [father, daughter];
    const rels = [rel("biological_child", "father", "daughter")];

    const result = computeKinship(father, daughter, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Con");
    expect(result!.bCallsA).toBe("Bố");
  });

  test("Mẹ → Con trai", () => {
    const mother = makePerson({ id: "mother", full_name: "Mẹ", gender: "female" });
    const son = makePerson({ id: "son", full_name: "Con Trai", gender: "male" });
    const persons = [mother, son];
    const rels = [rel("biological_child", "mother", "son")];

    const result = computeKinship(mother, son, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Con");
    expect(result!.bCallsA).toBe("Mẹ");
  });

  test("Ông nội → Cháu trai", () => {
    const grandpa = makePerson({ id: "gpa", full_name: "Ông", gender: "male" });
    const father = makePerson({ id: "father", full_name: "Bố", gender: "male" });
    const grandson = makePerson({ id: "grandson", full_name: "Cháu", gender: "male" });
    const persons = [grandpa, father, grandson];
    const rels = [
      rel("biological_child", "gpa", "father"),
      rel("biological_child", "father", "grandson"),
    ];

    const result = computeKinship(grandpa, grandson, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Cháu");
    expect(result!.bCallsA).toBe("Ông nội");
  });

  test("Ông ngoại → Cháu (qua mẹ)", () => {
    const grandpa = makePerson({ id: "gpa", full_name: "Ông Ngoại", gender: "male" });
    const mother = makePerson({ id: "mother", full_name: "Mẹ", gender: "female" });
    const grandson = makePerson({ id: "grandson", full_name: "Cháu", gender: "male" });
    const persons = [grandpa, mother, grandson];
    const rels = [
      rel("biological_child", "gpa", "mother"),
      rel("biological_child", "mother", "grandson"),
    ];

    const result = computeKinship(grandpa, grandson, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Cháu");
    expect(result!.bCallsA).toBe("Ông ngoại");
  });
});

// ── Siblings ──────────────────────────────────────────────────────────

describe("Anh chị em ruột", () => {
  test("Anh trai → Em trai", () => {
    const father = makePerson({ id: "father", full_name: "Bố", gender: "male" });
    const elder = makePerson({
      id: "elder",
      full_name: "Anh",
      gender: "male",
      birth_order: 1,
    });
    const younger = makePerson({
      id: "younger",
      full_name: "Em",
      gender: "male",
      birth_order: 2,
    });
    const persons = [father, elder, younger];
    const rels = [
      rel("biological_child", "father", "elder"),
      rel("biological_child", "father", "younger"),
    ];

    const result = computeKinship(elder, younger, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Em trai");
    expect(result!.bCallsA).toBe("Anh trai");
  });

  test("Chị gái → Em gái", () => {
    const father = makePerson({ id: "father", full_name: "Bố", gender: "male" });
    const elder = makePerson({
      id: "elder",
      full_name: "Chị",
      gender: "female",
      birth_order: 1,
    });
    const younger = makePerson({
      id: "younger",
      full_name: "Em",
      gender: "female",
      birth_order: 2,
    });
    const persons = [father, elder, younger];
    const rels = [
      rel("biological_child", "father", "elder"),
      rel("biological_child", "father", "younger"),
    ];

    const result = computeKinship(elder, younger, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Em gái");
    expect(result!.bCallsA).toBe("Chị gái");
  });
});

// ── Issue #15: In-law relationships ──────────────────────────────────

describe("Issue #15: Quan hệ dâu rể", () => {
  // Setup: Grandpa → Father → Daughter(D) married to Son-in-law(SIL)
  let father: PersonNode;
  let daughter: PersonNode;
  let sonInLaw: PersonNode;
  let persons: PersonNode[];
  let rels: ReturnType<typeof rel>[];

  beforeEach(() => {
    idCounter = 0;
    father = makePerson({ id: "father", full_name: "Bố Vợ", gender: "male" });
    daughter = makePerson({ id: "daughter", full_name: "Con Gái", gender: "female" });
    sonInLaw = makePerson({ id: "sil", full_name: "Con Rể", gender: "male" });
    persons = [father, daughter, sonInLaw];
    rels = [
      rel("biological_child", "father", "daughter"),
      marriage("sil", "daughter"),
    ];
  });

  test("Bố vợ gọi con rể phải là 'Con rể', KHÔNG phải 'Con gái'", () => {
    const result = computeKinship(father, sonInLaw, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Con rể");
    expect(result!.aCallsB).not.toContain("gái");
  });

  test("Con rể gọi bố vợ phải là 'Bố vợ'", () => {
    const result = computeKinship(sonInLaw, father, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Bố vợ");
  });

  test("Em trai chồng gọi chị dâu phải là 'Chị dâu', KHÔNG phải 'Anh rể'", () => {
    const mother = makePerson({ id: "mother", full_name: "Mẹ", gender: "female" });
    const elderBro = makePerson({
      id: "elder",
      full_name: "Anh Trai",
      gender: "male",
      birth_order: 1,
    });
    const youngerBro = makePerson({
      id: "younger",
      full_name: "Em Trai",
      gender: "male",
      birth_order: 2,
    });
    const wife = makePerson({ id: "wife", full_name: "Chị Dâu", gender: "female" });
    const allPersons = [mother, elderBro, youngerBro, wife];
    const allRels = [
      rel("biological_child", "mother", "elder"),
      rel("biological_child", "mother", "younger"),
      marriage("elder", "wife"),
    ];

    // Em trai (younger) gọi chị dâu (wife of elder)
    const result = computeKinship(youngerBro, wife, allPersons, allRels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Chị dâu");
    expect(result!.aCallsB).not.toBe("Anh rể");
  });

  test("Chị dâu gọi em trai chồng phải là 'Em chồng'", () => {
    const mother = makePerson({ id: "mother", full_name: "Mẹ", gender: "female" });
    const elderBro = makePerson({
      id: "elder",
      full_name: "Anh Trai",
      gender: "male",
      birth_order: 1,
    });
    const youngerBro = makePerson({
      id: "younger",
      full_name: "Em Trai",
      gender: "male",
      birth_order: 2,
    });
    const wife = makePerson({ id: "wife", full_name: "Chị Dâu", gender: "female" });
    const allPersons = [mother, elderBro, youngerBro, wife];
    const allRels = [
      rel("biological_child", "mother", "elder"),
      rel("biological_child", "mother", "younger"),
      marriage("elder", "wife"),
    ];

    // Chị dâu (wife) gọi em trai chồng (younger)
    const result = computeKinship(wife, youngerBro, allPersons, allRels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Em chồng");
  });

  test("Con dâu gọi bố chồng phải là 'Bố chồng'", () => {
    const fatherInLaw = makePerson({ id: "fil", full_name: "Bố Chồng", gender: "male" });
    const son = makePerson({ id: "son", full_name: "Con Trai", gender: "male" });
    const daughterInLaw = makePerson({ id: "dil", full_name: "Con Dâu", gender: "female" });
    const allPersons = [fatherInLaw, son, daughterInLaw];
    const allRels = [
      rel("biological_child", "fil", "son"),
      marriage("son", "dil"),
    ];

    const result = computeKinship(daughterInLaw, fatherInLaw, allPersons, allRels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Bố chồng");
  });

  test("Bố chồng gọi con dâu phải là 'Con dâu'", () => {
    const fatherInLaw = makePerson({ id: "fil", full_name: "Bố Chồng", gender: "male" });
    const son = makePerson({ id: "son", full_name: "Con Trai", gender: "male" });
    const daughterInLaw = makePerson({ id: "dil", full_name: "Con Dâu", gender: "female" });
    const allPersons = [fatherInLaw, son, daughterInLaw];
    const allRels = [
      rel("biological_child", "fil", "son"),
      marriage("son", "dil"),
    ];

    const result = computeKinship(fatherInLaw, daughterInLaw, allPersons, allRels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Con dâu");
  });
});

// ── Issue #29: Complex in-law kinship ────────────────────────────────

describe("Issue #29: Kinship phức tạp", () => {
  /**
   * Family tree for issue #29:
   * Ông (grandpa)
   *  ├─ Bố (father, birth_order=1, male)
   *  │   └─ Cháu A (personA, male)
   *  └─ Chú (uncle, birth_order=2, male)
   *      └─ Em họ (cousin, male) ── married to ── Vợ em họ (female)
   */
  let grandpa: PersonNode;
  let father: PersonNode;
  let uncle: PersonNode;
  let personA: PersonNode;
  let cousin: PersonNode;
  let cousinWife: PersonNode;
  let persons: PersonNode[];
  let rels: ReturnType<typeof rel>[];

  beforeEach(() => {
    idCounter = 0;
    grandpa = makePerson({ id: "gpa", full_name: "Ông", gender: "male" });
    father = makePerson({
      id: "father",
      full_name: "Bố",
      gender: "male",
      birth_order: 1,
    });
    uncle = makePerson({
      id: "uncle",
      full_name: "Chú",
      gender: "male",
      birth_order: 2,
    });
    personA = makePerson({ id: "A", full_name: "Cháu A", gender: "male" });
    cousin = makePerson({ id: "cousin", full_name: "Em Họ", gender: "male" });
    cousinWife = makePerson({ id: "cwife", full_name: "Vợ Em Họ", gender: "female" });
    persons = [grandpa, father, uncle, personA, cousin, cousinWife];
    rels = [
      rel("biological_child", "gpa", "father"),
      rel("biological_child", "gpa", "uncle"),
      rel("biological_child", "father", "A"),
      rel("biological_child", "uncle", "cousin"),
      marriage("cousin", "cwife"),
    ];
  });

  test("Cháu gọi Chú (em bố, bên nội) phải là 'Chú'", () => {
    const result = computeKinship(personA, uncle, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Chú");
    expect(result!.bCallsA).toBe("Cháu");
  });

  test("Anh họ / Em họ cùng thế hệ", () => {
    const result = computeKinship(personA, cousin, persons, rels);
    expect(result).not.toBeNull();
    // personA's branch (father) has birth_order=1, cousin's branch (uncle) has birth_order=2
    // So father is senior → personA is on senior branch → personA should call cousin "Em họ"
    expect(result!.aCallsB).toBe("Em họ");
    expect(result!.bCallsA).toContain("Anh họ");
  });

  test("Vợ chú họ phải là 'Thím họ', không phải 'Cô chồng (họ)'", () => {
    // Create a deeper tree where uncle becomes "chú họ"
    // Great-grandpa → Grandpa (birth_order=1) → Father → A
    //               → Great-uncle (birth_order=2) → Cousin-uncle → married to Wife
    const ggpa = makePerson({ id: "ggpa", full_name: "Cụ", gender: "male" });
    const gpa1 = makePerson({
      id: "gpa1",
      full_name: "Ông Nội",
      gender: "male",
      birth_order: 1,
    });
    const gpa2 = makePerson({
      id: "gpa2",
      full_name: "Ông Chú",
      gender: "male",
      birth_order: 2,
    });
    const dad = makePerson({ id: "dad", full_name: "Bố", gender: "male" });
    const chuHo = makePerson({ id: "chuho", full_name: "Chú Họ", gender: "male" });
    const chuHoWife = makePerson({
      id: "chuwife",
      full_name: "Thím Họ",
      gender: "female",
    });
    const me = makePerson({ id: "me", full_name: "Tôi", gender: "male" });

    const deepPersons = [ggpa, gpa1, gpa2, dad, chuHo, chuHoWife, me];
    const deepRels = [
      rel("biological_child", "ggpa", "gpa1"),
      rel("biological_child", "ggpa", "gpa2"),
      rel("biological_child", "gpa1", "dad"),
      rel("biological_child", "gpa2", "chuho"),
      rel("biological_child", "dad", "me"),
      marriage("chuho", "chuwife"),
    ];

    const result = computeKinship(me, chuHoWife, deepPersons, deepRels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Thím họ");
  });
});

// ── Marriage (spouse) ────────────────────────────────────────────────

describe("Quan hệ hôn nhân", () => {
  test("Vợ chồng", () => {
    const husband = makePerson({ id: "h", full_name: "Chồng", gender: "male" });
    const wife = makePerson({ id: "w", full_name: "Vợ", gender: "female" });
    const persons = [husband, wife];
    const rels = [marriage("h", "w")];

    const result = computeKinship(husband, wife, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Vợ");
    expect(result!.bCallsA).toBe("Chồng");
  });
});

// ── Bác / Chú / Cô / Cậu / Dì ──────────────────────────────────────

describe("Chú bác cô cậu dì", () => {
  let grandpa: PersonNode;
  let father: PersonNode;
  let child: PersonNode;

  beforeEach(() => {
    idCounter = 0;
    grandpa = makePerson({ id: "gpa", full_name: "Ông", gender: "male" });
    father = makePerson({
      id: "father",
      full_name: "Bố",
      gender: "male",
      birth_order: 1,
    });
    child = makePerson({ id: "child", full_name: "Cháu", gender: "male" });
  });

  test("Bác trai (anh trai bố, bên nội)", () => {
    const bac = makePerson({
      id: "bac",
      full_name: "Bác Trai",
      gender: "male",
      birth_order: 1,
    });
    // Override father birth_order to be younger
    father.birth_order = 2;
    const persons = [grandpa, bac, father, child];
    const rels = [
      rel("biological_child", "gpa", "bac"),
      rel("biological_child", "gpa", "father"),
      rel("biological_child", "father", "child"),
    ];

    const result = computeKinship(child, bac, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Bác");
    expect(result!.bCallsA).toBe("Cháu");
  });

  test("Chú (em trai bố, bên nội)", () => {
    const chu = makePerson({
      id: "chu",
      full_name: "Chú",
      gender: "male",
      birth_order: 2,
    });
    const persons = [grandpa, father, chu, child];
    const rels = [
      rel("biological_child", "gpa", "father"),
      rel("biological_child", "gpa", "chu"),
      rel("biological_child", "father", "child"),
    ];

    const result = computeKinship(child, chu, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Chú");
    expect(result!.bCallsA).toBe("Cháu");
  });

  test("Cô (em gái bố, bên nội)", () => {
    const co = makePerson({
      id: "co",
      full_name: "Cô",
      gender: "female",
      birth_order: 2,
    });
    const persons = [grandpa, father, co, child];
    const rels = [
      rel("biological_child", "gpa", "father"),
      rel("biological_child", "gpa", "co"),
      rel("biological_child", "father", "child"),
    ];

    const result = computeKinship(child, co, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Cô");
    expect(result!.bCallsA).toBe("Cháu");
  });

  test("Cậu (em trai mẹ, bên ngoại)", () => {
    const grandpaM = makePerson({ id: "gpaM", full_name: "Ông Ngoại", gender: "male" });
    const mother = makePerson({
      id: "mother",
      full_name: "Mẹ",
      gender: "female",
      birth_order: 1,
    });
    const cau = makePerson({
      id: "cau",
      full_name: "Cậu",
      gender: "male",
      birth_order: 2,
    });
    const persons = [grandpaM, mother, cau, child];
    const rels = [
      rel("biological_child", "gpaM", "mother"),
      rel("biological_child", "gpaM", "cau"),
      rel("biological_child", "mother", "child"),
    ];

    const result = computeKinship(child, cau, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Cậu");
    expect(result!.bCallsA).toBe("Cháu");
  });

  test("Dì (em gái mẹ, bên ngoại)", () => {
    const grandpaM = makePerson({ id: "gpaM", full_name: "Ông Ngoại", gender: "male" });
    const mother = makePerson({
      id: "mother",
      full_name: "Mẹ",
      gender: "female",
      birth_order: 1,
    });
    const di = makePerson({
      id: "di",
      full_name: "Dì",
      gender: "female",
      birth_order: 2,
    });
    const persons = [grandpaM, mother, di, child];
    const rels = [
      rel("biological_child", "gpaM", "mother"),
      rel("biological_child", "gpaM", "di"),
      rel("biological_child", "mother", "child"),
    ];

    const result = computeKinship(child, di, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Dì");
    expect(result!.bCallsA).toBe("Cháu");
  });
});

// ── Issue #29 extra: Ông Chú / Cháu ─────────────────────────────────

describe("Issue #29: Ông Chú và Cháu", () => {
  test("Cháu gọi ông chú (em trai ông nội) phải có prefix 'Ông'", () => {
    const cụ = makePerson({ id: "cu", full_name: "Cụ Ông", gender: "male" });
    const ôngNội = makePerson({
      id: "ongnoi",
      full_name: "Ông Nội",
      gender: "male",
      birth_order: 1,
    });
    const ôngChú = makePerson({
      id: "ongchu",
      full_name: "Ông Chú",
      gender: "male",
      birth_order: 2,
    });
    const bố = makePerson({ id: "bo", full_name: "Bố", gender: "male" });
    const cháu = makePerson({ id: "chau", full_name: "Cháu", gender: "male" });

    const persons = [cụ, ôngNội, ôngChú, bố, cháu];
    const rels = [
      rel("biological_child", "cu", "ongnoi"),
      rel("biological_child", "cu", "ongchu"),
      rel("biological_child", "ongnoi", "bo"),
      rel("biological_child", "bo", "chau"),
    ];

    const result = computeKinship(cháu, ôngChú, persons, rels);
    expect(result).not.toBeNull();
    // Ông Chú = em trai ông nội, cháu cách 3 đời từ LCA(cụ)
    // Ông Chú cách 1 đời từ LCA(cụ)
    // depthA=3, depthB=1 → prefix "Ông " + "Chú" = "Ông Chú"
    expect(result!.aCallsB).toBe("Ông Chú");
    expect(result!.bCallsA).toBe("Cháu");
  });

  test("Cháu gọi bà cô (em gái ông nội) phải có prefix 'Bà'", () => {
    const cụ = makePerson({ id: "cu", full_name: "Cụ Ông", gender: "male" });
    const ôngNội = makePerson({
      id: "ongnoi",
      full_name: "Ông Nội",
      gender: "male",
      birth_order: 1,
    });
    const bàCô = makePerson({
      id: "baco",
      full_name: "Bà Cô",
      gender: "female",
      birth_order: 2,
    });
    const bố = makePerson({ id: "bo", full_name: "Bố", gender: "male" });
    const cháu = makePerson({ id: "chau", full_name: "Cháu", gender: "male" });

    const persons = [cụ, ôngNội, bàCô, bố, cháu];
    const rels = [
      rel("biological_child", "cu", "ongnoi"),
      rel("biological_child", "cu", "baco"),
      rel("biological_child", "ongnoi", "bo"),
      rel("biological_child", "bo", "chau"),
    ];

    const result = computeKinship(cháu, bàCô, persons, rels);
    expect(result).not.toBeNull();
    // depthA=3, depthB=1, genderB=female, bên nội, junior branch
    expect(result!.aCallsB).toBe("Bà Cô");
    expect(result!.bCallsA).toBe("Cháu");
  });
});

// ── Anh em cột chèo / Chị em dâu ───────────────────────────────────

describe("Anh em cột chèo / Chị em dâu", () => {
  test("Hai anh rể lấy hai chị em gái → Anh em cột chèo", () => {
    const father = makePerson({ id: "father", full_name: "Bố", gender: "male" });
    const sister1 = makePerson({
      id: "s1",
      full_name: "Chị Cả",
      gender: "female",
      birth_order: 1,
    });
    const sister2 = makePerson({
      id: "s2",
      full_name: "Em Gái",
      gender: "female",
      birth_order: 2,
    });
    const husband1 = makePerson({ id: "h1", full_name: "Anh Rể 1", gender: "male" });
    const husband2 = makePerson({ id: "h2", full_name: "Anh Rể 2", gender: "male" });
    const persons = [father, sister1, sister2, husband1, husband2];
    const rels = [
      rel("biological_child", "father", "s1"),
      rel("biological_child", "father", "s2"),
      marriage("h1", "s1"),
      marriage("h2", "s2"),
    ];

    const result = computeKinship(husband1, husband2, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Anh em cột chèo");
    expect(result!.bCallsA).toBe("Anh em cột chèo");
  });

  test("Hai chị em dâu lấy hai anh em trai → Chị em dâu", () => {
    const father = makePerson({ id: "father", full_name: "Bố", gender: "male" });
    const bro1 = makePerson({
      id: "b1",
      full_name: "Anh Cả",
      gender: "male",
      birth_order: 1,
    });
    const bro2 = makePerson({
      id: "b2",
      full_name: "Em Trai",
      gender: "male",
      birth_order: 2,
    });
    const wife1 = makePerson({ id: "w1", full_name: "Chị Dâu", gender: "female" });
    const wife2 = makePerson({ id: "w2", full_name: "Em Dâu", gender: "female" });
    const persons = [father, bro1, bro2, wife1, wife2];
    const rels = [
      rel("biological_child", "father", "b1"),
      rel("biological_child", "father", "b2"),
      marriage("b1", "w1"),
      marriage("b2", "w2"),
    ];

    const result = computeKinship(wife1, wife2, persons, rels);
    expect(result).not.toBeNull();
    expect(result!.aCallsB).toBe("Chị em dâu");
    expect(result!.bCallsA).toBe("Chị em dâu");
  });
});

// ── termsMap override ─────────────────────────────────────────────────────────

describe('computeKinship with custom termsMap', () => {
  test('uses termsMap father/mother terms instead of hardcoded defaults', () => {
    const father = makePerson({ id: 'father', full_name: 'Bố', gender: 'male' })
    const son = makePerson({ id: 'son', full_name: 'Con', gender: 'male' })
    const persons = [father, son]
    const rels = [{ type: 'biological_child', person_a: 'father', person_b: 'son' }]

    const termsMap = {
      father: { male: 'Ba', female: 'Ba' },
      mother: { male: 'Má', female: 'Má' },
    }

    const result = computeKinship(father, son, persons, rels, termsMap)
    expect(result).not.toBeNull()
    // son calls father "Ba" (from termsMap, not "Bố")
    expect(result!.bCallsA).toBe('Ba')
  })

  test('uses termsMap mother term when person is female', () => {
    const mother = makePerson({ id: 'mother', full_name: 'Mẹ', gender: 'female' })
    const son = makePerson({ id: 'son', full_name: 'Con', gender: 'male' })
    const persons = [mother, son]
    const rels = [{ type: 'biological_child', person_a: 'mother', person_b: 'son' }]

    const termsMap = {
      father: { male: 'Ba', female: 'Ba' },
      mother: { male: 'Má', female: 'Má' },
    }

    const result = computeKinship(mother, son, persons, rels, termsMap)
    expect(result).not.toBeNull()
    // son calls mother "Má"
    expect(result!.bCallsA).toBe('Má')
  })

  test('falls back to default term when key not in termsMap', () => {
    const father = makePerson({ id: 'father', full_name: 'Bố', gender: 'male' })
    const son = makePerson({ id: 'son', full_name: 'Con', gender: 'male' })
    const persons = [father, son]
    const rels = [{ type: 'biological_child', person_a: 'father', person_b: 'son' }]

    // Empty termsMap — all terms fall back to hardcoded defaults
    const result = computeKinship(father, son, persons, rels, {})
    expect(result).not.toBeNull()
    expect(result!.bCallsA).toBe('Bố')
  })

  test('computeKinship without termsMap behaves exactly as before (regression)', () => {
    const father = makePerson({ id: 'father', full_name: 'Bố', gender: 'male' })
    const son = makePerson({ id: 'son', full_name: 'Con', gender: 'male' })
    const persons = [father, son]
    const rels = [{ type: 'biological_child', person_a: 'father', person_b: 'son' }]

    const result = computeKinship(father, son, persons, rels)
    expect(result).not.toBeNull()
    expect(result!.bCallsA).toBe('Bố')
    expect(result!.aCallsB).toBe('Con')
  })
})
