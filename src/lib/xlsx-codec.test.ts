import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { buildXlsxBuffer, readXlsxSheets } from "./xlsx-codec";

describe("xlsx-codec", () => {
  it("round-trips headers, numbers, booleans, entities, nulls, and wide columns (>26)", () => {
    const headers = Array.from({ length: 28 }, (_, idx) => `Col_${idx + 1}`);
    const row1: Record<string, unknown> = {
      Col_1: "1 Star",
      Col_2: "Bloodied & Furious <Test> \"Q\" 'A'",
      Col_3: 15,
      Col_4: true,
      Col_5: false,
      Col_6: null,
      Col_28: "Wide Column AB"
    };
    const buf = buildXlsxBuffer("Effects", headers, [row1]);
    const sheets = readXlsxSheets(buf);

    expect(sheets).toHaveLength(1);
    expect(sheets[0].name).toBe("Effects");
    expect(sheets[0].rows[0]).toEqual(headers);
    expect(sheets[0].rows[1][0]).toBe("1 Star");
    expect(sheets[0].rows[1][1]).toBe("Bloodied & Furious <Test> \"Q\" 'A'");
    expect(sheets[0].rows[1][2]).toBe(15);
    expect(sheets[0].rows[1][3]).toBe(true);
    expect(sheets[0].rows[1][4]).toBe(false);
    expect(sheets[0].rows[1][5]).toBeNull();
    expect(sheets[0].rows[1][27]).toBe("Wide Column AB");
  });

  it("parses multi-sheet workbooks with sharedStrings, rich-text, sparse cells, and formula strings", () => {
    const workbookXml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets>' +
      '<sheet name="1 Star" sheetId="1" r:id="rId1"/>' +
      '<sheet name="All Tiers" sheetId="2" r:id="rId2"/>' +
      '</sheets></workbook>';

    const relsXml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/xl/worksheets/sheet2.xml"/>' +
      '</Relationships>';

    const sharedStringsXml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="2" uniqueCount="2">' +
      '<si><t>Effect Name</t></si>' +
      '<si><r><t>Anti-</t></r><r><t>Armor &amp; Piercing</t></r></si>' +
      '</sst>';

    const sheet1Xml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>Modules</t></is></c></row>' +
      '<row r="3"><c r="A3" t="s"><v>1</v></c><c r="B3" t="str"><v>Computed</v></c><c r="C3"><v>30</v></c></row>' +
      '</sheetData></worksheet>';

    const sheet2Xml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' +
      '<row r="1"><c r="A1" t="inlineStr"><is><t>Tier</t></is></c></row>' +
      '</sheetData></worksheet>';

    const buf = zipSync({
      "xl/workbook.xml": strToU8(workbookXml),
      "xl/_rels/workbook.xml.rels": strToU8(relsXml),
      "xl/sharedStrings.xml": strToU8(sharedStringsXml),
      "xl/worksheets/sheet1.xml": strToU8(sheet1Xml),
      "xl/worksheets/sheet2.xml": strToU8(sheet2Xml)
    });

    const sheets = readXlsxSheets(buf);
    expect(sheets.map((s) => s.name)).toEqual(["1 Star", "All Tiers"]);
    expect(sheets[0].rows).toEqual([
      ["Effect Name", null, "Modules"],
      [],
      ["Anti-Armor & Piercing", "Computed", 30]
    ]);
    expect(sheets[1].rows).toEqual([["Tier"]]);
  });

  it("throws on invalid zip archives", () => {
    expect(() => readXlsxSheets(new Uint8Array([1, 2, 3, 4]))).toThrow();
  });
});
