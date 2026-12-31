/** @jest-environment jsdom */
import { enginesHere, wordsToText } from "@/components/assistant/voice";

describe("speaking instead of typing", () => {
  afterEach(() => {
    delete (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
  });

  it("puts the words heard together, with a space only where a word does not join the one before", () => {
    expect(wordsToText([{ text: "Ông" }, { text: "nội" }, { text: "," , join: true }, { text: "sinh" }, { text: "năm" }, { text: "1920" }])).toBe("Ông nội, sinh năm 1920");
    expect(wordsToText([{ text: "Một" }, { text: "\n" }, { text: "Hai" }])).toBe("Một\n Hai");
  });

  it("offers only the ways this browser has", () => {
    expect(enginesHere("vi")).toEqual([]);
    (window as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition = class {};
    expect(enginesHere("en")).toEqual(["browser"]);
  });
});
