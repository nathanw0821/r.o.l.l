import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";

export type XlsxCellValue = string | number | boolean | null;

export type XlsxSheet = {
  name: string;
  rows: XlsxCellValue[][];
};

const MAX_ZIP_ENTRIES = 512;
const MAX_TOTAL_UNCOMPRESSED_BYTES = 50 * 1024 * 1024; // 50 MB

function columnIndexToLetters(index: number): string {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function columnLettersToIndex(letters: string): number {
  let index = 0;
  for (let i = 0; i < letters.length; i += 1) {
    const code = letters.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      index = index * 26 + (code - 64);
    } else if (code >= 97 && code <= 122) {
      index = index * 26 + (code - 96);
    }
  }
  return index - 1;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function decodeXmlEntities(value: string): string {
  return value.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, entity: string) => {
    switch (entity) {
      case "amp":
        return "&";
      case "lt":
        return "<";
      case "gt":
        return ">";
      case "quot":
        return '"';
      case "apos":
        return "'";
      default: {
        if (entity.startsWith("#x") || entity.startsWith("#X")) {
          const code = Number.parseInt(entity.slice(2), 16);
          return Number.isFinite(code) ? String.fromCodePoint(code) : `&${entity};`;
        }
        if (entity.startsWith("#")) {
          const code = Number.parseInt(entity.slice(1), 10);
          return Number.isFinite(code) ? String.fromCodePoint(code) : `&${entity};`;
        }
        return `&${entity};`;
      }
    }
  });
}

function serializeCell(ref: string, raw: unknown): string {
  if (raw === null || raw === undefined) {
    return "";
  }
  if (typeof raw === "number") {
    if (Number.isFinite(raw)) {
      return `<c r="${ref}" t="n"><v>${raw}</v></c>`;
    }
    return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(String(raw))}</t></is></c>`;
  }
  if (typeof raw === "boolean") {
    return `<c r="${ref}" t="b"><v>${raw ? "1" : "0"}</v></c>`;
  }
  const text = raw instanceof Date ? raw.toISOString() : String(raw);
  const preserveSpace = /^\s|\s$/.test(text) ? ' xml:space="preserve"' : "";
  return `<c r="${ref}" t="inlineStr"><is><t${preserveSpace}>${escapeXml(text)}</t></is></c>`;
}

/** Build a single-sheet OOXML .xlsx buffer in memory using fflate. */
export function buildXlsxBuffer(
  sheetName: string,
  headers: string[],
  rows: Record<string, unknown>[]
): Uint8Array {
  const safeSheetName = escapeXml((sheetName || "Sheet1").slice(0, 31));
  const rowXmlParts: string[] = [];

  if (headers.length > 0) {
    const headerCells = headers
      .map((header, colIdx) => serializeCell(`${columnIndexToLetters(colIdx)}1`, header))
      .filter(Boolean)
      .join("");
    rowXmlParts.push(`<row r="1">${headerCells}</row>`);

    for (let rowIdx = 0; rowIdx < rows.length; rowIdx += 1) {
      const excelRow = rowIdx + 2;
      const record = rows[rowIdx];
      const cells = headers
        .map((header, colIdx) => serializeCell(`${columnIndexToLetters(colIdx)}${excelRow}`, record[header]))
        .filter(Boolean)
        .join("");
      if (cells) {
        rowXmlParts.push(`<row r="${excelRow}">${cells}</row>`);
      }
    }
  }

  const contentTypesXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    "</Types>";

  const rootRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    "</Relationships>";

  const workbookXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<sheets><sheet name="${safeSheetName}" sheetId="1" r:id="rId1"/></sheets>` +
    "</workbook>";

  const workbookRelsXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    "</Relationships>";

  const worksheetXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetData>${rowXmlParts.join("")}</sheetData>` +
    "</worksheet>";

  return zipSync({
    "[Content_Types].xml": strToU8(contentTypesXml),
    "_rels/.rels": strToU8(rootRelsXml),
    "xl/workbook.xml": strToU8(workbookXml),
    "xl/_rels/workbook.xml.rels": strToU8(workbookRelsXml),
    "xl/worksheets/sheet1.xml": strToU8(worksheetXml)
  });
}

function getXmlAttr(attrs: string, name: string): string | undefined {
  const regex = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const match = regex.exec(attrs);
  if (!match) return undefined;
  return decodeXmlEntities(match[1] ?? match[2] ?? "");
}

function extractTextRuns(xml: string): string {
  const parts: string[] = [];
  const tRegex = /<(?:[a-z0-9_]+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-z0-9_]+:)?t>/gi;
  let match: RegExpExecArray | null;
  while ((match = tRegex.exec(xml)) !== null) {
    parts.push(decodeXmlEntities(match[1]));
  }
  return parts.join("");
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<(?:[a-z0-9_]+:)?si(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-z0-9_]+:)?si>/gi;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    strings.push(extractTextRuns(match[1]));
  }
  return strings;
}

function parseWorkbookRelationships(xml: string): Map<string, string> {
  const map = new Map<string, string>();
  const relRegex = /<Relationship\s+([^>]*?)\/?>(?:<\/Relationship>)?/gi;
  let match: RegExpExecArray | null;
  while ((match = relRegex.exec(xml)) !== null) {
    const id = getXmlAttr(match[1], "Id");
    const target = getXmlAttr(match[1], "Target");
    if (id && target) {
      map.set(id, target);
    }
  }
  return map;
}

function resolveWorkbookTarget(target: string): string {
  const normalized = target.replace(/\\/g, "/");
  if (normalized.startsWith("/")) {
    return normalized.replace(/^\/+/, "");
  }
  return `xl/${normalized.replace(/^\.\//, "")}`;
}

function parseSheetCells(xml: string, sharedStrings: string[]): XlsxCellValue[][] {
  const rowsMap = new Map<number, XlsxCellValue[]>();
  let maxRow = 0;

  const rowRegex = /<(?:[a-z0-9_]+:)?row\b([^>]*)>([\s\S]*?)<\/(?:[a-z0-9_]+:)?row>/gi;
  const cellRegex = /<(?:[a-z0-9_]+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[a-z0-9_]+:)?c>)/gi;
  const valueRegex = /<(?:[a-z0-9_]+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-z0-9_]+:)?v>/i;
  const inlineRegex = /<(?:[a-z0-9_]+:)?is(?:\s[^>]*)?>([\s\S]*?)<\/(?:[a-z0-9_]+:)?is>/i;

  let rowMatch: RegExpExecArray | null;
  let autoRowIndex = 0;
  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const rowAttrs = rowMatch[1];
    const rowBody = rowMatch[2];
    const rAttr = getXmlAttr(rowAttrs, "r");
    autoRowIndex = rAttr ? Number.parseInt(rAttr, 10) : autoRowIndex + 1;
    if (!Number.isFinite(autoRowIndex) || autoRowIndex <= 0) {
      continue;
    }

    const cells: XlsxCellValue[] = [];
    let nextColIdx = 0;
    let cellMatch: RegExpExecArray | null;
    cellRegex.lastIndex = 0;

    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const cellAttrs = cellMatch[1];
      const cellBody = cellMatch[2] ?? "";
      const ref = getXmlAttr(cellAttrs, "r");
      let colIdx = nextColIdx;
      if (ref) {
        const refMatch = /^([A-Za-z]+)\d+$/.exec(ref.trim());
        if (refMatch) {
          colIdx = columnLettersToIndex(refMatch[1]);
        }
      }
      nextColIdx = colIdx + 1;

      const cellType = (getXmlAttr(cellAttrs, "t") ?? "n").toLowerCase();
      let parsedValue: XlsxCellValue = null;

      if (cellType === "inlinestr") {
        const isMatch = inlineRegex.exec(cellBody);
        parsedValue = isMatch ? extractTextRuns(isMatch[1]) : "";
      } else {
        const vMatch = valueRegex.exec(cellBody);
        if (vMatch) {
          const rawVal = decodeXmlEntities(vMatch[1]);
          if (cellType === "s") {
            const idx = Number.parseInt(rawVal, 10);
            parsedValue = Number.isFinite(idx) && idx >= 0 && idx < sharedStrings.length
              ? sharedStrings[idx]
              : rawVal;
          } else if (cellType === "b") {
            parsedValue = rawVal === "1" || rawVal.toLowerCase() === "true";
          } else if (cellType === "str" || cellType === "e") {
            parsedValue = rawVal;
          } else {
            const num = Number(rawVal);
            parsedValue = rawVal.trim().length > 0 && Number.isFinite(num) ? num : rawVal;
          }
        }
      }

      while (cells.length < colIdx) {
        cells.push(null);
      }
      cells[colIdx] = parsedValue;
    }

    rowsMap.set(autoRowIndex, cells);
    if (autoRowIndex > maxRow) {
      maxRow = autoRowIndex;
    }
  }

  const rows: XlsxCellValue[][] = [];
  for (let r = 1; r <= maxRow; r += 1) {
    rows.push(rowsMap.get(r) ?? []);
  }
  return rows;
}

/** Parse all worksheets from an OOXML .xlsx/.xlsm buffer in memory without filesystem access. */
export function readXlsxSheets(buffer: Uint8Array): XlsxSheet[] {
  let entryCount = 0;
  let totalBytes = 0;

  const files = unzipSync(buffer, {
    filter: (file) => {
      entryCount += 1;
      totalBytes += file.originalSize;
      if (entryCount > MAX_ZIP_ENTRIES) {
        throw new Error("Workbook archive exceeds maximum entry limit.");
      }
      if (totalBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
        throw new Error("Workbook archive exceeds maximum uncompressed size.");
      }
      return true;
    }
  });

  const lowerLookup = new Map<string, Uint8Array>();
  for (const [entryName, entryData] of Object.entries(files)) {
    lowerLookup.set(entryName.replace(/\\/g, "/").replace(/^\/+/, "").toLowerCase(), entryData);
  }

  const getTextFile = (entryPath: string): string | null => {
    const data = lowerLookup.get(entryPath.replace(/^\/+/, "").toLowerCase());
    return data ? strFromU8(data) : null;
  };

  const sharedStringsXml = getTextFile("xl/sharedStrings.xml");
  const sharedStrings = sharedStringsXml ? parseSharedStrings(sharedStringsXml) : [];

  const workbookXml = getTextFile("xl/workbook.xml");
  const relsXml = getTextFile("xl/_rels/workbook.xml.rels");
  const relMap = relsXml ? parseWorkbookRelationships(relsXml) : new Map<string, string>();

  const sheets: XlsxSheet[] = [];
  if (workbookXml) {
    const sheetRegex = /<(?:[a-z0-9_]+:)?sheet\s+([^>]*?)\/?>(?:<\/(?:[a-z0-9_]+:)?sheet>)?/gi;
    let match: RegExpExecArray | null;
    while ((match = sheetRegex.exec(workbookXml)) !== null) {
      const attrs = match[1];
      const name = getXmlAttr(attrs, "name");
      const rId = getXmlAttr(attrs, "r:id") ?? getXmlAttr(attrs, "id");
      const sheetId = getXmlAttr(attrs, "sheetId");
      if (!name) continue;

      const relTarget = rId ? relMap.get(rId) : undefined;
      const targetPath = relTarget
        ? resolveWorkbookTarget(relTarget)
        : `xl/worksheets/sheet${sheetId ?? String(sheets.length + 1)}.xml`;

      const sheetXml = getTextFile(targetPath);
      if (sheetXml) {
        sheets.push({
          name,
          rows: parseSheetCells(sheetXml, sharedStrings)
        });
      }
    }
  }

  return sheets;
}
