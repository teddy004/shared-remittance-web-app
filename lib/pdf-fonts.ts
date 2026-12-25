import type jsPDF from "jspdf";

const ETHIOPIC_FONT = "NotoSansEthiopic";
const ETHIOPIC_FONT_FILE = "NotoSansEthiopic-Regular.ttf";

// Letters used by Amharic and other Ethiopian languages
const ETHIOPIC_LETTERS = /[\u1200-\u139F\u2D80-\u2DDF\uAB00-\uAB2F]/;

export const hasEthiopicText = (text: string) => ETHIOPIC_LETTERS.test(text);

/**
 * Adds a font with Ethiopic and Latin letters. The fonts built into PDFs only
 * have Latin letters and print Amharic as nonsense. The file is about 420 KB,
 * so call this only when hasEthiopicText() is true.
 */
export async function addEthiopicFont(pdf: jsPDF) {
  const res = await fetch(`/fonts/${ETHIOPIC_FONT_FILE}`);
  if (!res.ok) {
    throw new Error("Could not load the Amharic font");
  }
  const bytes = new Uint8Array(await res.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  pdf.addFileToVFS(ETHIOPIC_FONT_FILE, btoa(binary));
  pdf.addFont(ETHIOPIC_FONT_FILE, ETHIOPIC_FONT, "normal");
}

const EMOJI =
  /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0F\u20E3]/gu;

/** PDF fonts have no emoji and would print them as nonsense. */
export const removeEmoji = (text: string) =>
  text.replace(EMOJI, "").replace(/ +/g, " ").trim();

/** Writes text in Helvetica, or in the Ethiopic font if the text needs it. */
export function drawText(
  pdf: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth?: number
) {
  pdf.setFont(hasEthiopicText(text) ? ETHIOPIC_FONT : "helvetica", "normal");
  pdf.text(text, x, y, maxWidth ? { maxWidth } : undefined);
}
