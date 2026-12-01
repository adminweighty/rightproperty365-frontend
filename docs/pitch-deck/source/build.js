// Builds the RightProperty365 "ten new features" deck.
// Usage: node build.js <out.pptx>
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const sharp = require("sharp");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const lu = require("react-icons/lu");
const { applyTheme } = require(process.env.PPTX_SKILL + "/scripts/apply_theme.js");
const content = require("./content.js");

const OUT = process.argv[2];
const REPO = "C:/WindowsProjects/htdocs/rightproperty365";
const WEB = REPO + "/docs/pitch-deck/screens/web";
const MOB = REPO + "/docs/pitch-deck/screens/mobile";
const LOGO = REPO + "/design/assets/logo/svg";
const CACHE = path.join(__dirname, "cache");
fs.mkdirSync(CACHE, { recursive: true });

const THEME = {
  name: "RightProperty365",
  headFontFace: "Arial",
  bodyFontFace: "Arial",
  colors: {
    dk1: "14123A", lt1: "FFFFFF", dk2: "1900AC", lt2: "F3F5FB",
    accent1: "1900AC", accent2: "21DDBA", accent3: "0B7F6B",
    accent4: "5B6077", accent5: "DDE1F0", accent6: "B45309",
    hlink: "1900AC", folHlink: "5B6077",
  },
};
const HEX = THEME.colors;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "RightProperty365: ten new features";
pres.author = "RightProperty365";
pres.company = "RightProperty365";
const C = pres.SchemeColor;
const INK = C.text1, INDIGO = C.text2, WHITE = C.background1, SOFT = C.background2;
const TURQ = C.accent2, TEAL = C.accent3, MUTED = C.accent4, LINE = C.accent5, AMBER = C.accent6;

const shadow = () => ({ type: "outer", color: "14123A", opacity: 0.18, blur: 14, offset: 4, angle: 90 });

async function icon(name, hex) {
  const file = path.join(CACHE, `icon-${name}-${hex}.png`);
  if (!fs.existsSync(file)) {
    const Cmp = lu[name];
    if (!Cmp) throw new Error("No icon " + name);
    const svg = renderToStaticMarkup(React.createElement(Cmp, { size: 256, color: "#" + hex, strokeWidth: 1.9 }));
    await sharp(Buffer.from(svg)).resize(256, 256).png().toFile(file);
  }
  return file;
}

async function logo(name, heightPx) {
  const file = path.join(CACHE, `${name}.png`);
  const img = sharp(path.join(LOGO, name + ".svg"), { density: 300 }).resize({ height: heightPx });
  await img.png().toFile(file);
  const meta = await sharp(file).metadata();
  return { file, ratio: meta.width / meta.height };
}

/** Crops a screenshot to the frame's shape (keeping the top) and optionally rounds its corners. */
async function shot(src, wIn, hIn, radiusFrac = 0) {
  const pxW = Math.round(Math.min(1800, wIn * 260));
  const pxH = Math.round((pxW * hIn) / wIn);
  const key = path.basename(src, path.extname(src)) + `-${pxW}x${pxH}-${radiusFrac}`;
  const file = path.join(CACHE, key + (radiusFrac ? ".png" : ".jpg"));
  let img = sharp(src).resize(pxW, pxH, { fit: "cover", position: "top" });
  if (radiusFrac) {
    const r = Math.round(pxW * radiusFrac);
    const mask = Buffer.from(`<svg width="${pxW}" height="${pxH}"><rect width="${pxW}" height="${pxH}" rx="${r}" ry="${r}"/></svg>`);
    await img.composite([{ input: mask, blend: "dest-in" }]).png().toFile(file);
  } else {
    await img.flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toFile(file);
  }
  return file;
}

function screens(dir, n) {
  if (!fs.existsSync(dir)) return [];
  const p = String(n).padStart(2, "0") + "-";
  return fs.readdirSync(dir).filter((f) => f.startsWith(p) && /\.(png|jpe?g)$/i.test(f)).sort().map((f) => path.join(dir, f));
}
function pick(dir, n, wanted) {
  const all = screens(dir, n);
  if (!wanted) return all;
  return wanted.map((w) => all.find((f) => path.basename(f).includes(w))).filter(Boolean);
}

async function browserFrame(slide, src, x, y, w, alt) {
  const bar = 0.3;
  const h = (w * 900) / 1440;
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: h + bar, rectRadius: 0.08, fill: { color: WHITE }, line: { color: LINE, width: 0.75 }, shadow: shadow(), objectName: "Browser frame" });
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: x + 0.02, y: y + 0.02, w: w - 0.04, h: bar, rectRadius: 0.06, fill: { color: SOFT }, line: { color: SOFT, width: 0 }, objectName: "Browser bar" });
  [0, 1, 2].forEach((i) => slide.addShape(pres.shapes.OVAL, { x: x + 0.16 + i * 0.17, y: y + 0.11, w: 0.1, h: 0.1, fill: { color: LINE }, line: { color: LINE, width: 0 }, objectName: "Browser dot" }));
  slide.addImage({ path: await shot(src, w - 0.04, h - 0.04), x: x + 0.02, y: y + bar + 0.02, w: w - 0.04, h: h - 0.04, altText: alt, objectName: "Web screenshot" });
  return h + bar;
}

async function phoneFrame(slide, src, x, y, w, alt) {
  const bezel = 0.07;
  const innerW = w - bezel * 2;
  const innerH = (innerW * 844) / 390;
  const h = innerH + bezel * 2;
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: w * 0.13, fill: { color: INK }, line: { color: INK, width: 0 }, shadow: shadow(), objectName: "Phone frame" });
  slide.addImage({ path: await shot(src, innerW, innerH, 0.1), x: x + bezel, y: y + bezel, w: innerW, h: innerH, altText: alt, objectName: "Mobile screenshot" });
  return h;
}

const STATUS = {
  live: { label: "Live on the test site", color: TEAL, hex: HEX.accent3 },
  built: { label: "Built, not switched on", color: INDIGO, hex: HEX.accent1 },
  building: { label: "Being built now", color: AMBER, hex: HEX.accent6 },
  next: { label: "Next in line", color: MUTED, hex: HEX.accent4 },
};

function statusChip(slide, key, x, y, text) {
  const s = STATUS[key];
  slide.addShape(pres.shapes.OVAL, { x, y: y + 0.07, w: 0.14, h: 0.14, fill: { color: s.color }, line: { color: s.color, width: 0 }, objectName: "Status dot" });
  slide.addText(text || s.label, { x: x + 0.22, y, w: 5.2, h: 0.28, margin: 0, fontSize: 12, bold: true, color: s.color, valign: "middle", isTextBox: true, objectName: "Status" });
}

(async () => {
  const logoDark = await logo("logo-horizontal-transparent", 240);
  const logoLight = await logo("logo-horizontal-turquoise-365-on-blue-transparent", 240);

  // ---- layouts ----
  pres.defineSlideMaster({
    title: "COVER", background: { color: HEX.dk2 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.2, w: 6.6, h: 2.4, fontSize: 40, bold: true, color: WHITE, valign: "top", align: "left", margin: 0 }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 4.75, w: 6.6, h: 1.1, fontSize: 18, color: WHITE, valign: "top", align: "left", margin: 0 }, text: "" } },
    ],
  });
  const footer = [
    { image: { path: logoDark.file, x: 0.6, y: 6.85, h: 0.36, w: 0.36 * logoDark.ratio } },
  ];
  const num = { x: 12.2, y: 6.9, w: 0.55, h: 0.3, fontSize: 10, color: MUTED, align: "right" };
  pres.defineSlideMaster({
    title: "FEATURE", background: { color: HEX.lt1 }, objects: [
      ...footer,
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 1.1, w: 5.6, h: 1.45, fontSize: 30, bold: true, color: INDIGO, valign: "top", align: "left", margin: 0 }, text: "" } },
    ], slideNumber: num,
  });
  pres.defineSlideMaster({
    title: "WIDE", background: { color: HEX.lt1 }, objects: [
      ...footer,
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.5, w: 12.1, h: 0.8, fontSize: 30, bold: true, color: INDIGO, valign: "top", align: "left", margin: 0 }, text: "" } },
    ], slideNumber: num,
  });
  pres.defineSlideMaster({
    title: "CLOSING", background: { color: HEX.dk2 }, objects: [
      { image: { path: logoLight.file, x: 0.6, y: 6.8, h: 0.4, w: 0.4 * logoLight.ratio } },
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.6, w: 12.1, h: 0.9, fontSize: 34, bold: true, color: WHITE, valign: "top", align: "left", margin: 0 }, text: "" } },
    ],
  });

  // ---- cover ----
  pres.addSection({ title: "Overview" });
  {
    const s = pres.addSlide({ masterName: "COVER", sectionTitle: "Overview" });
    s.addImage({ path: logoLight.file, x: 0.8, y: 0.75, h: 0.55, w: 0.55 * logoLight.ratio, altText: "RightProperty365 logo", objectName: "Logo" });
    s.addText(content.cover.title, { placeholder: "title" });
    s.addText(content.cover.subtitle, { placeholder: "body" });
    s.addText(content.cover.date, { x: 0.8, y: 6.55, w: 6, h: 0.3, margin: 0, fontSize: 12, color: TURQ, bold: true, isTextBox: true, objectName: "Date" });
    const web = pick(WEB, 0, ["home"])[0];
    const mob = pick(MOB, 0, ["home"])[0];
    if (web) await browserFrame(s, web, 8.0, 1.25, 4.9, "The RightProperty365 home page");
    if (mob) await phoneFrame(s, mob, web ? 11.1 : 9.6, web ? 3.2 : 1.3, web ? 1.75 : 2.5, "The RightProperty365 mobile app home screen");
    s.addNotes(content.cover.notes);
  }

  // ---- overview grid ----
  const overviewSlide = async (list, ov, section) => {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: section });
    s.addText(ov.title, { placeholder: "title" });
    const cw = 2.3, ch = 2.45, gx = 0.15, x0 = 0.6, y0 = 1.55, gy = 0.2;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      const x = x0 + (i % 5) * (cw + gx), y = y0 + Math.floor(i / 5) * (ch + gy);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: cw, h: ch, rectRadius: 0.1, fill: { color: SOFT }, line: { color: SOFT, width: 0 }, objectName: `Card ${f.n}` });
      s.addShape(pres.shapes.OVAL, { x: x + 0.2, y: y + 0.2, w: 0.5, h: 0.5, fill: { color: INDIGO }, line: { color: INDIGO, width: 0 }, objectName: "Icon circle" });
      s.addImage({ path: await icon(f.icon, "FFFFFF"), x: x + 0.33, y: y + 0.33, w: 0.24, h: 0.24, objectName: "Icon" });
      s.addText(String(f.n).padStart(2, "0"), { x: x + cw - 0.75, y: y + 0.22, w: 0.55, h: 0.4, margin: 0, fontSize: 20, bold: true, color: LINE, align: "right", isTextBox: true, objectName: "Number" });
      s.addText(f.name, { x: x + 0.2, y: y + 0.82, w: cw - 0.4, h: 0.55, margin: 0, fontSize: 14, bold: true, color: INK, valign: "top", isTextBox: true, objectName: "Feature name" });
      s.addText(f.short, { x: x + 0.2, y: y + 1.37, w: cw - 0.4, h: 0.62, margin: 0, fontSize: 11, color: MUTED, valign: "top", isTextBox: true, objectName: "Feature summary" });
      const st = STATUS[f.status];
      s.addShape(pres.shapes.OVAL, { x: x + 0.2, y: y + ch - 0.33, w: 0.11, h: 0.11, fill: { color: st.color }, line: { color: st.color, width: 0 }, objectName: "Status dot" });
      s.addText(f.statusShort, { x: x + 0.37, y: y + ch - 0.4, w: cw - 0.5, h: 0.25, margin: 0, fontSize: 10, bold: true, color: st.color, valign: "middle", isTextBox: true, objectName: "Status" });
    }
    s.addNotes(ov.notes);
  };
  await overviewSlide(content.features, content.overview, "Overview");

  // ---- one slide per feature ----
  const featureSlides = async (list, section, tag, ov) => {
  pres.addSection({ title: section });
  if (ov) await overviewSlide(list, ov, section);
  for (const f of list) {
    const s = pres.addSlide({ masterName: "FEATURE", sectionTitle: section });
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 0.55, w: 1.75, h: 0.34, rectRadius: 0.17, fill: { color: TURQ }, line: { color: TURQ, width: 0 }, objectName: "Feature tag" });
    s.addText(tag(f), { x: 0.6, y: 0.55, w: 1.75, h: 0.34, margin: 0, fontSize: 11, bold: true, color: INK, align: "center", valign: "middle", isTextBox: true, objectName: "Feature tag text" });
    s.addText(f.title, { placeholder: "title" });
    let y = 2.75;
    for (const p of f.points) {
      s.addShape(pres.shapes.OVAL, { x: 0.6, y, w: 0.56, h: 0.56, fill: { color: SOFT }, line: { color: SOFT, width: 0 }, objectName: "Icon circle" });
      s.addImage({ path: await icon(p.icon, HEX.accent1), x: 0.74, y: y + 0.14, w: 0.28, h: 0.28, objectName: "Icon" });
      s.addText(p.head, { x: 1.36, y: y - 0.04, w: 4.8, h: 0.32, margin: 0, fontSize: 16, bold: true, color: INK, valign: "top", isTextBox: true, objectName: "Point heading" });
      s.addText(p.text, { x: 1.36, y: y + 0.3, w: 4.8, h: 0.72, margin: 0, fontSize: 14, color: MUTED, valign: "top", isTextBox: true, objectName: "Point text" });
      y += 1.22;
    }
    statusChip(s, f.status, 0.6, 6.42, f.statusLong);

    const web = pick(WEB, f.sn || f.n, f.web)[0];
    const mob = pick(MOB, f.msn || f.sn || f.n, f.mobile);
    if (web && mob.length) {
      await browserFrame(s, web, 6.75, 0.75, 5.95, `Website: ${f.name}`);
      await phoneFrame(s, mob[0], 10.75, 2.75, 1.85, `Mobile app: ${f.name}`);
      s.addText("Website and mobile app", { x: 6.75, y: 4.95, w: 3.8, h: 0.3, margin: 0, fontSize: 11, color: MUTED, isTextBox: true, objectName: "Caption" });
    } else if (web) {
      await browserFrame(s, web, 6.75, 1.25, 5.95, `Website: ${f.name}`);
      s.addText("Website", { x: 6.75, y: 5.4, w: 3.8, h: 0.3, margin: 0, fontSize: 11, color: MUTED, isTextBox: true, objectName: "Caption" });
    } else if (mob.length) {
      const xs = mob.length > 1 ? [7.6, 10.2] : [8.9];
      for (let i = 0; i < xs.length; i++) await phoneFrame(s, mob[i], xs[i], 0.75, 2.4, `Mobile app: ${f.name}`);
      s.addText("Mobile app", { x: xs[0], y: 6.2, w: 3, h: 0.3, margin: 0, fontSize: 11, color: MUTED, isTextBox: true, objectName: "Caption" });
    } else {
      // No screens yet: say what it covers, without mocking a screen.
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 6.9, y: 0.9, w: 5.8, h: 5.4, rectRadius: 0.12, fill: { color: INDIGO }, line: { color: INDIGO, width: 0 }, objectName: "Panel" });
      s.addImage({ path: await icon(f.icon, HEX.accent2), x: 7.3, y: 1.3, w: 0.8, h: 0.8, objectName: "Feature icon" });
      s.addText(f.panelTitle, { x: 7.3, y: 2.3, w: 5.0, h: 0.5, margin: 0, fontSize: 20, bold: true, color: WHITE, isTextBox: true, objectName: "Panel title" });
      s.addText(f.panel.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < f.panel.length - 1 } })), { x: 7.3, y: 2.95, w: 5.0, h: 3.0, margin: 0, fontSize: 15, color: WHITE, valign: "top", paraSpaceAfter: 10, isTextBox: true, objectName: "Panel list" });
    }
    s.addNotes(f.notes);

    // A second slide when the web portal has two screens worth showing.
    if (f.portal) {
      const shots = f.portal.shots.map((sh) => ({ ...sh, file: pick(WEB, f.sn || f.n, [sh.match])[0] })).filter((sh) => sh.file);
      if (shots.length === 2) {
        const p = pres.addSlide({ masterName: "WIDE", sectionTitle: section });
        p.addText(f.portal.title, { placeholder: "title" });
        const xs = [0.6, 6.83];
        for (let i = 0; i < 2; i++) {
          const h = await browserFrame(p, shots[i].file, xs[i], 1.6, 5.9, `Website: ${shots[i].head}`);
          p.addText(shots[i].head, { x: xs[i], y: 1.6 + h + 0.25, w: 5.9, h: 0.32, margin: 0, fontSize: 16, bold: true, color: INK, isTextBox: true, objectName: "Caption heading" });
          p.addText(shots[i].text, { x: xs[i], y: 1.6 + h + 0.58, w: 5.9, h: 0.55, margin: 0, fontSize: 14, color: MUTED, valign: "top", isTextBox: true, objectName: "Caption text" });
        }
        p.addNotes(f.portal.notes);
      }
    }
  }

  };
  await featureSlides(content.features, "The ten features", (f) => `Feature ${f.n} of 10`);
  await featureSlides(content.more.items, content.more.section, (f) => `Item ${f.n} of 10`, content.more.overview);

  // ---- mobile gallery ----
  pres.addSection({ title: "Mobile and status" });
  {
    const picks = content.gallery.shots.map((g) => ({ ...g, file: pick(MOB, g.n, [g.match])[0] })).filter((g) => g.file).slice(0, 5);
    if (picks.length >= 3) {
      const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "Mobile and status" });
      s.addText(content.gallery.title, { placeholder: "title" });
      const w = 2.05, gap = (12.1 - picks.length * w) / (picks.length - 1 || 1);
      for (let i = 0; i < picks.length; i++) {
        const x = 0.6 + i * (w + gap);
        const h = await phoneFrame(s, picks[i].file, x, 1.5, w, `Mobile app: ${picks[i].label}`);
        s.addText(picks[i].label, { x: x - 0.2, y: 1.5 + h + 0.12, w: w + 0.4, h: 0.3, margin: 0, fontSize: 12, bold: true, color: INK, align: "center", isTextBox: true, objectName: "Phone label" });
      }
      s.addNotes(content.gallery.notes);
    }
  }

  // ---- closing ----
  {
    const s = pres.addSlide({ masterName: "CLOSING", sectionTitle: "Mobile and status" });
    s.addText(content.closing.title, { placeholder: "title" });
    const cw = 3.85, xs = [0.6, 4.74, 8.88];
    for (let i = 0; i < content.closing.stats.length; i++) {
      const st = content.closing.stats[i];
      s.addText(st.big, { x: xs[i], y: 1.85, w: cw, h: 1.2, margin: 0, fontSize: 66, bold: true, color: TURQ, isTextBox: true, objectName: "Stat" });
      s.addText(st.head, { x: xs[i], y: 3.1, w: cw - 0.3, h: 0.4, margin: 0, fontSize: 18, bold: true, color: WHITE, isTextBox: true, objectName: "Stat heading" });
      s.addText(st.text, { x: xs[i], y: 3.55, w: cw - 0.3, h: 1.1, margin: 0, fontSize: 14, color: WHITE, valign: "top", isTextBox: true, objectName: "Stat text" });
    }
    s.addText(content.closing.needHead, { x: 0.6, y: 4.95, w: 12.1, h: 0.35, margin: 0, fontSize: 16, bold: true, color: TURQ, isTextBox: true, objectName: "Needs heading" });
    s.addText(content.closing.needs.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < content.closing.needs.length - 1 } })), { x: 0.6, y: 5.35, w: 12.1, h: 1.3, margin: 0, fontSize: 14, color: WHITE, valign: "top", paraSpaceAfter: 4, isTextBox: true, objectName: "Needs list" });
    s.addNotes(content.closing.notes);
  }

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
