import type { Direction, Puzzle, PuzzleCell, PuzzleClue } from "./types";

// USA Today puzzles come from the uclick XML feed:
//   https://picayune.uclick.com/comics/usaon/data/usaon{YYMMDD}-data.xml
//
// Shape (attributes only, no nested text):
//   <crossword>
//     <Title v="Funny Bone" /> <Author v="By Brian Callahan" /> ...
//     <Width v="15" /> <Height v="15" />
//     <AllAnswer v="TAU-ANTS-SCAMPI..." />   ('-' = black square, row-major)
//     <across>  <a1 a="TAU" c="Letter before upsilon" n="1" cn="1" /> ... </across>
//     <down>    <d1 a="..." c="..." n="..." cn="..." /> ... </down>
//   </crossword>
//
// `n` is the 1-based linear index of the word's start cell; `cn` is the
// displayed clue number. Clue/metadata text is percent-encoded (e.g. %22 = ").

function xmlUnescape(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function decodeText(raw: string): string {
  const unescaped = xmlUnescape(raw);
  try {
    return decodeURIComponent(unescaped);
  } catch {
    // Fallback if a stray '%' makes decodeURIComponent throw.
    return unescaped.replace(/%([0-9A-Fa-f]{2})/g, (_m, h) =>
      String.fromCharCode(parseInt(h, 16)),
    );
  }
}

function getMeta(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}\\s+v="([^"]*)"`));
  return m ? decodeText(m[1]) : "";
}

interface RawEntry {
  answer: string;
  clue: string;
  start: number; // 0-based start cell index
  number: number;
}

function parseEntries(block: string): RawEntry[] {
  const entries: RawEntry[] = [];
  const elRe = /<\w+\s+([^>]*?)\/>/g;
  let m: RegExpExecArray | null;
  while ((m = elRe.exec(block))) {
    const attrs = m[1];
    const a = attrs.match(/\ba="([^"]*)"/);
    const c = attrs.match(/\bc="([^"]*)"/);
    const n = attrs.match(/\bn="([^"]*)"/);
    const cn = attrs.match(/\bcn="([^"]*)"/);
    if (!a || !n || !cn) continue;
    entries.push({
      answer: xmlUnescape(a[1]).toUpperCase(),
      clue: c ? decodeText(c[1]) : "",
      start: parseInt(n[1], 10) - 1,
      number: parseInt(cn[1], 10),
    });
  }
  return entries;
}

export interface ParseOptions {
  date: string; // YYYY-MM-DD
  id?: string;
}

export function parseUsaTodayXml(xml: string, opts: ParseOptions): Puzzle {
  const width = parseInt(getMeta(xml, "Width") || "0", 10);
  const height = parseInt(getMeta(xml, "Height") || "0", 10);
  if (!width || !height) {
    throw new Error("USA Today puzzle: missing width/height");
  }

  const flat = getMeta(xml, "AllAnswer").replace(/\s+/g, "");
  if (flat.length !== width * height) {
    throw new Error(
      `USA Today puzzle: grid size mismatch (${flat.length} vs ${width * height})`,
    );
  }

  const grid: PuzzleCell[] = Array.from(flat, (ch) => ({
    solution: ch === "-" ? null : ch.toUpperCase(),
    number: null,
  }));

  const acrossBlock = (xml.match(/<across>([\s\S]*?)<\/across>/) || [, ""])[1];
  const downBlock = (xml.match(/<down>([\s\S]*?)<\/down>/) || [, ""])[1];

  const clues: PuzzleClue[] = [];

  const addClues = (block: string, direction: Direction) => {
    for (const e of parseEntries(block)) {
      const cells: number[] = [];
      for (let k = 0; k < e.answer.length; k++) {
        cells.push(direction === "across" ? e.start + k : e.start + k * width);
      }
      if (grid[e.start]) grid[e.start].number = e.number;
      clues.push({
        number: e.number,
        direction,
        clue: e.clue,
        answer: e.answer,
        cells,
      });
    }
  };

  addClues(acrossBlock, "across");
  addClues(downBlock, "down");

  if (clues.length === 0) {
    throw new Error("USA Today puzzle: no clues parsed");
  }

  return {
    id: opts.id ?? `usatoday-${opts.date}`,
    source: "usatoday",
    date: opts.date,
    title: getMeta(xml, "Title"),
    author: getMeta(xml, "Author"),
    editor: getMeta(xml, "Editor"),
    copyright: getMeta(xml, "Copyright"),
    width,
    height,
    grid,
    clues,
  };
}

/** Build the uclick feed URL for a given JS Date (uses local date parts). */
export function usaTodayFeedUrl(date: Date): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `https://picayune.uclick.com/comics/usaon/data/usaon${yy}${mm}${dd}-data.xml`;
}
