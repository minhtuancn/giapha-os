import { Person, Relationship, GraveRecord, GraveEvent, FamilyEvent } from "@/types";
import JSZip from "jszip";
import Papa from "papaparse";

export async function exportToCsvZip(data: {
  persons: Partial<Person>[];
  relationships: Partial<Relationship>[];
  graves?: Partial<GraveRecord>[];
  grave_events?: Partial<GraveEvent>[];
  family_events?: Partial<FamilyEvent>[];
}): Promise<Blob> {
  const personsCsv = Papa.unparse(data.persons);
  const relationshipsCsv = Papa.unparse(data.relationships);

  const zip = new JSZip();
  zip.file("persons.csv", personsCsv);
  zip.file("relationships.csv", relationshipsCsv);

  if (data.graves && data.graves.length > 0) {
    zip.file("graves.csv", Papa.unparse(data.graves));
  }

  if (data.grave_events && data.grave_events.length > 0) {
    zip.file("grave_events.csv", Papa.unparse(data.grave_events));
  }

  if (data.family_events && data.family_events.length > 0) {
    zip.file("family_events.csv", Papa.unparse(data.family_events));
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  return zipBlob;
}

export async function parseCsvZip(zipBlob: Blob): Promise<{
  persons: Partial<Person>[];
  relationships: Partial<Relationship>[];
  graves?: Partial<GraveRecord>[];
  grave_events?: Partial<GraveEvent>[];
  family_events?: Partial<FamilyEvent>[];
}> {
  const zip = new JSZip();
  const loadedZip = await zip.loadAsync(zipBlob);

  const personsFile = loadedZip.file("persons.csv");
  const relationshipsFile = loadedZip.file("relationships.csv");

  if (!personsFile || !relationshipsFile) {
    throw new Error(
      "File ZIP không hợp lệ: thiếu persons.csv hoặc relationships.csv.",
    );
  }

  const personsCsvStr = await personsFile.async("text");
  const relationshipsCsvStr = await relationshipsFile.async("text");

  const personsParsed = Papa.parse<Partial<Person>>(personsCsvStr, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true, // Tự động convert số và boolean
  });

  const relationshipsParsed = Papa.parse<Partial<Relationship>>(
    relationshipsCsvStr,
    {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
    },
  );

  if (personsParsed.errors.length > 0) {
    console.error("Lỗi parse persons.csv:", personsParsed.errors);
  }

  if (relationshipsParsed.errors.length > 0) {
    console.error("Lỗi parse relationships.csv:", relationshipsParsed.errors);
  }

  const result: {
    persons: Partial<Person>[];
    relationships: Partial<Relationship>[];
    graves?: Partial<GraveRecord>[];
    grave_events?: Partial<GraveEvent>[];
    family_events?: Partial<FamilyEvent>[];
  } = {
    persons: personsParsed.data,
    relationships: relationshipsParsed.data,
  };

  // Parse optional grave_records (backwards compatible)
  const gravesFile = loadedZip.file("graves.csv");
  if (gravesFile) {
    const gravesCsvStr = await gravesFile.async("text");
    const gravesParsed = Papa.parse<Partial<GraveRecord>>(gravesCsvStr, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
    });
    if (gravesParsed.errors.length > 0) {
      console.error("Lỗi parse graves.csv:", gravesParsed.errors);
    }
    result.graves = gravesParsed.data;
  }

  // Parse optional grave_events
  const graveEventsFile = loadedZip.file("grave_events.csv");
  if (graveEventsFile) {
    const graveEventsCsvStr = await graveEventsFile.async("text");
    const graveEventsParsed = Papa.parse<Partial<GraveEvent>>(graveEventsCsvStr, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
    });
    if (graveEventsParsed.errors.length > 0) {
      console.error("Lỗi parse grave_events.csv:", graveEventsParsed.errors);
    }
    result.grave_events = graveEventsParsed.data;
  }

  // Parse optional family_events
  const familyEventsFile = loadedZip.file("family_events.csv");
  if (familyEventsFile) {
    const familyEventsCsvStr = await familyEventsFile.async("text");
    const familyEventsParsed = Papa.parse<Partial<FamilyEvent>>(familyEventsCsvStr, {
      header: true,
      skipEmptyLines: true,
      dynamicTyping: true,
    });
    if (familyEventsParsed.errors.length > 0) {
      console.error("Lỗi parse family_events.csv:", familyEventsParsed.errors);
    }
    result.family_events = familyEventsParsed.data;
  }

  return result;
}
