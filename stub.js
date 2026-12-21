// Paystub reading and sensitive-info detection. Runs in the browser only.
// Needs pdf.js (window.pdfjsLib). Nothing here sends data anywhere.
(function (root) {
  const SCALE = 2; // render scale for page images

  const MONEY = /\(?-?\$?\s?\d{1,3}(?:,\d{3})*\.\d{2}\)?|\(?-?\$?\s?\d+\.\d{2}\)?/g;
  const MONEY1 = /\d\.\d{2}\b/; // looks like an amount
  const DATE = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b|\b(\d{4})-(\d{2})-(\d{2})\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/gi;
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

  const money = s => {
    const neg = /^\(|-/.test(s.trim());
    const v = parseFloat(s.replace(/[^\d.]/g, ''));
    return isNaN(v) ? null : Math.abs(v) * (neg ? 1 : 1); // deductions often shown negative; we want size
  };

  function parseDate(m) {
    if (m[1]) { let y = +m[3]; if (y < 100) y += 2000; return new Date(y, +m[1] - 1, +m[2]); }
    if (m[4]) return new Date(+m[4], +m[5] - 1, +m[6]);
    if (m[7]) return new Date(+m[9], MONTHS[m[7].slice(0, 3).toLowerCase()], +m[8]);
    return null;
  }
  const datesIn = s => [...s.matchAll(DATE)].map(parseDate).filter(d => d && !isNaN(d));

  // ---------- load ----------
  async function loadPdf(buf) {
    const lib = root.pdfjsLib;
    const doc = await lib.getDocument({ data: buf, isEvalSupported: false }).promise;
    const pages = [];
    for (let n = 1; n <= Math.min(doc.numPages, 6); n++) {
      const page = await doc.getPage(n);
      const vp = page.getViewport({ scale: SCALE });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
      const tc = await page.getTextContent();
      const items = tc.items.filter(it => it.str && it.str.trim()).map(it => {
        const t = lib.Util.transform(vp.transform, it.transform);
        const h = Math.hypot(t[2], t[3]) || 10 * SCALE;
        return { str: it.str, x: t[4], y: t[5] - h, w: Math.max(it.width * SCALE, h * 0.5), h: h * 1.25 };
      });
      pages.push({ canvas, items, lines: toLines(items) });
    }
    return pages;
  }

  async function loadImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url; });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
      canvas.getContext('2d').drawImage(img, 0, 0);
      return [{ canvas, items: [], lines: [] }];
    } finally { URL.revokeObjectURL(url); }
  }

  // Group text items into visual lines, left to right.
  function toLines(items) {
    const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x);
    const lines = [];
    for (const it of sorted) {
      const mid = it.y + it.h / 2;
      let line = lines.find(l => Math.abs(l.mid - mid) < it.h * 0.35);
      if (!line) { line = { mid, items: [] }; lines.push(line); }
      line.items.push(it);
    }
    for (const l of lines) {
      l.items.sort((a, b) => a.x - b.x);
      let text = '';
      for (const it of l.items) { it.at = text.length + (text ? 1 : 0); text += (text ? ' ' : '') + it.str; }
      l.text = text.replace(/\s+/g, ' ');
      l.raw = text;
    }
    return lines.sort((a, b) => a.mid - b.mid);
  }

  // ---------- extraction ----------
  // Numbers that follow a label in the same row, stopping at the next word-ish label.
  function numbersAfter(text, idx) {
    const rest = text.slice(idx);
    const out = [];
    let m; MONEY.lastIndex = 0;
    while ((m = MONEY.exec(rest))) {
      const between = rest.slice(out.length ? out.lastEnd : 0, m.index);
      if (out.length && /[A-Za-z]{3,}/.test(between)) break;
      out.push(money(m[0])); out.lastEnd = m.index + m[0].length;
    }
    return out;
  }

  const FIELDS = [
    { key: 'gross', re: /\b(total gross|gross pay|gross earnings|gross wages|total earnings|gross)\b(?!\s*(ytd|year))/i },
    { key: 'fedTaxable', re: /\b(federal taxable( wages)?|fed(eral)? taxable( wages| gross)?|fit taxable( wages)?|taxable wages\s*-?\s*fed(eral)?)\b/i },
    { key: 'fit', re: /\b(federal income tax|fed(eral)? income tax|fed(eral)? withholding|federal w\/?h|fed w\/?h|fed\s?(it|wh)|fitw|\bfit\b|federal tax)\b/i, not: /taxable|state|medicare|social|oasdi|fica/i },
  ];
  const PRETAX = /\b(401\s?\(?k\)?|403\s?\(?b\)?|457|hsa|fsa|dependent care|medical|dental|vision|health|pre-?tax|sec(tion)?\s?125|commuter|transit|parking)\b/i;
  const NOT_PRETAX = /roth|after-?tax|post-?tax|employer|er match|company/i;
  const BONUS = /\b(bonus|rsu|restricted stock|stock vest|supplemental|commission|award)\b/i;

  function extract(pages) {
    const lines = pages.flatMap(p => p.lines);
    const all = lines.map(l => l.text).join('\n');
    const found = {};
    const put = (k, v, how) => { if (v != null && !(k in found)) found[k] = { v, how }; };

    for (const l of lines) {
      for (const f of FIELDS) {
        const m = l.text.match(f.re);
        if (!m || (f.not && f.not.test(l.text.slice(m.index, m.index + 40)))) continue;
        const nums = numbersAfter(l.text, m.index + m[0].length).filter(n => n != null);
        if (nums.length >= 2) {
          put(f.key + 'Cur', nums[nums.length - 2], 'row');
          put(f.key + 'Ytd', nums[nums.length - 1], 'row');
        } else if (nums.length === 1) {
          put(f.key + 'Cur', nums[0], 'one');
        }
      }
      // explicit year-to-date rows ("YTD Gross 52,000.00")
      let m = l.text.match(/\b(ytd|year[- ]to[- ]date)\s+(gross|total gross|earnings)\b/i);
      if (m) { const n = numbersAfter(l.text, m.index + m[0].length); if (n.length) put('grossYtd', n[n.length - 1], 'row'); }
      m = l.text.match(/\b(ytd|year[- ]to[- ]date)\s+(federal|fed)(\s+income)?(\s+tax|\s+withholding)\b/i);
      if (m) { const n = numbersAfter(l.text, m.index + m[0].length); if (n.length) put('fitYtd', n[n.length - 1], 'row'); }
    }
    // Sentence style: "Your federal taxable wages this period are $3,500.00"
    let m = all.match(/federal taxable wages[^$\d\n]{0,40}\$?\s?([\d,]+\.\d{2})/i);
    if (m) put('fedTaxableCur', money(m[1]), 'sentence');

    // Pre-tax deductions and bonus lines
    let preCur = 0, preYtd = 0, preRows = 0, bonusCur = 0;
    for (const l of lines) {
      const pm = l.text.match(PRETAX);
      if (pm && !NOT_PRETAX.test(l.text) && !/taxable/i.test(l.text)) {
        const n = numbersAfter(l.text, pm.index + pm[0].length);
        if (n.length >= 2) { preCur += n[n.length - 2]; preYtd += n[n.length - 1]; preRows++; }
      }
      const bm = l.text.match(BONUS);
      if (bm) { const n = numbersAfter(l.text, bm.index + bm[0].length); if (n.length >= 2) bonusCur += n[n.length - 2]; }
    }
    if (preRows) { put('pretaxCur', round(preCur), 'sum'); put('pretaxYtd', round(preYtd), 'sum'); }
    if (bonusCur) put('bonusCur', round(bonusCur), 'sum');

    // Dates
    let begin = null, end = null;
    for (const l of lines) {
      if (/\b(pay|check|advice|payment|deposit)\s*date\b/i.test(l.text)) {
        const d = datesIn(l.text.slice(l.text.search(/\b(pay|check|advice|payment|deposit)\s*date\b/i)));
        if (d.length) put('payDate', d[0], 'row');
      }
      const pm = l.text.search(/\b(pay\s*)?period\b/i);
      if (pm >= 0) {
        const tail = l.text.slice(pm);
        const d = datesIn(tail);
        if (/\b(begin|beginning|start|from)\b/i.test(tail.slice(0, 25)) && d.length) begin = begin || d[0];
        else if (/\b(end|ending|through|thru)\b/i.test(tail.slice(0, 25)) && d.length) end = end || d[0];
        else if (d.length >= 2 && !found.period) found.period = { v: [d[0], d[1]], how: 'row' };
      }
    }
    if (!found.period && begin && end) found.period = { v: [begin, end], how: 'row' };
    // Frequency
    const fm = all.match(/\b(bi-?weekly|semi-?monthly|weekly|monthly)\b/i);
    if (fm) put('freq', fm[1].toLowerCase().replace('-', ''), 'text');
    else if (found.period) {
      const days = Math.abs(Math.round((found.period.v[1] - found.period.v[0]) / 86400000)) + 1;
      const f = days <= 8 ? 'weekly' : days <= 14 ? 'biweekly' : days <= 17 ? 'semimonthly' : 'monthly';
      put('freq', f, 'period');
    }
    if (!found.payDate && found.period) put('payDate', found.period.v[1], 'period end');

    // Derived: federal taxable from gross minus pre-tax when the stub doesn't print it
    if (!found.fedTaxableCur && found.grossCur) put('fedTaxableCur', round(found.grossCur.v - (found.pretaxCur?.v || 0)), 'derived');
    if (!found.fedTaxableYtd && found.grossYtd) put('fedTaxableYtd', round(found.grossYtd.v - (found.pretaxYtd?.v || 0)), 'derived');
    return found;
  }
  const round = n => Math.round(n * 100) / 100;

  // ---------- sensitive info ----------
  const RULES = [
    { cat: 'ssn', re: /\b\d{3}[- ]\d{2}[- ]\d{4}\b|\b[xX*•]{3}[- ]?[xX*•]{2}[- ]?\d{4}\b/ },
    { cat: 'account', re: /\b[xX*•]{2,}[- ]?\d{2,}\b|(?<![\d,.])\d{6,}(?![\d,.])/ },
  ];
  const LABELED = [
    { cat: 'ssn', re: /\b(ssn|soc(ial)?\.?\s*sec(urity)?(\s*(no|number|#))?|tin)\b/i },
    { cat: 'account', re: /\b(acc(oun)?t\.?\s*(no|number|#)?|account|routing|aba|transit|iban)\b/i },
    { cat: 'id', re: /\b(emp(loyee)?\.?\s*(id|no|number|#)|file\s*#|file\s*no|badge|clock|associate\s*id|worker\s*id|ein|fein|company\s*code|co\.?\s*code)\b/i },
  ];
  const STREET = /^\s*\d{1,6}\s+([A-Za-z0-9.'-]+\s){0,4}(st|street|ave|avenue|rd|road|blvd|boulevard|dr|drive|ln|lane|way|ct|court|pl|place|pkwy|parkway|ter|terrace|cir|circle|hwy|highway|sq|square)\b\.?/i;
  const POBOX = /\b(p\.?\s?o\.?\s?box|apt|suite|ste|unit)\b\s*#?\s*\w+/i;
  const CITYZIP = /\b[A-Za-z .'-]+,?\s+[A-Z]{2}\s+\d{5}(-\d{4})?\b/;
  const NAME_LABEL = /\b(employee\s*name|employee\s*:|name|pay to( the order of)?|payee|deposited to)\s*:?/i;

  // words: extra strings the viewer asked us to hide (names, employer, etc.)
  function detect(pages, words) {
    const want = (words || []).map(w => w.trim().toLowerCase()).filter(w => w.length >= 2);
    return pages.map(p => {
      const boxes = [];
      const add = (it, cat) => { if (!it._hit) { it._hit = cat; boxes.push({ x: it.x, y: it.y, w: it.w, h: it.h, cat, on: true }); } };
      for (const it of p.items) it._hit = null;
      p.lines.forEach((l, li) => {
        for (const it of l.items) {
          for (const r of RULES) if (r.re.test(it.str)) add(it, r.cat);
          const low = it.str.toLowerCase();
          if (want.some(w => low.includes(w))) add(it, 'words');
        }
        // Labeled values: hide what follows the label on the same row
        for (const lab of LABELED) {
          const m = l.raw.match(lab.re);
          if (!m) continue;
          const end = m.index + m[0].length;
          const after = l.items.filter(it => it.at + it.str.length > end);
          // the item holding the label may also hold the value ("SSN: XXX-XX-1234")
          let taken = 0;
          for (const it of after) {
            if (taken >= 2) break;
            const s = it.at < end ? it.str.slice(end - it.at) : it.str;
            if (/\d/.test(s) && !MONEY1.test(s)) { add(it, lab.cat); taken++; }
            if (/[A-Za-z]{4,}/.test(s) && !/\d/.test(s) && taken) break;
          }
        }
        // Addresses, and the name line right above a street line
        if (STREET.test(l.text) || POBOX.test(l.text)) {
          const streetItems = l.items.filter(it => STREET.test(it.str) || POBOX.test(it.str) || /^\d{1,6}$/.test(it.str.trim()));
          const span = spanOf(streetItems.length ? streetItems : l.items);
          for (const it of l.items) if (overlaps(it, span)) add(it, 'address');
          for (const k of [li - 1, li - 2]) {
            const up = p.lines[k];
            if (!up || /\d/.test(up.text)) continue;
            let hit = false;
            for (const it of up.items) if (overlaps(it, span)) { add(it, 'name'); hit = true; }
            if (hit) break;
          }
          const down = p.lines[li + 1];
          if (down && CITYZIP.test(down.text)) for (const it of down.items) if (overlaps(it, span)) add(it, 'address');
        }
        if (CITYZIP.test(l.text) && /\d{5}/.test(l.text)) for (const it of l.items) if (CITYZIP.test(it.str) || /^\d{5}(-\d{4})?$/.test(it.str.trim())) add(it, 'address');
        const nm = l.raw.match(NAME_LABEL);
        if (nm) {
          const end = nm.index + nm[0].length;
          for (const it of l.items) {
            if (it.at + it.str.length <= end) continue;
            const s = it.at < end ? it.str.slice(end - it.at) : it.str;
            if (/[A-Za-z]{2}/.test(s) && !/\d/.test(s)) { add(it, 'name'); break; }
          }
        }
      });
      return boxes;
    });
  }
  const spanOf = items => ({ x0: Math.min(...items.map(i => i.x)) - 4, x1: Math.max(...items.map(i => i.x + i.w)) + 4 });
  const overlaps = (it, s) => it.x < s.x1 && it.x + it.w > s.x0;

  // Flatten page images with solid boxes into one PNG. Boxes are painted onto pixels,
  // so the hidden text cannot be recovered from the output.
  function flatten(pages, boxesByPage, pad = 3) {
    const w = Math.max(...pages.map(p => p.canvas.width));
    const gap = 24;
    const h = pages.reduce((s, p) => s + p.canvas.height, 0) + gap * (pages.length - 1);
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const g = out.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    let y = 0;
    pages.forEach((p, i) => {
      g.drawImage(p.canvas, 0, y);
      g.fillStyle = '#000';
      for (const b of boxesByPage[i] || []) if (b.on) g.fillRect(b.x - pad, y + b.y - pad, b.w + pad * 2, b.h + pad * 2);
      y += p.canvas.height + gap;
    });
    return out;
  }

  root.Stub = { loadPdf, loadImage, extract, detect, flatten, SCALE };
})(this);
