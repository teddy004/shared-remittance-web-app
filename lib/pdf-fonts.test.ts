/** @jest-environment node */
import { readFileSync } from "fs";
import { join } from "path";
import jsPDF from "jspdf";
import {
  addEthiopicFont,
  drawText,
  hasEthiopicText,
  removeEmoji,
} from "./pdf-fonts";

it("detects Ethiopic letters", () => {
  expect(hasEthiopicText("Name: ትግስት አለሙ")).toBe(true);
  expect(hasEthiopicText("Name: Tigist Alemu")).toBe(false);
});

it("removes emoji but keeps other text", () => {
  expect(removeEmoji("Happy 🎂 Birthday 2026! ❤️👍🏽 እንኳን")).toBe(
    "Happy Birthday 2026! እንኳን"
  );
  expect(removeEmoji("🎉")).toBe("");
});

it("writes Amharic names with real Amharic letters", async () => {
  const font = readFileSync(
    join(process.cwd(), "public/fonts/NotoSansEthiopic-Regular.ttf")
  );
  const fetchMock = jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response(new Uint8Array(font)));

  const pdf = new jsPDF();
  await addEthiopicFont(pdf);
  drawText(pdf, "Name: ትግስት አለሙ", 20, 20);
  fetchMock.mockRestore();

  // The PDF maps each letter it uses back to its Unicode value
  const output = pdf.output().toLowerCase();
  for (const letter of "ትግስአለሙ") {
    const code = letter.charCodeAt(0).toString(16).padStart(4, "0");
    expect(output).toMatch(new RegExp(`<[0-9a-f]{4}><${code}>`));
  }
});
