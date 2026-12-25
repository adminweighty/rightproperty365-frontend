// Builds the RightProperty365 marketing pitch: what the platform does for each
// audience, told as benefits, with real screens from the website and the app.
// Usage: NODE_PATH=<folder with pptxgenjs, sharp, react, react-dom, react-icons>
//        PPTX_SKILL=<pptx skill folder> node marketing-build.js <out.pptx>
const fs = require("fs");
const path = require("path");
const pptxgen = require("pptxgenjs");
const sharp = require("sharp");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const lu = require("react-icons/lu");
const { applyTheme } = require(process.env.PPTX_SKILL + "/scripts/apply_theme.js");

const OUT = process.argv[2];
const REPO = "C:/WindowsProjects/htdocs/rightproperty365";
const WEB = REPO + "/docs/pitch-deck/screens/web";
const MOB = REPO + "/docs/pitch-deck/screens/mobile";
const LOGO = REPO + "/design/assets/logo/svg";
const CACHE = path.join(__dirname, "cache-marketing");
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
pres.title = "RightProperty365: the property platform";
pres.author = "RightProperty365";
pres.company = "RightProperty365";
const C = pres.SchemeColor;
const INK = C.text1, INDIGO = C.text2, WHITE = C.background1, SOFT = C.background2;
const TURQ = C.accent2, TEAL = C.accent3, MUTED = C.accent4, LINE = C.accent5, AMBER = C.accent6;

const shadow = () => ({ type: "outer", color: "14123A", opacity: 0.18, blur: 14, offset: 4, angle: 90 });
const web = (name) => path.join(WEB, name + ".png");
const mob = (name) => path.join(MOB, name + ".png");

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
  await sharp(path.join(LOGO, name + ".svg"), { density: 300 }).resize({ height: heightPx }).png().toFile(file);
  const meta = await sharp(file).metadata();
  return { file, ratio: meta.width / meta.height };
}

/** Crops a screenshot to the frame's shape (keeping the top) and optionally rounds its corners. */
async function shot(src, wIn, hIn, radiusFrac = 0) {
  if (!fs.existsSync(src)) throw new Error("Missing screenshot " + src);
  const pxW = Math.round(Math.min(1800, wIn * 260));
  const pxH = Math.round((pxW * hIn) / wIn);
  const key = path.basename(src, path.extname(src)) + `-${pxW}x${pxH}-${radiusFrac}`;
  const file = path.join(CACHE, key + (radiusFrac ? ".png" : ".jpg"));
  const img = sharp(src).resize(pxW, pxH, { fit: "cover", position: "top" });
  if (radiusFrac) {
    const r = Math.round(pxW * radiusFrac);
    const mask = Buffer.from(`<svg width="${pxW}" height="${pxH}"><rect width="${pxW}" height="${pxH}" rx="${r}" ry="${r}"/></svg>`);
    await img.composite([{ input: mask, blend: "dest-in" }]).png().toFile(file);
  } else {
    await img.flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toFile(file);
  }
  return file;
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

/** A small rounded label: the audience on a benefit slide, or "Coming soon". */
function pill(slide, text, x, y, w, fill, color) {
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h: 0.34, rectRadius: 0.17, fill: { color: fill }, line: { color: fill, width: 0 }, objectName: "Tag" });
  slide.addText(text, { x, y, w, h: 0.34, margin: 0, fontSize: 11, bold: true, color, align: "center", valign: "middle", isTextBox: true, objectName: "Tag text" });
}

/** Icon in a soft circle, a bold heading and a line of text. Returns the height used. */
async function point(slide, p, x, y, w, opts = {}) {
  const d = opts.d || 0.56;
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: opts.circle || SOFT }, line: { color: opts.circle || SOFT, width: 0 }, objectName: "Icon circle" });
  slide.addImage({ path: await icon(p.icon, opts.iconHex || HEX.accent1), x: x + d * 0.25, y: y + d * 0.25, w: d * 0.5, h: d * 0.5, objectName: "Icon" });
  const tx = x + d + 0.2;
  slide.addText(p.head, { x: tx, y: y - 0.04, w: w - d - 0.2, h: 0.32, margin: 0, fontSize: opts.headSize || 16, bold: true, color: opts.headColor || INK, valign: "top", isTextBox: true, objectName: "Point heading" });
  slide.addText(p.text, { x: tx, y: y + 0.3, w: w - d - 0.2, h: opts.textH || 0.72, margin: 0, fontSize: opts.textSize || 14, color: opts.textColor || MUTED, valign: "top", isTextBox: true, objectName: "Point text" });
}

(async () => {
  const logoDark = await logo("logo-horizontal-transparent", 240);
  const logoLight = await logo("logo-horizontal-turquoise-365-on-blue-transparent", 240);

  // ---- layouts ----
  pres.defineSlideMaster({
    title: "COVER", background: { color: HEX.dk2 },
    objects: [
      { placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.05, w: 6.6, h: 2.5, fontSize: 44, bold: true, color: WHITE, valign: "top", align: "left", margin: 0 }, text: "" } },
      { placeholder: { options: { name: "body", type: "body", x: 0.8, y: 4.7, w: 6.4, h: 1.2, fontSize: 18, color: WHITE, valign: "top", align: "left", margin: 0 }, text: "" } },
    ],
  });
  const footer = [{ image: { path: logoDark.file, x: 0.6, y: 6.85, h: 0.36, w: 0.36 * logoDark.ratio } }];
  const num = { x: 12.2, y: 6.9, w: 0.55, h: 0.3, fontSize: 10, color: MUTED, align: "right" };
  pres.defineSlideMaster({
    title: "SPLIT", background: { color: HEX.lt1 }, objects: [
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
    title: "DARK", background: { color: HEX.dk2 }, objects: [
      { image: { path: logoLight.file, x: 0.6, y: 6.8, h: 0.4, w: 0.4 * logoLight.ratio } },
      { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.6, w: 12.1, h: 0.9, fontSize: 34, bold: true, color: WHITE, valign: "top", align: "left", margin: 0 }, text: "" } },
    ],
  });

  // ================================================================ 1 cover
  pres.addSection({ title: "Why RightProperty365" });
  {
    const s = pres.addSlide({ masterName: "COVER", sectionTitle: "Why RightProperty365" });
    s.addImage({ path: logoLight.file, x: 0.8, y: 0.75, h: 0.55, w: 0.55 * logoLight.ratio, altText: "RightProperty365 logo", objectName: "Logo" });
    s.addText("Every side of property, in one trusted place", { placeholder: "title" });
    s.addText("A verified marketplace for buying, renting, staying and hiring, plus the tools agents, landlords and hosts use to run their business. On the web and on your phone.", { placeholder: "body" });
    s.addText("rightproperty365.com", { x: 0.8, y: 6.55, w: 6, h: 0.3, margin: 0, fontSize: 13, color: TURQ, bold: true, isTextBox: true, objectName: "Web address" });
    await browserFrame(s, web("00-home"), 8.0, 1.25, 4.9, "The RightProperty365 home page");
    await phoneFrame(s, mob("00-home"), 11.1, 3.2, 1.75, "The RightProperty365 mobile app home screen");
    s.addNotes("Open with the promise: one trusted place for every side of property, and the tools that sit behind the listing. The screens are the real website and app, shown with sample listings.");
  }

  // ================================================================ 2 problem
  {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "Why RightProperty365" });
    s.addText("Property is still run on scattered adverts and spreadsheets", { placeholder: "title" });
    const cards = [
      { icon: "LuSearchX", head: "Seekers search everywhere", text: "Groups, noticeboards and a dozen sites, and they still miss good properties." },
      { icon: "LuShieldQuestion", head: "Nobody knows who to trust", text: "It is rarely clear who is behind an advert, or whether they are genuine." },
      { icon: "LuFileSpreadsheet", head: "Deals live in chats and notebooks", text: "Leads, applications, rent and repairs are tracked by hand, and things slip." },
    ];
    const cw = 3.9, gap = 0.2;
    for (let i = 0; i < cards.length; i++) {
      const x = 0.6 + i * (cw + gap), y = 1.65;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: cw, h: 3.0, rectRadius: 0.12, fill: { color: SOFT }, line: { color: SOFT, width: 0 }, objectName: "Problem card" });
      s.addShape(pres.shapes.OVAL, { x: x + 0.35, y: y + 0.35, w: 0.8, h: 0.8, fill: { color: INDIGO }, line: { color: INDIGO, width: 0 }, objectName: "Icon circle" });
      s.addImage({ path: await icon(cards[i].icon, "FFFFFF"), x: x + 0.55, y: y + 0.55, w: 0.4, h: 0.4, objectName: "Icon" });
      s.addText(cards[i].head, { x: x + 0.35, y: y + 1.35, w: cw - 0.7, h: 0.7, margin: 0, fontSize: 19, bold: true, color: INK, valign: "top", isTextBox: true, objectName: "Problem heading" });
      s.addText(cards[i].text, { x: x + 0.35, y: y + 2.05, w: cw - 0.7, h: 0.85, margin: 0, fontSize: 14, color: MUTED, valign: "top", isTextBox: true, objectName: "Problem text" });
    }
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 5.0, w: 12.1, h: 1.25, rectRadius: 0.12, fill: { color: INDIGO }, line: { color: INDIGO, width: 0 }, objectName: "Answer band" });
    s.addImage({ path: await icon("LuBadgeCheck", HEX.accent2), x: 0.95, y: 5.3, w: 0.65, h: 0.65, objectName: "Icon" });
    s.addText([
      { text: "RightProperty365 fixes all three. ", options: { bold: true, color: TURQ } },
      { text: "Verified advertisers, search that finds the right place, and the tools to follow every lead, tenant and booking through to the end.", options: { color: WHITE } },
    ], { x: 1.85, y: 5.0, w: 10.6, h: 1.25, margin: 0, fontSize: 17, valign: "middle", isTextBox: true, objectName: "Answer" });
    s.addNotes("Three frustrations everyone in the room has felt. Let them nod along, then land the answer in the band at the bottom.");
  }

  // ================================================================ 3 one marketplace
  {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "Why RightProperty365" });
    s.addText("One marketplace for every kind of property", { placeholder: "title" });
    const tiles = [
      { icon: "LuHouse", head: "Buy", text: "Homes for sale, from flats to family houses" },
      { icon: "LuKeyRound", head: "Rent", text: "Homes to let, with monthly prices and online applications" },
      { icon: "LuBuilding2", head: "Commercial", text: "Offices, shops and business space" },
      { icon: "LuTrees", head: "Land", text: "Stands, plots and development land" },
      { icon: "LuBedDouble", head: "Short stays", text: "Nightly stays with a live availability calendar" },
      { icon: "LuClock", head: "Venue hire", text: "Showrooms, halls and spaces booked by the hour" },
      { icon: "LuConstruction", head: "New developments", text: "Projects with phases, unit types and price ranges" },
      { icon: "LuUsers", head: "Professionals", text: "A directory of verified agents, managers and services" },
    ];
    const cw = 2.875, ch = 2.35, gx = 0.2, gy = 0.2;
    for (let i = 0; i < tiles.length; i++) {
      const x = 0.6 + (i % 4) * (cw + gx), y = 1.55 + Math.floor(i / 4) * (ch + gy);
      const dark = i === 5 || i === 6; // the newer kinds stand out
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: cw, h: ch, rectRadius: 0.1, fill: { color: dark ? INDIGO : SOFT }, line: { color: dark ? INDIGO : SOFT, width: 0 }, objectName: "Tile" });
      s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: y + 0.3, w: 0.62, h: 0.62, fill: { color: dark ? TURQ : INDIGO }, line: { color: dark ? TURQ : INDIGO, width: 0 }, objectName: "Icon circle" });
      s.addImage({ path: await icon(tiles[i].icon, dark ? HEX.dk1 : "FFFFFF"), x: x + 0.45, y: y + 0.45, w: 0.32, h: 0.32, objectName: "Icon" });
      s.addText(tiles[i].head, { x: x + 0.3, y: y + 1.1, w: cw - 0.6, h: 0.4, margin: 0, fontSize: 18, bold: true, color: dark ? WHITE : INK, isTextBox: true, objectName: "Tile heading" });
      s.addText(tiles[i].text, { x: x + 0.3, y: y + 1.5, w: cw - 0.6, h: 0.7, margin: 0, fontSize: 13, color: dark ? WHITE : MUTED, valign: "top", isTextBox: true, objectName: "Tile text" });
    }
    s.addNotes("Eight reasons people come. The two highlighted tiles are what most property sites do not offer: hiring a venue by the hour, and showcasing a new development phase by phase.");
  }

  // ================================================================ benefit slides
  const benefit = async (b, section) => {
    const s = pres.addSlide({ masterName: "SPLIT", sectionTitle: section });
    pill(s, b.tag, 0.6, 0.55, b.tagW || 1.9, TURQ, INK);
    s.addText(b.title, { placeholder: "title" });
    let y = 2.75;
    for (const p of b.points) { await point(s, p, 0.6, y, 5.6); y += 1.22; }
    if (b.soon) {
      pill(s, "Coming soon", 0.6, 6.4, 1.5, AMBER, WHITE);
      s.addText(b.soon, { x: 2.25, y: 6.4, w: 4.1, h: 0.34, margin: 0, fontSize: 12, color: MUTED, valign: "middle", isTextBox: true, objectName: "Coming soon text" });
    }
    if (b.web && b.mob) {
      await browserFrame(s, web(b.web), 6.75, 0.75, 5.95, `Website: ${b.alt}`);
      await phoneFrame(s, mob(b.mob), 10.75, 2.75, 1.85, `Mobile app: ${b.alt}`);
      s.addText("Website and mobile app", { x: 6.75, y: 4.95, w: 3.8, h: 0.3, margin: 0, fontSize: 11, color: MUTED, isTextBox: true, objectName: "Caption" });
    } else {
      await browserFrame(s, web(b.web), 6.75, 1.25, 5.95, `Website: ${b.alt}`);
      s.addText("Website", { x: 6.75, y: 5.4, w: 3.8, h: 0.3, margin: 0, fontSize: 11, color: MUTED, isTextBox: true, objectName: "Caption" });
    }
    s.addNotes(b.notes);
  };

  // ---- seekers
  pres.addSection({ title: "For seekers" });
  await benefit({
    tag: "For seekers", title: "Find the right place faster, and never lose it",
    points: [
      { icon: "LuMapPin", head: "Search by moving the map", text: "See what is available as pins, then zoom and drag. Filters for price, type and bedrooms come along." },
      { icon: "LuHeart", head: "A shortlist that follows you", text: "Tap the heart on your phone and it is there on your laptop, and the other way round." },
      { icon: "LuCirclePlay", head: "Walk through before you visit", text: "Video tours play on the listing itself, and a misspelt suburb still finds the right homes." },
    ],
    web: "03-map-search", mob: "01-saved-properties", alt: "map search and saved properties",
    notes: "Search is the heart of the product. Point out the map: pins show the neighbourhood, not the front door, which protects owners.",
  }, "For seekers");

  {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "For seekers" });
    s.addText("Every advertiser is verified before a listing appears", { placeholder: "title" });
    const steps = [
      { head: "Sign up", text: "An agent, agency, owner or business creates an account." },
      { head: "Send documents", text: "They upload the papers that show who they are." },
      { head: "We review", text: "Our team checks them and approves, or asks for more." },
      { head: "Verified badge", text: "Their profile and listings go live with the badge." },
    ];
    const sw = 2.9, gap = 0.17;
    s.addShape(pres.shapes.LINE, { x: 0.6 + 0.45, y: 2.05, w: 3 * (sw + gap), h: 0, line: { color: LINE, width: 2 }, objectName: "Step line" });
    for (let i = 0; i < steps.length; i++) {
      const x = 0.6 + i * (sw + gap);
      const last = i === steps.length - 1;
      s.addShape(pres.shapes.OVAL, { x, y: 1.6, w: 0.9, h: 0.9, fill: { color: last ? TURQ : INDIGO }, line: { color: WHITE, width: 3 }, objectName: "Step circle" });
      if (last) s.addImage({ path: await icon("LuBadgeCheck", HEX.dk1), x: x + 0.22, y: 1.82, w: 0.46, h: 0.46, objectName: "Icon" });
      else s.addText(String(i + 1), { x, y: 1.6, w: 0.9, h: 0.9, margin: 0, fontSize: 26, bold: true, color: WHITE, align: "center", valign: "middle", isTextBox: true, objectName: "Step number" });
      s.addText(steps[i].head, { x, y: 2.75, w: sw - 0.2, h: 0.4, margin: 0, fontSize: 18, bold: true, color: INK, isTextBox: true, objectName: "Step heading" });
      s.addText(steps[i].text, { x, y: 3.15, w: sw - 0.3, h: 0.8, margin: 0, fontSize: 14, color: MUTED, valign: "top", isTextBox: true, objectName: "Step text" });
    }
    const facts = [
      { icon: "LuStar", head: "Reviews you can rely on", text: "Every review of a provider is checked before it shows." },
      { icon: "LuEyeOff", head: "Contact details stay private", text: "Enquiries go through the platform, not to a public phone number." },
      { icon: "LuListChecks", head: "Every enquiry tracked", text: "Seekers see each request and what happened to it." },
    ];
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 4.3, w: 12.1, h: 1.95, rectRadius: 0.12, fill: { color: SOFT }, line: { color: SOFT, width: 0 }, objectName: "Trust band" });
    for (let i = 0; i < facts.length; i++) await point(s, facts[i], 0.9 + i * 4.0, 4.7, 3.8, { circle: WHITE, textSize: 13, textH: 0.9 });
    s.addText("Verified means we checked the advertiser. It is not an inspection of the property.", { x: 0.6, y: 6.35, w: 11.5, h: 0.3, margin: 0, fontSize: 11, italic: true, color: MUTED, isTextBox: true, objectName: "Footnote" });
    s.addNotes("This is the trust story, and the main reason to choose us over a classifieds site. Be precise: we check the advertiser, we do not inspect the property.");
  }

  // ---- agents
  pres.addSection({ title: "For agents and agencies" });
  await benefit({
    tag: "For agencies", title: "Turn every enquiry into a deal you can follow",
    points: [
      { icon: "LuUsers", head: "One contact book for the agency", text: "Buyers, tenants and owners with tags, an owner and a lead stage, shared by the team." },
      { icon: "LuSquareKanban", head: "A pipeline you can see", text: "Move each contact from new lead to closed, with notes, reminders and viewings on one timeline." },
      { icon: "LuCalendarCheck", head: "Viewings in everyone's calendar", text: "Confirmed viewings arrive as calendar invitations that update when plans change." },
    ],
    web: "05-crm-pipeline", mob: "05-crm-contact-timeline", alt: "the agency CRM pipeline and a contact's timeline",
    notes: "Most agents run their pipeline in WhatsApp and a notebook. This replaces both, and it is the same on the phone. Owners and managers can import and export contacts as a spreadsheet.",
  }, "For agents and agencies");

  {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "For agents and agencies" });
    s.addText("Proof that your listings are working", { placeholder: "title" });
    const shots = [
      { file: "04-listing-analytics-chart", head: "Listing analytics", text: "Views, appearances in results, contact clicks, saves and enquiries, day by day, and where the views came from." },
      { file: "12-lead-funnel", head: "Lead funnel", text: "How enquiries turn into deals, how fast your team responds, by agent and by listing, with a spreadsheet export." },
    ];
    const xs = [0.6, 6.83];
    for (let i = 0; i < 2; i++) {
      const h = await browserFrame(s, web(shots[i].file), xs[i], 1.6, 5.9, `Website: ${shots[i].head}`);
      s.addText(shots[i].head, { x: xs[i], y: 1.6 + h + 0.25, w: 5.9, h: 0.32, margin: 0, fontSize: 16, bold: true, color: INK, isTextBox: true, objectName: "Caption heading" });
      s.addText(shots[i].text, { x: xs[i], y: 1.6 + h + 0.58, w: 5.9, h: 0.6, margin: 0, fontSize: 14, color: MUTED, valign: "top", isTextBox: true, objectName: "Caption text" });
    }
    s.addNotes("Use this slide with agency principals. Figures are counted by RightProperty365 itself, with no advertising trackers, and a public page explains how each one is counted. The numbers on screen are sample data.");
  }

  // ---- landlords and managers
  pres.addSection({ title: "For landlords and managers" });
  await benefit({
    tag: "For lettings", title: "From application to move-out, in one place",
    points: [
      { icon: "LuClipboardList", head: "Applications you design", text: "Your own questions and required documents. Tenants apply in steps; you shortlist from one inbox." },
      { icon: "LuReceipt", head: "Tenancies and rent at a glance", text: "Who lives where, what is due and who is in arrears, with a rent schedule for each tenancy." },
      { icon: "LuWrench", head: "Repairs and inspections", text: "Tenants report problems, you assign providers, and photo inspections compare move-out with move-in." },
    ],
    web: "06-agency-application-inbox", mob: "10-maintenance-request", alt: "the application inbox and a repair request",
    notes: "This is for property managers and landlords with more than a handful of units. It continues after the listing closes, which is where most marketplaces stop. Rent figures are records kept by the manager; no money moves on the platform.",
  }, "For landlords and managers");

  await benefit({
    tag: "For landlords", title: "Know what every property earns and costs",
    points: [
      { icon: "LuBookOpen", head: "A cashbook per property", text: "Record rent received, repairs and other costs against each property, from your phone." },
      { icon: "LuChartColumn", head: "A running balance", text: "See what each property has earned and cost over any period, one currency at a time." },
      { icon: "LuLock", head: "A record you can trust", text: "Entries are never edited away: a mistake is reversed, and both entries stay visible." },
    ],
    web: "08-ledger-reports", mob: "08-ledger-books", alt: "the property cashbook",
    notes: "A simple, honest cashbook. It does not move money and is not a bank statement; entries are labelled as recorded by the user. Repair costs from the repairs board land here automatically.",
  }, "For landlords and managers");

  // ---- hosts, venues, developers
  pres.addSection({ title: "For hosts, venues and developers" });
  {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "For hosts, venues and developers" });
    s.addText("More ways to earn from property", { placeholder: "title" });
    const cols = [
      { shot: "00-search-results", head: "Short stays", text: "Nightly prices, the shortest stay and a calendar the host keeps up to date. Guests request their dates; the host confirms.", icon: "LuBedDouble" },
      { shot: "07-venue-booking-quote", head: "Venues by the hour", text: "Customers see opening hours and free slots, get a clear quote, and send a request. The venue accepts or declines.", icon: "LuClock" },
      { shot: "17-development-project", head: "New developments", text: "Phases, unit types, price ranges, photos and a video tour, reviewed before it goes public. Buyers reach you by enquiry.", icon: "LuConstruction" },
    ];
    const colW = 3.9, gap = 0.2, pw = 1.6;
    for (let i = 0; i < cols.length; i++) {
      const x = 0.6 + i * (colW + gap);
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.5, w: colW, h: 4.0, rectRadius: 0.12, fill: { color: SOFT }, line: { color: SOFT, width: 0 }, objectName: "Column" });
      await phoneFrame(s, mob(cols[i].shot), x + 0.25, 1.75, pw, `Mobile app: ${cols[i].head}`);
      const tx = x + 0.25 + pw + 0.25, tw = colW - pw - 0.7;
      s.addShape(pres.shapes.OVAL, { x: tx, y: 1.85, w: 0.56, h: 0.56, fill: { color: INDIGO }, line: { color: INDIGO, width: 0 }, objectName: "Icon circle" });
      s.addImage({ path: await icon(cols[i].icon, "FFFFFF"), x: tx + 0.14, y: 1.99, w: 0.28, h: 0.28, objectName: "Icon" });
      s.addText(cols[i].head, { x: tx, y: 2.6, w: tw, h: 0.75, margin: 0, fontSize: 17, bold: true, color: INK, valign: "top", isTextBox: true, objectName: "Column heading" });
      s.addText(cols[i].text, { x: tx, y: 3.4, w: tw, h: 1.95, margin: 0, fontSize: 12.5, color: MUTED, valign: "top", isTextBox: true, objectName: "Column text" });
    }
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 5.7, w: 12.1, h: 0.8, rectRadius: 0.12, fill: { color: INDIGO }, line: { color: INDIGO, width: 0 }, objectName: "Request band" });
    s.addImage({ path: await icon("LuHandshake", HEX.accent2), x: 0.9, y: 5.85, w: 0.5, h: 0.5, objectName: "Icon" });
    s.addText([
      { text: "You stay in control. ", options: { bold: true, color: TURQ } },
      { text: "Every stay and every booking is a request you accept or decline, and you arrange payment directly.", options: { color: WHITE } },
    ], { x: 1.6, y: 5.7, w: 10.9, h: 0.8, margin: 0, fontSize: 15, valign: "middle", isTextBox: true, objectName: "Request band text" });
    s.addNotes("Three groups other sites ignore. Booking is always by request: no payment is taken online, the host or venue arranges it directly. Development highlights are labelled as the developer's own claims.");
  }

  // ================================================================ mobile
  pres.addSection({ title: "Platform" });
  {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "Platform" });
    s.addText("The whole platform in your pocket", { placeholder: "title" });
    const picks = [
      { file: "03-map-search", label: "Map search" },
      { file: "02-listing-video-tour", label: "Video tours" },
      { file: "05-crm-contacts", label: "Agency contacts" },
      { file: "10-inspections-list", label: "Inspections" },
      { file: "17-developments-list", label: "New developments" },
    ];
    const w = 1.95, gap = (12.1 - picks.length * w) / (picks.length - 1);
    for (let i = 0; i < picks.length; i++) {
      const x = 0.6 + i * (w + gap);
      const h = await phoneFrame(s, mob(picks[i].file), x, 1.45, w, `Mobile app: ${picks[i].label}`);
      s.addText(picks[i].label, { x: x - 0.2, y: 1.45 + h + 0.1, w: w + 0.4, h: 0.3, margin: 0, fontSize: 12, bold: true, color: INK, align: "center", isTextBox: true, objectName: "Phone label" });
    }
    pill(s, "Coming soon", 0.6, 6.3, 1.5, AMBER, WHITE);
    s.addText("Android and iPhone, on Google Play, the App Store and Huawei AppGallery. Instant alerts when someone replies.", { x: 2.25, y: 6.3, w: 10.4, h: 0.34, margin: 0, fontSize: 12, color: MUTED, valign: "middle", isTextBox: true, objectName: "Coming soon text" });
    s.addNotes("Same accounts and same data as the website, so a seeker or an agent can switch between them. Be honest: the app is not in the stores yet, and phone alerts switch on at launch.");
  }

  // ================================================================ built to be trusted
  {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "Platform" });
    s.addText("Safe, private and ready for any market", { placeholder: "title" });
    const left = [
      { icon: "LuShieldCheck", head: "Advertisers verified", text: "Documents kept private and stored securely." },
      { icon: "LuEyeOff", head: "No advertising trackers", text: "Listing figures are counted by us, honouring browser privacy signals." },
      { icon: "LuFingerprint", head: "Locked-down administration", text: "Staff sign in with an authenticator code, and every sensitive action is logged." },
    ];
    const right = [
      { icon: "LuGlobe", head: "Any country, any currency", text: "A country appears in search as soon as it has listings. Prices show in their own currency." },
      { icon: "LuScale", head: "Local terms and tax", text: "Legal texts and tax rates are held per country, ready for more languages." },
      { icon: "LuMailCheck", head: "Marketing only by choice", text: "News and offers are off until a person opts in, and every choice is recorded." },
    ];
    s.addText("Safe and private", { x: 0.6, y: 1.5, w: 5.8, h: 0.4, margin: 0, fontSize: 15, bold: true, color: TEAL, isTextBox: true, objectName: "Column heading" });
    s.addText("Ready for any market", { x: 6.9, y: 1.5, w: 5.8, h: 0.4, margin: 0, fontSize: 15, bold: true, color: TEAL, isTextBox: true, objectName: "Column heading" });
    for (let i = 0; i < 3; i++) {
      await point(s, left[i], 0.6, 2.15 + i * 1.45, 5.8);
      await point(s, right[i], 6.9, 2.15 + i * 1.45, 5.8);
    }
    s.addShape(pres.shapes.LINE, { x: 6.6, y: 1.55, w: 0, h: 4.95, line: { color: LINE, width: 1 }, objectName: "Divider" });
    s.addNotes("Reassurance for partners and larger agencies: the platform is built properly. Our sample listings already cover Zimbabwe, the United Kingdom and Mauritius.");
  }

  // ================================================================ packages
  {
    const s = pres.addSlide({ masterName: "WIDE", sectionTitle: "Platform" });
    s.addText("A package for every size of business", { placeholder: "title" });
    const plans = [
      { name: "Starter", n: "20", text: "For private landlords, owners and new agents." },
      { name: "Business", n: "40", text: "For growing agencies and property managers." },
      { name: "Professional", n: "60", text: "For established agencies, developers and venues." },
    ];
    const cw = 3.9, gap = 0.2;
    for (let i = 0; i < plans.length; i++) {
      const x = 0.6 + i * (cw + gap), mid = i === 1;
      s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.55, w: cw, h: 3.65, rectRadius: 0.14, fill: { color: mid ? INDIGO : SOFT }, line: { color: mid ? INDIGO : SOFT, width: 0 }, objectName: "Plan card" });
      s.addText(plans[i].name, { x: x + 0.4, y: 1.85, w: cw - 0.8, h: 0.45, margin: 0, fontSize: 20, bold: true, color: mid ? TURQ : INDIGO, isTextBox: true, objectName: "Plan name" });
      s.addText(plans[i].n, { x: x + 0.4, y: 2.35, w: cw - 0.8, h: 1.3, margin: 0, fontSize: 72, bold: true, color: mid ? WHITE : INK, isTextBox: true, objectName: "Plan listings" });
      s.addText("live listings", { x: x + 0.4, y: 3.65, w: cw - 0.8, h: 0.35, margin: 0, fontSize: 15, bold: true, color: mid ? WHITE : MUTED, isTextBox: true, objectName: "Plan unit" });
      s.addText(plans[i].text, { x: x + 0.4, y: 4.15, w: cw - 0.8, h: 0.8, margin: 0, fontSize: 14, color: mid ? WHITE : MUTED, valign: "top", isTextBox: true, objectName: "Plan text" });
    }
    const incl = [
      { icon: "LuBadgeCheck", head: "Every package includes", text: "A verified profile, the enquiries inbox, the CRM, analytics and the mobile app." },
      { icon: "LuGlobe", head: "Priced for your market", text: "Prices are set per country and in local currency. Ask us for yours." },
    ];
    await point(s, incl[0], 0.6, 5.5, 6.1, { textSize: 13, textH: 0.6 });
    await point(s, incl[1], 6.9, 5.5, 5.8, { textSize: 13, textH: 0.6 });
    s.addNotes("Listing limits are per country. Prices are still being set for each market, so do not quote a figure: invite them to ask. Paying online is built and switches on once the payment provider is connected.");
  }

  // ================================================================ closing
  {
    const s = pres.addSlide({ masterName: "DARK", sectionTitle: "Platform" });
    s.addText("Join RightProperty365", { placeholder: "title" });
    const steps = [
      { n: "1", head: "Create your account", text: "Choose how you work in property: agent, agency, landlord, host, venue or developer." },
      { n: "2", head: "Get verified", text: "Send your documents once. We check them and add your badge." },
      { n: "3", head: "Grow", text: "List, take enquiries, follow every lead and run your properties, on the web and the app." },
    ];
    const cw = 3.85, xs = [0.6, 4.74, 8.88];
    for (let i = 0; i < steps.length; i++) {
      s.addText(steps[i].n, { x: xs[i], y: 1.8, w: 1, h: 1.2, margin: 0, fontSize: 66, bold: true, color: TURQ, isTextBox: true, objectName: "Step number" });
      s.addText(steps[i].head, { x: xs[i], y: 3.05, w: cw - 0.3, h: 0.4, margin: 0, fontSize: 20, bold: true, color: WHITE, isTextBox: true, objectName: "Step heading" });
      s.addText(steps[i].text, { x: xs[i], y: 3.5, w: cw - 0.3, h: 1.1, margin: 0, fontSize: 15, color: WHITE, valign: "top", isTextBox: true, objectName: "Step text" });
    }
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 0.6, y: 5.0, w: 12.1, h: 1.3, rectRadius: 0.14, fill: { color: WHITE }, line: { color: WHITE, width: 0 }, objectName: "Contact band" });
    s.addImage({ path: await icon("LuGlobe", HEX.accent1), x: 0.95, y: 5.42, w: 0.46, h: 0.46, objectName: "Icon" });
    s.addText("rightproperty365.com", { x: 1.6, y: 5.0, w: 4.8, h: 1.3, margin: 0, fontSize: 22, bold: true, color: INDIGO, valign: "middle", isTextBox: true, objectName: "Web address" });
    s.addImage({ path: await icon("LuMail", HEX.accent1), x: 6.75, y: 5.42, w: 0.46, h: 0.46, objectName: "Icon" });
    s.addText("support@rightproperty365.com", { x: 7.4, y: 5.0, w: 5.1, h: 1.3, margin: 0, fontSize: 22, bold: true, color: INDIGO, valign: "middle", isTextBox: true, objectName: "Email" });
    s.addNotes("Close with the three steps and invite them to register interest. Screens throughout are from our test site with sample listings.");
  }

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log("wrote", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
