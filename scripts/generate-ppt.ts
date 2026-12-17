import PptxGenJS from 'pptxgenjs';
import fs from 'fs';
import path from 'path';
import { TECH_AVISHKAR_SLIDES } from '../src/data/pitchDeckData.ts';

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'EDUVERSE_Tech_Avishkar_3.0_Phase_1.pptx');

const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_16x9';
pptx.author = 'EDUVERSE Team';
pptx.company = 'ATME College of Engineering · Tech Avishkar 3.0';
pptx.title = 'EDUVERSE — Tech Avishkar 3.0 Phase 1 Presentation';

const COLORS = {
  bg: 'F8FAFC',
  white: 'FFFFFF',
  navy: '0F172A',
  slate: '475569',
  muted: '64748B',
  border: 'CBD5E1',
  blue: '2563EB',
  blueLight: 'EFF6FF',
  emerald: '059669',
  emeraldLight: 'ECFDF5',
  amber: 'D97706',
  amberLight: 'FFFBEB',
  magenta: 'AD1457',
  greenHeader: '1B5E20',
};

const addSlideChrome = (slide: PptxGenJS.Slide, slideNum: number, kicker: string) => {
  slide.background = { color: COLORS.bg };

  // Top crisp accent bar
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.12,
    fill: { color: COLORS.blue },
    line: { color: COLORS.blue },
  });

  // Kicker
  slide.addText(kicker, {
    x: 0.7,
    y: 0.35,
    w: 10.5,
    h: 0.35,
    fontFace: 'Calibri',
    fontSize: 12,
    bold: true,
    color: COLORS.blue,
  });

  // Footer
  slide.addShape(pptx.ShapeType.line, {
    x: 0.7,
    y: 7.05,
    w: 11.93,
    h: 0,
    line: { color: COLORS.border, width: 1 },
  });

  slide.addText('EDUVERSE · Tech Avishkar 3.0 · ATME College of Engineering', {
    x: 0.7,
    y: 7.12,
    w: 8.5,
    h: 0.28,
    fontFace: 'Calibri',
    fontSize: 10,
    color: COLORS.muted,
  });

  slide.addText(`${slideNum} / ${TECH_AVISHKAR_SLIDES.length}`, {
    x: 11.4,
    y: 7.12,
    w: 1.2,
    h: 0.28,
    align: 'right',
    fontFace: 'Calibri',
    fontSize: 10,
    bold: true,
    color: COLORS.slate,
  });
};

for (const s of TECH_AVISHKAR_SLIDES) {
  const slide = pptx.addSlide();
  slide.addNotes(s.speakerNotes);

  if (s.layout === 'hero') {
    slide.background = { color: COLORS.white };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.2,
      fill: { color: COLORS.greenHeader },
      line: { color: COLORS.greenHeader },
    });

    slide.addText(s.kicker, {
      x: 0.8,
      y: 0.7,
      w: 11.5,
      h: 0.4,
      fontFace: 'Calibri',
      fontSize: 13,
      bold: true,
      color: COLORS.magenta,
    });

    slide.addText(s.title, {
      x: 0.8,
      y: 1.35,
      w: 7.5,
      h: 1.1,
      fontFace: 'Calibri',
      fontSize: 54,
      bold: true,
      color: COLORS.navy,
    });

    slide.addText(`"${s.subtitle ?? ''}"`, {
      x: 0.8,
      y: 2.5,
      w: 7.5,
      h: 0.6,
      fontFace: 'Calibri',
      fontSize: 24,
      bold: true,
      color: COLORS.blue,
    });

    const bulletLines = (s.bullets ?? []).map((b) => ({
      text: b,
      options: { bullet: true, breakLine: true, fontSize: 15, color: COLORS.slate },
    }));

    slide.addText(bulletLines, {
      x: 0.8,
      y: 3.35,
      w: 7.4,
      h: 2.8,
      fontFace: 'Calibri',
      paraSpaceAfter: 12,
    });

    // Embed mascot if available
    const mascotPath = path.resolve(
      process.cwd(),
      'src/assets/images/eduverse_scholar_mascot_1797490813257.jpg',
    );
    if (fs.existsSync(mascotPath)) {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 8.75,
        y: 1.45,
        w: 3.8,
        h: 3.8,
        fill: { color: COLORS.blueLight },
        line: { color: COLORS.border, width: 1 },
        rectRadius: 0.15,
      });
      slide.addImage({
        path: mascotPath,
        x: 9.0,
        y: 1.7,
        w: 3.3,
        h: 3.3,
      });
    }

    slide.addText('Phase 1 · 11:30 AM – 1:00 PM   |   Evaluation 1 · 2:00 PM', {
      x: 0.8,
      y: 6.5,
      w: 11.7,
      h: 0.4,
      fontFace: 'Calibri',
      fontSize: 12,
      bold: true,
      color: COLORS.emerald,
    });
    continue;
  }

  addSlideChrome(slide, s.slideNumber, s.kicker);

  slide.addText(s.title, {
    x: 0.7,
    y: 0.72,
    w: 11.9,
    h: 0.6,
    fontFace: 'Calibri',
    fontSize: 28,
    bold: true,
    color: COLORS.navy,
  });

  if (s.subtitle) {
    slide.addText(s.subtitle, {
      x: 0.7,
      y: 1.32,
      w: 11.9,
      h: 0.45,
      fontFace: 'Calibri',
      fontSize: 14,
      color: COLORS.slate,
    });
  }

  if (s.layout === 'two-column' && s.leftColumn && s.rightColumn) {
    const columns = [
      { data: s.leftColumn, x: 0.7, accent: COLORS.blue },
      { data: s.rightColumn, x: 6.85, accent: COLORS.emerald },
    ];
    for (const col of columns) {
      slide.addShape(pptx.ShapeType.roundRect, {
        x: col.x,
        y: 2.0,
        w: 5.75,
        h: 4.75,
        fill: { color: COLORS.white },
        line: { color: COLORS.border, width: 1 },
        rectRadius: 0.1,
      });
      slide.addText(col.data.heading, {
        x: col.x + 0.3,
        y: 2.25,
        w: 5.15,
        h: 0.4,
        fontFace: 'Calibri',
        fontSize: 17,
        bold: true,
        color: col.accent,
      });
      slide.addText(
        col.data.items.map((item) => ({
          text: item,
          options: { bullet: true, breakLine: true, fontSize: 14, color: COLORS.navy },
        })),
        {
          x: col.x + 0.3,
          y: 2.8,
          w: 5.15,
          h: 3.7,
          fontFace: 'Calibri',
          paraSpaceAfter: 12,
        },
      );
    }
  } else if (s.layout === 'steps' && s.cards) {
    const cardW = 2.24;
    const gap = 0.18;
    s.cards.forEach((c, idx) => {
      const cx = 0.7 + idx * (cardW + gap);
      slide.addShape(pptx.ShapeType.roundRect, {
        x: cx,
        y: 2.1,
        w: cardW,
        h: 4.4,
        fill: { color: COLORS.white },
        line: { color: COLORS.border, width: 1 },
        rectRadius: 0.1,
      });
      slide.addText(c.label, {
        x: cx + 0.2,
        y: 2.35,
        w: cardW - 0.4,
        h: 0.35,
        fontFace: 'Calibri',
        fontSize: 12,
        bold: true,
        color: COLORS.blue,
      });
      slide.addText(c.title, {
        x: cx + 0.2,
        y: 2.75,
        w: cardW - 0.4,
        h: 0.5,
        fontFace: 'Calibri',
        fontSize: 17,
        bold: true,
        color: COLORS.navy,
      });
      slide.addText(c.detail, {
        x: cx + 0.2,
        y: 3.4,
        w: cardW - 0.4,
        h: 2.6,
        fontFace: 'Calibri',
        fontSize: 13.5,
        color: COLORS.slate,
      });
    });
  } else if ((s.layout === 'architecture' || s.layout === 'closing') && s.cards) {
    const cardW = 3.8;
    const gap = 0.26;
    const accents = [COLORS.blue, COLORS.emerald, COLORS.amber];
    s.cards.forEach((c, idx) => {
      const cx = 0.7 + idx * (cardW + gap);
      slide.addShape(pptx.ShapeType.roundRect, {
        x: cx,
        y: 2.1,
        w: cardW,
        h: 4.4,
        fill: { color: COLORS.white },
        line: { color: COLORS.border, width: 1 },
        rectRadius: 0.1,
      });
      slide.addText(c.label, {
        x: cx + 0.28,
        y: 2.35,
        w: cardW - 0.56,
        h: 0.35,
        fontFace: 'Calibri',
        fontSize: 12,
        bold: true,
        color: accents[idx % accents.length],
      });
      slide.addText(c.title, {
        x: cx + 0.28,
        y: 2.75,
        w: cardW - 0.56,
        h: 0.5,
        fontFace: 'Calibri',
        fontSize: 19,
        bold: true,
        color: COLORS.navy,
      });
      slide.addText(c.detail, {
        x: cx + 0.28,
        y: 3.4,
        w: cardW - 0.56,
        h: 2.7,
        fontFace: 'Calibri',
        fontSize: 14,
        color: COLORS.slate,
      });
    });
  } else if (s.layout === 'timeline' && s.cards) {
    const cardW = 2.82;
    const gap = 0.21;
    s.cards.forEach((c, idx) => {
      const cx = 0.7 + idx * (cardW + gap);
      slide.addShape(pptx.ShapeType.roundRect, {
        x: cx,
        y: 2.1,
        w: cardW,
        h: 4.4,
        fill: { color: COLORS.white },
        line: { color: COLORS.border, width: 1 },
        rectRadius: 0.1,
      });
      slide.addText(c.label, {
        x: cx + 0.22,
        y: 2.35,
        w: cardW - 0.44,
        h: 0.4,
        fontFace: 'Calibri',
        fontSize: 11.5,
        bold: true,
        color: COLORS.magenta,
      });
      slide.addText(c.title, {
        x: cx + 0.22,
        y: 2.8,
        w: cardW - 0.44,
        h: 0.5,
        fontFace: 'Calibri',
        fontSize: 17,
        bold: true,
        color: COLORS.navy,
      });
      slide.addText(c.detail, {
        x: cx + 0.22,
        y: 3.4,
        w: cardW - 0.44,
        h: 2.8,
        fontFace: 'Calibri',
        fontSize: 13.5,
        color: COLORS.slate,
      });
    });
  } else if ((s.layout === 'stack' || s.layout === 'risks') && s.rows) {
    const tableRows: PptxGenJS.TableRow[] = [
      [
        {
          text: s.layout === 'stack' ? 'Layer' : 'Challenge / Bottleneck',
          options: { bold: true, color: COLORS.white, fill: { color: COLORS.navy }, fontSize: 14 },
        },
        {
          text: s.layout === 'stack' ? 'Technologies & Services' : 'Engineering Mitigation',
          options: { bold: true, color: COLORS.white, fill: { color: COLORS.navy }, fontSize: 14 },
        },
      ],
      ...s.rows.map((r, i) => [
        {
          text: r.col1,
          options: {
            bold: true,
            color: COLORS.navy,
            fill: { color: i % 2 === 0 ? COLORS.white : COLORS.bg },
            fontSize: 13.5,
          },
        },
        {
          text: r.col2,
          options: {
            color: COLORS.slate,
            fill: { color: i % 2 === 0 ? COLORS.white : COLORS.bg },
            fontSize: 13.5,
          },
        },
      ]),
    ];

    slide.addTable(tableRows, {
      x: 0.7,
      y: 2.05,
      w: 11.93,
      colW: [3.6, 8.33],
      rowH: 0.95,
      border: { pt: 1, color: COLORS.border },
      valign: 'middle',
      margin: [8, 12, 8, 12],
    });
  }
}

await pptx.writeFile({ fileName: outFile });
console.log(`Generated PPTX successfully at ${outFile}`);
