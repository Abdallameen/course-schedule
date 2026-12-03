"use strict";
// ===== إعدادات التصميم (بوحدات العرض الموحدة 1200) =====
const W = 1200, S = 2; // S = معامل الجودة (الناتج 2400 بكسل عرض)
const BG_H = 1493, TOP_CUT = 385, FOOT_Y = 1360;
const DATE_Y = 290, TABLE_TOP = 440, TABLE_RIGHT = 1130;
const COLS = [46, 108, 160, 290, 88, 88, 110, 170]; // م، اليوم، التاريخ، اسم الدورة، الأيام، الساعات، التوقيت، المدرب
const HEAD_H = 70, LINE_H = 27, PAD = 16, ROW_MIN = 78, FOOT_GAP = 20;
const GREEN = "#57641e", ROW1 = "#d7d9d3", ROW2 = "#e9eae6", TXT = "#1d3a10", GOLD = "#a98421";

const DEFAULT_DATE = "من تاريخ 2/8/1448 إلى 24/1/1449 هـ الموافق 10/1/2027 إلى 29/6/2027 م";
const DEFAULT_PHONES = "0534830515\n0591427471";
const DEFAULT_CREDITS = [
  { role: "متابعة:", name: "أ. محمد بن أحمد\nالحدادي" },
  { role: "إشراف:", name: "د. مفرح الجابري" },
  { role: "منسقا الدورات:", name: "أ. عبدالله عبدالرحيم\nطارق مير" },
  { role: "مسؤول المنصة:", name: "أ. إبراهيم دخنة" },
  { role: "أخصائي التدريب:", name: "أ. عبدالفتاح معروف جان" },
  { role: "سكرتير التدريب:", name: "أ. عمار الشهري" },
  { role: "رئيس قسم التدريب:", name: "أ. علي الغامدي" },
  { role: "معد التقارير والتصاميم:", name: "أ. عبدالله العقاد" }
];

const cv = document.getElementById("cv"), ctx = cv.getContext("2d");
const msg = document.getElementById("msg"), dateEl = document.getElementById("date");
const phonesEl = document.getElementById("phones"), showQrEl = document.getElementById("showQr");
const creditsListEl = document.getElementById("creditsList");
const themeBtns = document.querySelectorAll(".themes button[data-theme]");

let rows = [], header = [];
const imgs = {};
let currentTheme = localStorage.getItem("scheduleTheme") || "1";
let credits = loadSavedCredits();

function loadSavedCredits() {
  try {
    const raw = localStorage.getItem("footerCredits");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return DEFAULT_CREDITS.map(c => ({ ...c }));
}

function saveCredits() {
  localStorage.setItem("footerCredits", JSON.stringify(credits));
}

function renderCreditsEditor() {
  creditsListEl.innerHTML = "";
  credits.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "credit-item";
    const roleIn = document.createElement("input");
    roleIn.type = "text"; roleIn.className = "c-role"; roleIn.placeholder = "المنصب"; roleIn.value = item.role;
    roleIn.oninput = () => { credits[idx].role = roleIn.value; saveCredits(); draw(); };

    const nameIn = document.createElement("textarea");
    nameIn.rows = 2; nameIn.className = "c-name"; nameIn.placeholder = "الاسم (سطر أو سطرين)"; nameIn.value = item.name;
    nameIn.oninput = () => { credits[idx].name = nameIn.value; saveCredits(); draw(); };

    const delBtn = document.createElement("button");
    delBtn.type = "button"; delBtn.className = "c-del"; delBtn.textContent = "×"; delBtn.title = "حذف";
    delBtn.onclick = () => { credits.splice(idx, 1); saveCredits(); renderCreditsEditor(); draw(); };

    row.append(roleIn, nameIn, delBtn);
    creditsListEl.appendChild(row);
  });
}

function syncThemeButtons() {
  themeBtns.forEach(b => b.classList.toggle("active", b.dataset.theme === currentTheme));
}
syncThemeButtons();
themeBtns.forEach(b => b.addEventListener("click", () => {
  currentTheme = b.dataset.theme;
  localStorage.setItem("scheduleTheme", currentTheme);
  syncThemeButtons();
  draw();
}));

dateEl.value = localStorage.getItem("dateLine") || DEFAULT_DATE;
dateEl.addEventListener("input", () => { localStorage.setItem("dateLine", dateEl.value); draw(); });

phonesEl.value = localStorage.getItem("footerPhones") ?? DEFAULT_PHONES;
phonesEl.addEventListener("input", () => { localStorage.setItem("footerPhones", phonesEl.value); draw(); });

showQrEl.checked = (localStorage.getItem("footerShowQr") ?? "1") === "1";
showQrEl.addEventListener("change", () => { localStorage.setItem("footerShowQr", showQrEl.checked ? "1" : "0"); draw(); });

document.getElementById("addCredit").onclick = () => {
  credits.push({ role: "منصب:", name: "الاسم" });
  saveCredits(); renderCreditsEditor(); draw();
};
document.getElementById("resetFooter").onclick = () => {
  phonesEl.value = DEFAULT_PHONES;
  showQrEl.checked = true;
  credits = DEFAULT_CREDITS.map(c => ({ ...c }));
  localStorage.setItem("footerPhones", DEFAULT_PHONES);
  localStorage.setItem("footerShowQr", "1");
  saveCredits(); renderCreditsEditor(); draw();
};
renderCreditsEditor();

function getPhoneLines() {
  return phonesEl.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}

function parseCSV(t) {
  t = t.replace(/^\uFEFF/, "");
  const out = []; let r = [], f = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { r.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; r.push(f); f = ""; out.push(r); r = []; }
    else f += c;
  }
  if (f !== "" || r.length) { r.push(f); out.push(r); }
  return out.filter(r => r.some(x => x.trim()));
}

function wrap(text, maxW) {
  const lines = [];
  for (const para of String(text).split(/\r?\n/)) {
    const words = para.trim().split(/\s+/); let cur = "";
    for (const w of words) {
      const test = cur ? cur + " " + w : w;
      if (cur && ctx.measureText(test).width > maxW) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
  }
  return lines.length ? lines : [""];
}

function font(w, size) { ctx.font = `${w} ${size * S}px Cairo, sans-serif`; }

function drawLines(lines, cx, top, h, lineH) {
  const blockH = lines.length * lineH, y0 = top + (h - blockH) / 2;
  lines.forEach((l, i) => ctx.fillText(l, cx * S, (y0 + i * lineH + lineH / 2) * S));
}

// ===== التصميم الأول =====
function layoutTheme1(rowSlice) {
  const heights = rowSlice.map(r => {
    let max = 1;
    r.forEach((c, i) => {
      font(i === 2 ? 700 : 600, 17);
      max = Math.max(max, wrap(c, (COLS[i + 1] - 14) * S).length);
    });
    return Math.max(ROW_MIN, max * LINE_H + PAD * 2);
  });
  const tableH = HEAD_H + heights.reduce((a, b) => a + b, 0);
  const total = Math.max(BG_H, Math.ceil(TABLE_TOP + tableH + FOOT_GAP + (BG_H - FOOT_Y)));
  return { heights, total };
}

function drawBackground1(total) {
  const bg1 = imgs.bg1;
  const footH = BG_H - FOOT_Y, midSrcH = FOOT_Y - TOP_CUT, midH = total - TOP_CUT - footH;
  ctx.drawImage(bg1, 0, 0, W, TOP_CUT, 0, 0, W * S, TOP_CUT * S);
  let y = TOP_CUT, flip = false;
  while (y < TOP_CUT + midH) {
    const h = Math.min(midSrcH, TOP_CUT + midH - y);
    ctx.save();
    if (flip) { ctx.translate(0, (y * 2 + h) * S); ctx.scale(1, -1); }
    ctx.drawImage(bg1, 0, TOP_CUT, W, h, 0, y * S, W * S, h * S);
    ctx.restore();
    y += h; flip = !flip;
  }
  ctx.drawImage(bg1, 0, FOOT_Y, W, footH, 0, (total - footH) * S, W * S, footH * S);
}

function cellText1(text, cx, top, h, weight, colW) {
  font(weight, 17); ctx.fillStyle = TXT;
  drawLines(wrap(text, (colW - 14) * S), cx, top, h, LINE_H);
}

function drawTheme1(rowSlice = rows, startIndex = 1) {
  if (!imgs.bg1) return;
  const { heights, total } = layoutTheme1(rowSlice);
  cv.width = W * S; cv.height = total * S;
  ctx.direction = "rtl"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  drawBackground1(total);

  font(800, 26); ctx.fillStyle = GOLD;
  ctx.fillText(dateEl.value, (W / 2) * S, DATE_Y * S);

  const xs = []; let x = TABLE_RIGHT;
  COLS.forEach(w => { xs.push({ r: x, w, c: x - w / 2 }); x -= w; });

  ctx.fillStyle = GREEN; ctx.fillRect((TABLE_RIGHT - 1060) * S, TABLE_TOP * S, 1060 * S, HEAD_H * S);
  ["م", ...header].forEach((h, i) => {
    ctx.fillStyle = "#fff"; font(700, 18);
    drawLines(wrap(h, (xs[i].w - 8) * S), xs[i].c, TABLE_TOP, HEAD_H, 26);
    if (i) ctx.fillRect(xs[i].r * S - 1, TABLE_TOP * S, 2, HEAD_H * S);
  });

  let y = TABLE_TOP + HEAD_H;
  rowSlice.forEach((r, ri) => {
    const h = heights[ri];
    ctx.fillStyle = ri % 2 === 0 ? ROW1 : ROW2;
    ctx.fillRect((TABLE_RIGHT - 1060) * S, y * S, 1060 * S, h * S);
    ctx.fillStyle = "#fff";
    xs.forEach((c, i) => { if (i) ctx.fillRect(c.r * S - 1, y * S, 2, h * S); });
    ctx.fillRect((TABLE_RIGHT - 1060) * S, (y + h) * S - 1, 1060 * S, 2);
    cellText1(String(startIndex + ri), xs[0].c, y, h, 600, COLS[0]);
    r.forEach((c, i) => cellText1(c, xs[i + 1].c, y, h, i === 2 ? 700 : 600, COLS[i + 1]));
    y += h;
  });

  // تحديث رقم الواتساب في الفوتر الذهبي للتصميم الأول
  const phones = getPhoneLines();
  const footTop = total - (BG_H - FOOT_Y);
  ctx.fillStyle = "#c4a900";
  ctx.fillRect(392 * S, (footTop + 24) * S, 206 * S, 36 * S);
  if (phones.length) {
    ctx.save();
    ctx.direction = "ltr"; ctx.textAlign = "right"; ctx.fillStyle = "#ffffff";
    font(800, 27);
    ctx.fillText(phones[0], 595 * S, (footTop + 42) * S);
    ctx.restore();
  }
  cv.style.width = Math.min(W, 900) + "px";
}

// ===== التصميم الثاني (فيكتور فائق الدقة) =====
function pillPath(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function traceSmoothPoly(pts) {
  ctx.moveTo(pts[0][0] * S, pts[0][1] * S);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i];
    if (p.length === 2) ctx.lineTo(p[0] * S, p[1] * S);
    else if (p.length === 4) ctx.quadraticCurveTo(p[0] * S, p[1] * S, p[2] * S, p[3] * S);
    else if (p.length === 6) ctx.bezierCurveTo(p[0] * S, p[1] * S, p[2] * S, p[3] * S, p[4] * S, p[5] * S);
  }
}

function ornamentalCardPath(cardBottom) {
  // مسار متماثل تماماً للبطاقة البيضاء مع الزوايا المزخرفة والانحناء السفلي
  const y0 = cardBottom - 150;
  ctx.beginPath();
  ctx.moveTo(56 * S, -20 * S);
  ctx.lineTo(56 * S, y0 * S);
  // زخرفة الزاوية اليسرى
  ctx.bezierCurveTo(32 * S, (y0 + 18) * S, 24 * S, (y0 + 48) * S, 42 * S, (y0 + 72) * S);
  ctx.bezierCurveTo(22 * S, (y0 + 96) * S, 36 * S, (y0 + 132) * S, 68 * S, (y0 + 134) * S);
  ctx.bezierCurveTo(86 * S, (cardBottom - 2) * S, 114 * S, (cardBottom - 2) * S, 142 * S, (cardBottom - 8) * S);
  // تموجات لطيفة على الحافة السفلية إلى المنتصف (x=600)
  ctx.quadraticCurveTo(255 * S, (cardBottom + 6) * S, 370 * S, (cardBottom - 6) * S);
  ctx.quadraticCurveTo(485 * S, (cardBottom - 16) * S, 600 * S, (cardBottom + 6) * S);
  // انعكاس متماثل نحو اليمين
  ctx.quadraticCurveTo(715 * S, (cardBottom - 16) * S, 830 * S, (cardBottom - 6) * S);
  ctx.quadraticCurveTo(945 * S, (cardBottom + 6) * S, 1058 * S, (cardBottom - 8) * S);
  // زخرفة الزاوية اليمنى
  ctx.bezierCurveTo(1086 * S, (cardBottom - 2) * S, 1114 * S, (cardBottom - 2) * S, 1132 * S, (y0 + 134) * S);
  ctx.bezierCurveTo(1164 * S, (y0 + 132) * S, 1178 * S, (y0 + 96) * S, 1158 * S, (y0 + 72) * S);
  ctx.bezierCurveTo(1176 * S, (y0 + 48) * S, 1168 * S, (y0 + 18) * S, 1144 * S, y0 * S);
  ctx.lineTo(1144 * S, -20 * S);
  ctx.closePath();
}

function drawPattern(cardBottom) {
  // شبكة هندسية إسلامية خفيفة جداً داخل البطاقة
  ctx.save();
  ctx.strokeStyle = "#f1f2ee";
  ctx.lineWidth = 1.4 * S;
  const step = 92;
  for (let gx = 40; gx < 1180; gx += step) {
    for (let gy = -20; gy < cardBottom + 40; gy += step) {
      const cx = gx * S, cy = gy * S, r = (step * 0.48) * S;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.stroke();
      const s = r * 0.62;
      ctx.strokeRect(cx - s, cy - s, s * 2, s * 2);
    }
  }
  ctx.restore();
}

function drawWhatsAppIcon(cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.1 * S;
  ctx.beginPath();
  ctx.arc(cx * S, cy * S, (r - 1.5) * S, 0.75 * Math.PI, 0.55 * Math.PI);
  ctx.lineTo((cx - r * 0.95) * S, (cy + r * 0.95) * S);
  ctx.closePath();
  ctx.stroke();
  // سماعة هاتف بسيطة داخل الأيقونة
  ctx.beginPath();
  ctx.arc((cx + 1.5) * S, (cy - 1) * S, (r * 0.45) * S, 0.45 * Math.PI, 1.35 * Math.PI);
  ctx.lineWidth = 2.4 * S; ctx.lineCap = "round"; ctx.stroke();
  ctx.restore();
}

function drawSocialIcons(cx, cy) {
  const labels = ["X", "f", "IG", "YT", "SC"];
  const gap = 36, startX = cx - ((labels.length - 1) * gap) / 2;
  ctx.save();
  labels.forEach((lbl, i) => {
    const x = startX + i * gap;
    ctx.strokeStyle = "#d9e4dd"; ctx.lineWidth = 1.8 * S;
    ctx.beginPath(); ctx.arc(x * S, cy * S, 13 * S, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (lbl === "YT") {
      ctx.beginPath();
      ctx.moveTo((x - 4) * S, (cy - 4.5) * S);
      ctx.lineTo((x + 5.5) * S, cy * S);
      ctx.lineTo((x - 4) * S, (cy + 4.5) * S);
      ctx.closePath(); ctx.fill();
    } else if (lbl === "IG") {
      ctx.strokeRect((x - 5.5) * S, (cy - 5.5) * S, 11 * S, 11 * S);
      ctx.beginPath(); ctx.arc(x * S, cy * S, 2.7 * S, 0, Math.PI * 2); ctx.stroke();
    } else if (lbl === "SC") {
      ctx.beginPath(); ctx.arc(x * S, (cy - 1) * S, 4.5 * S, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.font = `700 ${12 * S}px Cairo, sans-serif`;
      ctx.fillText(lbl, x * S, (cy + 0.5) * S);
    }
  });
  ctx.restore();
}

function drawTheme2(rowSlice = rows, startIndex = 1) {
  const TABLE_TOP2 = 474;
  const HEAD_H2 = 58, ROW_GAP = 10, HEAD_GAP = 14, LINE_H2 = 24;

  // المجموعات الأربع من اليمين (1082) لليسار (118) مع فجوة 10 بين المجموعات
  const groups = [
    { x: 1038, w: 44,  cols: [{ idx: -1, w: 44, fsize: 15.5, bold: true }] },       // م
    { x: 784,  w: 244, cols: [{ idx: 2, w: 244, fsize: 15.5, bold: true }] },       // اسم الدورة
    { x: 632,  w: 142, cols: [{ idx: 6, w: 142, fsize: 15.5, bold: false }] },      // المدرب
    { x: 118,  w: 504, cols: [                                                     // الأيام، الساعات، اليوم، التاريخ، التوقيت
      { idx: 3, w: 74,  fsize: 14.5, bold: false },
      { idx: 4, w: 74,  fsize: 14.5, bold: false },
      { idx: 0, w: 92,  fsize: 14.5, bold: false },
      { idx: 1, w: 166, fsize: 14.5, bold: false },
      { idx: 5, w: 98,  fsize: 14.5, bold: false }
    ]}
  ];
  groups.forEach(g => {
    let rx = g.x + g.w;
    g.cols.forEach(c => { c.cx = rx - c.w / 2; rx -= c.w; });
  });

  // حساب ارتفاعات صفوف الجدول
  const heights = rowSlice.map(r => {
    let maxLines = 1;
    groups.forEach(g => g.cols.forEach(c => {
      if (c.idx < 0) return;
      font(c.bold ? 700 : 600, c.fsize);
      maxLines = Math.max(maxLines, wrap(r[c.idx] || "", (c.w - 14) * S).length);
    }));
    return Math.max(66, maxLines * LINE_H2 + 22);
  });

  const rowsTotalH = heights.reduce((a, b) => a + b, 0) + Math.max(0, rowSlice.length - 1) * ROW_GAP;
  const tableBottom = TABLE_TOP2 + HEAD_H2 + (rowSlice.length ? HEAD_GAP + rowsTotalH : 0);
  const sloganY = tableBottom + 56;
  const cardBottom = sloganY + 92;

  // حساب ارتفاع الفوتر ديناميكياً حسب عدد الأسماء والأرقام ورموز QR
  const showQr = showQrEl.checked;
  const phones = getPhoneLines();
  const activeCredits = credits.filter(c => c.role.trim() || c.name.trim());
  const creditRows = [];
  for (let i = 0; i < activeCredits.length; i += 3) {
    const slice = activeCredits.slice(i, i + 3);
    let maxH = 0;
    slice.forEach(c => {
      const nLines = Math.max(1, c.name.split(/\r?\n/).filter(s => s.trim()).length);
      maxH = Math.max(maxH, 24 + nLines * 22 + 16);
    });
    creditRows.push({ items: slice, h: maxH });
  }
  const creditsTotalH = creditRows.reduce((a, b) => a + b.h, 0);
  const phonesH = 62 + Math.max(1, phones.length) * 34;
  const footerTop = cardBottom + 24;
  const infoY = footerTop + (showQr ? 202 : 12);
  const infoH = Math.max(creditsTotalH, phonesH, 165);
  const total = Math.ceil(infoY + infoH + 38);

  cv.width = W * S; cv.height = total * S;
  ctx.direction = "rtl"; ctx.textBaseline = "middle";

  // 1. خلفية الفوتر الخضراء الداكنة
  ctx.fillStyle = "#3a5f4d";
  ctx.fillRect(0, 0, W * S, total * S);

  // 2. البطاقة البيضاء المزخرفة مع الإطار الذهبي المزدوج
  ornamentalCardPath(cardBottom);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.save();
  ornamentalCardPath(cardBottom);
  ctx.clip();
  drawPattern(cardBottom);
  if (imgs.laptop) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.drawImage(imgs.laptop, 54 * S, 0, 540 * S, 412 * S);
    ctx.restore();
    // توهج أبيض لطيف خلف شعار خيركم لضمان وضوح النص الرمادي
    const lg = ctx.createRadialGradient(230 * S, 100 * S, 40 * S, 230 * S, 100 * S, 195 * S);
    lg.addColorStop(0, "rgba(255,255,255,0.82)");
    lg.addColorStop(0.65, "rgba(255,255,255,0.45)");
    lg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = lg;
    ctx.fillRect(54 * S, 0, 420 * S, 260 * S);
  }
  ctx.restore();

  const goldGrad = ctx.createLinearGradient(0, 0, W * S, 0);
  goldGrad.addColorStop(0, "#d7b35b");
  goldGrad.addColorStop(0.5, "#b8903c");
  goldGrad.addColorStop(1, "#d7b35b");
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  ornamentalCardPath(cardBottom);
  ctx.strokeStyle = goldGrad; ctx.lineWidth = 20 * S; ctx.stroke();
  ornamentalCardPath(cardBottom);
  ctx.strokeStyle = "#8a7230"; ctx.lineWidth = 8 * S; ctx.stroke();
  ornamentalCardPath(cardBottom);
  ctx.strokeStyle = "#f1d98c"; ctx.lineWidth = 3 * S; ctx.stroke();

  // 3. الشعارات الثلاثة في الأعلى بدقة عالية
  if (imgs.khayrocom) {
    ctx.drawImage(imgs.khayrocom, 94 * S, 34 * S, 264 * S, 132 * S);
  }
  if (imgs.crest) {
    const ch = 122, cw = Math.round(ch * imgs.crest.width / imgs.crest.height);
    ctx.drawImage(imgs.crest, (600 - cw / 2) * S, 36 * S, cw * S, ch * S);
  }
  if (imgs.ncnp) {
    const nh = 114, nw = Math.round(nh * imgs.ncnp.width / imgs.ncnp.height);
    ctx.drawImage(imgs.ncnp, (1094 - nw) * S, 42 * S, nw * S, nh * S);
  }

  // 4. العناوين وسطر التاريخ بدقة فيكتور
  // شارة "جدول" الذهبية المائلة قليلاً
  ctx.save();
  const bx = 852, by = 186, bw = 222, bh = 68;
  const bGrad = ctx.createLinearGradient(bx * S, by * S, (bx + bw) * S, (by + bh) * S);
  bGrad.addColorStop(0, "#cca64d"); bGrad.addColorStop(1, "#b48d36");
  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.moveTo((bx + 8) * S, by * S);
  ctx.lineTo((bx + bw) * S, by * S);
  ctx.lineTo((bx + bw - 8) * S, (by + bh) * S);
  ctx.lineTo(bx * S, (by + bh) * S);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.textAlign = "center";
  font(800, 46);
  ctx.fillText("جدول", (bx + bw / 2) * S, (by + bh / 2 + 2) * S);
  ctx.restore();

  ctx.textAlign = "right";
  ctx.fillStyle = "#2f503f";
  font(800, 52);
  ctx.fillText("الدورات التدريبية", 1074 * S, 302 * S);

  ctx.fillStyle = "#2f3b35";
  let dateSz = 23;
  for (; dateSz > 16; dateSz--) {
    font(700, dateSz);
    if (ctx.measureText(dateEl.value).width <= 750 * S) break;
  }
  font(700, dateSz);
  ctx.fillText(dateEl.value, 1074 * S, 368 * S);

  ctx.fillStyle = "#58665f";
  font(600, 23);
  ctx.fillText("ضمن مبادرة تأهيل المعلمين بجمعية خيركم", 1074 * S, 420 * S);
  ctx.textAlign = "center";

  // 5. الجدول بالكبسولات
  const hGrad = ctx.createLinearGradient(0, TABLE_TOP2 * S, 0, (TABLE_TOP2 + HEAD_H2) * S);
  hGrad.addColorStop(0, "#466951");
  hGrad.addColorStop(0.5, "#345947");
  hGrad.addColorStop(1, "#2b4a3c");
  groups.forEach(g => {
    ctx.fillStyle = hGrad;
    pillPath(g.x * S, TABLE_TOP2 * S, g.w * S, HEAD_H2 * S, 29 * S);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    g.cols.forEach(c => {
      const label = c.idx < 0 ? "م" : (header[c.idx] || "");
      font(700, 16);
      const lines = wrap(label, (c.w - 10) * S);
      if (lines.length > 1) font(700, 15);
      drawLines(lines, c.cx, TABLE_TOP2, HEAD_H2, 21);
    });
  });

  let y = TABLE_TOP2 + HEAD_H2 + HEAD_GAP;
  rowSlice.forEach((r, ri) => {
    const h = heights[ri];
    const pillFill = ri % 2 === 0 ? "#eceeed" : "#d8dcd9";
    const rad = Math.min(28, h / 2);
    groups.forEach(g => {
      ctx.fillStyle = pillFill;
      pillPath(g.x * S, y * S, g.w * S, h * S, rad * S);
      ctx.fill();
      ctx.fillStyle = "#25382e";
      g.cols.forEach(c => {
        const val = c.idx < 0 ? String(startIndex + ri) : (r[c.idx] || "");
        font(c.bold ? 700 : 600, c.fsize);
        drawLines(wrap(val, (c.w - 14) * S), c.cx, y, h, LINE_H2);
      });
    });
    y += h + ROW_GAP;
  });

  // 6. الشعار النصي في أسفل البطاقة
  ctx.fillStyle = "#2f503f";
  font(800, 27);
  ctx.fillText("... الرقي بالفكر يقوده التدريب ...", 600 * S, sloganY * S);

  // 7. الفوتر الأخضر: رموز QR + الأسماء القابلة للتعديل + الواتساب + التبرعات
  if (showQr) {
    const qrs = [
      { img: imgs.qr1, x: 420, label: "رابط الدورات" },
      { img: imgs.qr2, x: 600, label: "رابط المجموعة" },
      { img: imgs.qr3, x: 780, label: "رابط شرح المنصة" }
    ];
    qrs.forEach(q => {
      ctx.fillStyle = "#ffffff";
      pillPath((q.x - 68) * S, footerTop * S, 136 * S, 136 * S, 10 * S);
      ctx.fill();
      if (q.img) ctx.drawImage(q.img, (q.x - 62) * S, (footerTop + 6) * S, 124 * S, 124 * S);
      ctx.fillStyle = "#e3ede7";
      font(700, 16);
      ctx.fillText(q.label, q.x * S, (footerTop + 162) * S);
    });
  }

  // شبكة الأسماء والمناصب (يمين الفوتر)
  const colRightXs = [1134, 938, 742];
  let cy = infoY;
  ctx.textAlign = "right";
  creditRows.forEach(cr => {
    cr.items.forEach((item, ci) => {
      const rx = colRightXs[ci];
      ctx.fillStyle = "#c9dad0";
      font(700, 15.5);
      ctx.fillText(item.role, rx * S, (cy + 10) * S);
      ctx.fillStyle = "#ffffff";
      font(600, 15.5);
      const nLines = item.name.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      nLines.forEach((ln, li) => {
        ctx.fillText(ln, rx * S, (cy + 34 + li * 22) * S);
      });
    });
    cy += cr.h;
  });

  // فاصل رأسي دقيق
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.fillRect(534 * S, infoY * S, 2, (infoH - 12) * S);

  // أرقام الواتساب (الوسط الأيسر)
  ctx.textAlign = "center";
  ctx.fillStyle = "#d5e3da"; font(700, 16);
  ctx.fillText("للتواصل والإستفسار:", 408 * S, (infoY + 12) * S);
  font(600, 14);
  ctx.fillText("(واتساب فقط)", 408 * S, (infoY + 34) * S);

  phones.forEach((ph, pi) => {
    const py = infoY + 66 + pi * 34;
    ctx.save();
    ctx.direction = "ltr"; ctx.textAlign = "center"; ctx.fillStyle = "#ffffff";
    font(700, 23);
    ctx.fillText(ph, 396 * S, py * S);
    ctx.restore();
    drawWhatsAppIcon(486, py, 12);
  });

  // موقع جمع التبرعات وأيقونات التواصل (أقصى اليسار)
  ctx.fillStyle = "#d5e3da"; font(700, 16);
  ctx.fillText("موقع جمع التبرعات:", 176 * S, (infoY + 12) * S);
  ctx.fillStyle = "#ffffff";
  ctx.save(); ctx.direction = "ltr";
  font(700, 24); ctx.fillText("qjstore.org.sa", 176 * S, (infoY + 48) * S);
  font(700, 22); ctx.fillText("khayrocom", 176 * S, (infoY + 82) * S);
  ctx.restore();
  drawSocialIcons(176, infoY + 122);

  ctx.textAlign = "center";
  cv.style.width = Math.min(W, 900) + "px";
}

function draw(rowSlice = rows, startIndex = 1) {
  if (!header.length) return;
  if (currentTheme === "2") drawTheme2(rowSlice, startIndex);
  else drawTheme1(rowSlice, startIndex);
}

// ===== التصدير: PDF (بلا ضغط) وتقسيم لجزأين =====
function base64ToBytes(b64) {
  const bin = atob(b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

function buildPdfFromCanvas() {
  const jpgBytes = base64ToBytes(cv.toDataURL("image/jpeg", 0.95).split(",")[1]);
  const ptW = 595.28, ptH = +(ptW * cv.height / cv.width).toFixed(2);
  const enc = new TextEncoder();
  const chunks = [], offsets = [0];
  let len = 0;
  const push = d => {
    const b = typeof d === "string" ? enc.encode(d) : d;
    chunks.push(b); len += b.length;
  };
  const obj = (n, body) => {
    offsets[n] = len;
    push(`${n} 0 obj\n${body}\nendobj\n`);
  };
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  offsets[4] = len;
  push(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBytes.length} >>\nstream\n`);
  push(jpgBytes);
  push("\nendstream\nendobj\n");
  const stream = `q ${ptW} 0 0 ${ptH} 0 0 cm /Im0 Do Q\n`;
  obj(5, `<< /Length ${stream.length} >>\nstream\n${stream}endstream`);

  const xrefPos = len;
  push("xref\n0 6\n0000000000 65535 f \n");
  for (let i = 1; i <= 5; i++) push(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}

function triggerDownload(href, filename) {
  const a = document.createElement("a");
  a.download = filename; a.href = href; a.click();
}

function setData(table) {
  header = table[0].map(s => s.trim());
  rows = table.slice(1).map(r => { const a = r.slice(0, 7); while (a.length < 7) a.push(""); return a; });
  msg.textContent = "";
  document.fonts.ready.then(() => draw());
}

async function loadSheet() {
  const url = window.SHEET_CSV_URL || new URLSearchParams(location.search).get("csv");
  if (url) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      setData(parseCSV(await res.text()));
      return;
    } catch (e) {
      try {
        const fb = await fetch("courses.csv", { cache: "no-store" });
        if (!fb.ok) throw new Error(fb.status);
        setData(parseCSV(await fb.text()));
        msg.textContent = "تنبيه: تعذّر تحميل رابط الشيت المنشور (" + e.message + ")، تم عرض البيانات المحلية (courses.csv).";
        return;
      } catch (e2) {
        msg.textContent = "تعذّر تحميل الجدول: " + e.message;
        return;
      }
    }
  }
  try {
    const res = await fetch("courses.csv", { cache: "no-store" });
    if (!res.ok) throw new Error(res.status);
    setData(parseCSV(await res.text()));
    msg.textContent = "تنبيه: لم يُضبط رابط الشيت في config.js، يتم استخدام courses.csv التجريبي.";
  } catch (e) { msg.textContent = "تعذّر تحميل الجدول: " + e.message; }
}

document.getElementById("refresh").onclick = loadSheet;
document.getElementById("file").onchange = async e => {
  const f = e.target.files[0]; if (f) setData(parseCSV(await f.text()));
};
document.getElementById("dl").onclick = () => {
  draw();
  triggerDownload(cv.toDataURL("image/png"), currentTheme === "2" ? "جدول_الدورات_تصميم_2.png" : "جدول_الدورات.png");
};
document.getElementById("dl-pdf").onclick = () => {
  draw();
  const blob = buildPdfFromCanvas();
  const url = URL.createObjectURL(blob);
  triggerDownload(url, currentTheme === "2" ? "جدول_الدورات_تصميم_2.pdf" : "جدول_الدورات.pdf");
  setTimeout(() => URL.revokeObjectURL(url), 4000);
};
document.getElementById("dl-split").onclick = () => {
  if (rows.length <= 1) { document.getElementById("dl").click(); return; }
  const mid = Math.ceil(rows.length / 2);
  const base = currentTheme === "2" ? "جدول_الدورات_تصميم_2" : "جدول_الدورات";
  draw(rows.slice(0, mid), 1);
  const url1 = cv.toDataURL("image/png");
  draw(rows.slice(mid), mid + 1);
  const url2 = cv.toDataURL("image/png");
  draw();
  triggerDownload(url1, `${base}_جزء_1.png`);
  setTimeout(() => triggerDownload(url2, `${base}_جزء_2.png`), 250);
};

function loadImg(key, src) {
  return new Promise(res => {
    const i = new Image();
    i.onload = () => { imgs[key] = i; res(); };
    i.onerror = () => res();
    i.src = src;
  });
}

Promise.all([
  loadImg("bg1", "background.png"),
  loadImg("khayrocom", "assets/logo-khayrocom.png"),
  loadImg("crest", "assets/logo-crest.png"),
  loadImg("ncnp", "assets/logo-ncnp.png"),
  loadImg("laptop", "assets/laptop-wash.png"),
  loadImg("qr1", "assets/qr1.png"),
  loadImg("qr2", "assets/qr2.png"),
  loadImg("qr3", "assets/qr3.png"),
  Promise.all([400, 600, 700, 800].map(w => document.fonts.load(`${w} 20px Cairo`, "ا")))
]).then(loadSheet);
