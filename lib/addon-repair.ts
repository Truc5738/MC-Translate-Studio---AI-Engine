import JSZip from "jszip";

const JSON_FILE = /\.json$/i;
const FUNCTION_FILE = /\.mcfunction$/i;
const ARCHIVE_FILE = /\.(mcaddon|mcpack|zip)$/i;
const MAX_DEPTH = 3;

// Removes JavaScript-style comments without touching // inside quoted strings.
function stripJsonComments(input: string) {
  let output = "";
  let quote = false;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    const n = input[i + 1];
    if (lineComment) {
      if (c === "\n") { lineComment = false; output += c; }
      else output += " ";
      continue;
    }
    if (blockComment) {
      if (c === "*" && n === "/") { blockComment = false; output += "  "; i++; }
      else output += c === "\n" ? "\n" : " ";
      continue;
    }
    if (quote) {
      output += c;
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') quote = false;
      continue;
    }
    if (c === '"') { quote = true; output += c; continue; }
    if (c === "/" && n === "/") { lineComment = true; output += "  "; i++; continue; }
    if (c === "/" && n === "*") { blockComment = true; output += "  "; i++; continue; }
    output += c;
  }
  return output;
}

async function repairArchive(input: Buffer, depth: number): Promise<{ buffer: Buffer; repaired: string[] }> {
  const zip = await JSZip.loadAsync(input);
  const out = new JSZip();
  const repaired: string[] = [];
  for (const path of Object.keys(zip.files)) {
    const entry = zip.files[path];
    if (entry.dir) { out.folder(path); continue; }
    const data = await entry.async("nodebuffer");
    if (ARCHIVE_FILE.test(path) && depth < MAX_DEPTH) {
      try {
        const nested = await repairArchive(data, depth + 1);
        out.file(path, nested.buffer);
        repaired.push(...nested.repaired.map((item) => `${path}/${item}`));
        continue;
      } catch { /* Keep unknown nested files unchanged. */ }
    }
    if (JSON_FILE.test(path)) {
      const text = data.toString("utf8");
      try { JSON.parse(text); out.file(path, data); }
      catch {
        const clean = stripJsonComments(text);
        try {
          out.file(path, `${JSON.stringify(JSON.parse(clean), null, 2)}\n`);
          repaired.push(path);
        } catch { out.file(path, data); }
      }
      continue;
    }
    if (FUNCTION_FILE.test(path)) {
      const text = data.toString("utf8");
      const clean = text.replace(/^(\s*)\/+(?=\S)/gm, "$1");
      out.file(path, clean);
      if (clean !== text) repaired.push(path);
      continue;
    }
    out.file(path, data);
  }
  return { buffer: await out.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }), repaired };
}

export async function repairAddon(input: Buffer) {
  return repairArchive(input, 0);
}
