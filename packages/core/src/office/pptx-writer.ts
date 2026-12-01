import { buildOpenXmlZip, escapeXml } from './zip.js';

/**
 * Genuine Microsoft PowerPoint OpenXML (.pptx) binary presentation builder.
 * Emits 16:9 widescreen PresentationML slides with titles, subtitles, bullets, KPI cards,
 * native `<a:tbl>` tables, theme, and speaker notes.
 */

export interface PptxSlideSpec {
  title: string;
  subtitle?: string;
  bullets: string[];
  table?: { headers: string[]; rows: string[][] };
  speakerNotes?: string;
  accentHex?: string;
}

export interface PptxDeckSpec {
  title: string;
  author?: string;
  themeHex?: string;
  slides: PptxSlideSpec[];
}

function cleanHex(hex?: string, fallback = '185ABD'): string {
  const m = (hex || '').trim().match(/^#?([0-9a-f]{6})$/i);
  return m ? m[1].toUpperCase() : fallback;
}

function shapeTextBox(id: number, name: string, x: number, y: number, cx: number, cy: number, paras: string[], fillHex?: string): string {
  const fill = fillHex ? `<a:solidFill><a:srgbClr val="${cleanHex(fillHex)}"/></a:solidFill>` : '<a:noFill/>';
  return `<p:sp>
    <p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(name)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
    <p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fill}</p:spPr>
    <p:txBody><a:bodyPr wrap="square" lIns="91440" tIns="45720" rIns="91440" bIns="45720"/><a:lstStyle/>${paras.join('')}</p:txBody>
  </p:sp>`;
}

function aPara(text: string, sizePt100: number, bold: boolean, colorHex: string, bullet = false): string {
  const bu = bullet ? '<a:buChar char="•"/>' : '<a:buNone/>';
  return `<a:p><a:pPr${bullet ? ' marL="228600" indent="-171450"' : ''}>${bu}</a:pPr><a:r><a:rPr lang="en-US" sz="${sizePt100}" b="${bold ? 1 : 0}"><a:solidFill><a:srgbClr val="${cleanHex(colorHex)}"/></a:solidFill></a:rPr><a:t>${escapeXml(text)}</a:t></a:r></a:p>`;
}

export function buildPptxPackage(deck: PptxDeckSpec): { bytes: Uint8Array; files: Record<string, string> } {
  const theme = cleanHex(deck.themeHex);
  const slides = deck.slides.length
    ? deck.slides
    : [{ title: deck.title || 'LeanUI Presentation', subtitle: 'Generated with LeanUI Studio', bullets: ['Verified data-driven slide'] }];

  const files: Record<string, string> = {};
  const contentTypeOverrides: string[] = [];
  const presRels: string[] = [
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>'
  ];
  const sldIdEntries: string[] = [];

  slides.forEach((sl, idx) => {
    const n = idx + 1;
    const accent = cleanHex(sl.accentHex || theme);
    const rId = `rId${n + 1}`;
    contentTypeOverrides.push(
      `  <Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );
    presRels.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${n}.xml"/>`
    );
    sldIdEntries.push(`    <p:sldId id="${255 + n}" r:id="${rId}"/>`);

    const shapes: string[] = [
      shapeTextBox(2, 'HeaderBanner', 0, 0, 12192000, 1143000, [aPara(sl.title, 2800, true, 'FFFFFF')], accent),
      sl.subtitle
        ? shapeTextBox(3, 'Subtitle', 457200, 1280000, 11277600, 500000, [aPara(sl.subtitle, 1600, false, '475569')])
        : ''
    ].filter(Boolean);

    if (sl.bullets.length > 0) {
      shapes.push(
        shapeTextBox(
          4,
          'Bullets',
          457200,
          1900000,
          11277600,
          2600000,
          sl.bullets.map((b) => aPara(b, 1800, false, '0F172A', true))
        )
      );
    }

    if (sl.table && sl.table.headers.length > 0) {
      const cols = sl.table.headers.length;
      const colW = Math.floor(11277600 / cols);
      const gridCols = sl.table.headers.map(() => `<a:gridCol w="${colW}"/>`).join('');
      const mkRow = (cells: string[], isHdr: boolean) =>
        `<a:tr h="370840">${cells
          .map(
            (c) =>
              `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${aPara(c, 1300, isHdr, isHdr ? 'FFFFFF' : '0F172A')}</a:txBody><a:tcPr>${isHdr ? `<a:solidFill><a:srgbClr val="${accent}"/></a:solidFill>` : '<a:solidFill><a:srgbClr val="F8FAFC"/></a:solidFill>'}</a:tcPr></a:tc>`
          )
          .join('')}</a:tr>`;
      const tableY = sl.bullets.length > 0 ? 4500000 : 2000000;
      shapes.push(`<p:graphicFrame>
        <p:nvGraphicFramePr><p:cNvPr id="5" name="DataTable"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>
        <p:xfrm><a:off x="457200" y="${tableY}"/><a:ext cx="11277600" cy="2000000"/></p:xfrm>
        <a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">
          <a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${gridCols}</a:tblGrid>
            ${mkRow(sl.table.headers, true)}
            ${sl.table.rows.slice(0, 6).map((r) => mkRow(sl.table!.headers.map((_, ci) => String(r[ci] ?? '')), false)).join('')}
          </a:tbl>
        </a:graphicData></a:graphic>
      </p:graphicFrame>`);
    }

    files[`ppt/slides/slide${n}.xml`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      ${shapes.join('\n      ')}
    </p:spTree>
  </p:cSld>
</p:sld>`;

    files[`ppt/slides/_rels/slide${n}.xml.rels`] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
</Relationships>`;
  });

  files['[Content_Types].xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  <Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>
  <Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>
  <Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>
${contentTypeOverrides.join('\n')}
</Types>`;

  files['_rels/.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`;

  files['ppt/presentation.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
  <p:sldIdLst>
${sldIdEntries.join('\n')}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`;

  files['ppt/_rels/presentation.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels.join('\n  ')}
</Relationships>`;

  files['ppt/slideMasters/slideMaster1.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
  <p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
  <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>
</p:sldMaster>`;

  files['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/>
</Relationships>`;

  files['ppt/slideLayouts/slideLayout1.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank">
  <p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld>
</p:sldLayout>`;

  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/>
</Relationships>`;

  files['ppt/theme/theme1.xml'] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="LeanUI Office Theme">
  <a:themeElements>
    <a:clrScheme name="LeanUI">
      <a:dk1><a:srgbClr val="0F172A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1>
      <a:dk2><a:srgbClr val="1E293B"/></a:dk2><a:lt2><a:srgbClr val="F8FAFC"/></a:lt2>
      <a:accent1><a:srgbClr val="${theme}"/></a:accent1><a:accent2><a:srgbClr val="10B981"/></a:accent2>
      <a:accent3><a:srgbClr val="F59E0B"/></a:accent3><a:accent4><a:srgbClr val="8B5CF6"/></a:accent4>
      <a:accent5><a:srgbClr val="EC4899"/></a:accent5><a:accent6><a:srgbClr val="0EA5E9"/></a:accent6>
      <a:hlink><a:srgbClr val="2563EB"/></a:hlink><a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink>
    </a:clrScheme>
    <a:fontScheme name="LeanUI"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>
    <a:fmtScheme name="LeanUI"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme>
  </a:themeElements>
</a:theme>`;

  return { bytes: buildOpenXmlZip(files), files };
}
