{
  const $ = id => document.getElementById(id);
  const num = id => { const v = parseFloat(String($(id).value).replace(/[^\d.\-]/g, '')); return isNaN(v) ? 0 : v; };
  const usd = (n, cents) => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  const fmtMoney = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const localDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const STATUS_NAMES = { single: 'Single', mfj: 'Married filing jointly', mfs: 'Married filing separately', hoh: 'Head of household' };

  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  // ---------- projection ----------
  let leftManual = false;
  const openCalc = new Set();
  const OTHER_INCOME = [['incInterest', 'Bank interest'], ['incDividends', 'Dividends'], ['incSideWork', 'Side work or freelance'], ['incGains', 'Capital gains'], ['incOther', 'Other income']];
  const otherIncome = () => OTHER_INCOME.map(([id, label]) => [label, num(id)]).filter(([, v]) => v);
  let payDateSet = false, spouseDateSet = false, spouseFreqSet = false, spouseChecksManual = false;

  // Spouse's year, projected from one paystub: same amount every paycheck, counted from their pay date.
  function spouseYear() {
    if ($('status').value !== 'mfj') return { wages: 0, fit: 0, n: 0, per: 0, perFit: 0 };
    if (!spouseDateSet) $('spouseDate').value = $('payDate').value;
    if (!spouseFreqSet) $('spouseFreq').value = $('freq').value;
    const d = $('spouseDate').value ? localDate($('spouseDate').value) : new Date();
    const auto = Tax.paychecksLeft(d, $('spouseFreq').value);
    if (!spouseChecksManual) $('spouseChecks').value = String(auto);
    $('spouseChecksTag').textContent = spouseChecksManual ? 'edited' : 'auto';
    $('spouseChecksHint').innerHTML = spouseChecksManual ? `We count ${auto} from their pay date. <a href="#" id="spouseChecksReset">Use ${auto}</a>` : 'Counted from their pay date. Change it if it\'s wrong.';
    const n = Math.max(0, Math.round(num('spouseChecks')));
    const total = Tax.paychecksInYear(d, $('spouseFreq').value), soFar = Math.max(0, total - n);
    const per = Math.max(0, num('spouseGross') - num('spousePretax')), perFit = num('spouseFitCur');
    const blank = id => $(id).value.trim() === '';
    // Year to date: use what they typed, otherwise estimate it as the same check for every paycheck so far.
    const ytdW = blank('spouseGrossYtd') && blank('spousePretaxYtd') ? per * soFar : Math.max(0, num('spouseGrossYtd') - num('spousePretaxYtd'));
    const ytdF = blank('spouseFitYtd') ? perFit * soFar : num('spouseFitYtd');
    return { wages: ytdW + per * n, fit: ytdF + perFit * n, n, per, perFit, ytdW, ytdF };
  }
  function compute() {
    const pd = $('payDate').value ? localDate($('payDate').value) : new Date();
    const sp = spouseYear();
    const auto = Tax.paychecksLeft(pd, $('freq').value);
    if (!leftManual) $('left').value = String(auto);
    const leftRaw = $('left').value.trim();
    const r = Tax.project({
      year: Tax.yearFor(pd), status: $('status').value, freq: $('freq').value, payDate: pd,
      left: leftRaw === '' ? undefined : Math.round(num('left')),
      ytdWages: Math.max(0, num('grossYtd') - num('pretaxYtd')), ytdFit: num('ytdFit'),
      curWages: Math.max(0, num('grossCur') - num('pretaxCur')), curFit: num('curFit'),
      oneOff: num('oneOff'), futureBonus: num('futureBonus'), kids: num('kids'), otherDeps: num('otherDeps'),
      otherIncome: otherIncome().reduce((t, [, v]) => t + v, 0), itemized: num('itemized'), spouseWages: sp.wages,
      spouseFit: sp.fit, priorTax: num('priorTax'), priorAgi: num('priorAgi'),
    });
    render(r, sp);
    saveInputs();
  }

  function render(r, sp) {
    const owe = r.gap > 0.5, refund = r.gap < -0.5;
    $('headline').innerHTML = owe ? `On track to owe <em>${usd(r.gap)}</em>` : refund ? `On track for a <em>${usd(-r.gap)}</em> refund` : 'Right on target';
    $('subline').textContent = `Tax year ${r.year} · ${STATUS_NAMES[r.status]} · ${r.left} paycheck${r.left === 1 ? '' : 's'} left`;

    // Scale
    const max = Math.max(r.tax, r.withheld, 1) * 1.18;
    const pct = v => Math.min(100, Math.max(0, v / max * 100));
    const safeStart = Math.min(r.safeTarget, Math.max(0, r.tax - 1000));
    $('scale').innerHTML =
      `<div class="track"></div>` +
      `<div class="safe" style="left:${pct(safeStart)}%;right:0"></div>` +
      `<div class="tick" style="left:${pct(r.tax)}%"><span>Your tax ${usd(r.tax)}</span></div>` +
      `<div class="ptr" style="left:${pct(r.withheld)}%"><i></i><span>Withheld ${usd(r.withheld)}</span></div>` +
      `<div class="ticks0">$0</div>`;
    // Keep end labels on screen
    for (const s of $('scale').querySelectorAll('.tick span,.ptr span')) {
      const p = parseFloat(s.parentElement.style.left);
      s.style.transform = p > 80 ? 'translateX(-100%)' : p < 12 ? 'none' : 'translateX(-50%)';
    }

    // Action
    if (r.left === 0) {
      $('actAmt').textContent = owe ? usd(r.gap) : '$0';
      $('actText').textContent = owe ? 'No paychecks left this year to fix it. Pay the IRS directly, or set aside this amount.' : 'No paychecks left this year. Nothing to change.';
      $('actSmall').textContent = '';
    } else if (owe) {
      $('actAmt').textContent = `+${usd(r.perCheck)}`;
      $('actText').textContent = 'per paycheck on W-4 Step 4(c), extra withholding, to break even.';
      $('actSmall').textContent = r.safe
        ? 'You already meet the safe harbor, so you would owe this in April but no penalty.'
        : `Just to avoid the underpayment penalty: +${usd(Math.ceil(r.perCheckSafe))} per paycheck.`;
    } else if (refund) {
      $('actAmt').textContent = `−${usd(-r.perCheck)}`;
      $('actText').textContent = 'per paycheck you could take home instead. Lower W-4 Step 4(c), or add to Step 3 or 4(b).';
      $('actSmall').textContent = 'Keeping a small cushion is reasonable if your pay changes during the year.';
    } else {
      $('actAmt').textContent = '$0';
      $('actText').textContent = 'No W-4 change needed.';
      $('actSmall').textContent = '';
    }
    const autoLeft = Tax.paychecksLeft($('payDate').value ? localDate($('payDate').value) : new Date(), $('freq').value);
    $('leftTag').textContent = leftManual ? 'edited' : 'auto';
    $('leftHint').innerHTML = leftManual ? `We count ${autoLeft} from your pay date. <a href="#" id="leftReset">Use ${autoLeft}</a>` : 'Counted from your pay date. Change it if it\'s wrong.';

    const ln = (a, b, cls) => `<div class="ln ${cls || ''}"><span>${a}</span><span>${b}</span></div>`;
    const more = (k, a, b, lines) =>
      `<details data-k="${k}"${openCalc.has(k) ? ' open' : ''}><summary><span>${a}</span><span>${b}</span></summary><div class="more">${lines.filter(Boolean).join('')}</div></details>`;
    const spouseWages = sp.wages, spouseFit = sp.fit;
    const futureFit = num('futureBonus') * Tax.SUPPLEMENTAL_RATE;
    const rows = [
      more('income', 'Adjusted gross income', usd(r.agi), [
        ln('Your taxable wages <small>Gross pay minus pre-tax deductions, an estimate for the full year. Should match your W-2 Box 1 at year end.</small>', usd(r.wages)),
        spouseWages ? ln(`Spouse's taxable wages <small>${usd(sp.ytdW)} so far, plus ${sp.n} more paycheck${sp.n === 1 ? '' : 's'} at ${usd(sp.per, true)}</small>`, usd(spouseWages))
          : r.status === 'mfj' ? ln("Spouse's taxable wages <small>Not entered yet. Add their paystub under Your household.</small>", usd(0)) : '',
        ...otherIncome().map(([label, v]) => ln(label, usd(v))),
      ]),
      ln(r.usedStd ? 'Standard deduction' : 'Itemized deductions', '−' + usd(r.deduction)),
      ln('Taxable income', usd(r.taxable)),
      more('brackets', 'Tax before credits', usd(r.before), r.brackets.map(b =>
        ln(`${Math.round(b.rate * 100)}% on ${usd(b.amount)} <small>(${usd(b.lo)} to ${b.hi === Infinity ? 'and up' : usd(b.hi)})</small>`, usd(b.tax)))),
      r.credits ? ln('Credits', '−' + usd(r.credits)) : '',
      ln('Your federal income tax', usd(r.tax), 'tot'),
      more('withheld', 'Withholding, projected', usd(r.withheld), [
        ln('Withheld so far this year', usd(num('ytdFit'))),
        ln(`${r.left} more paycheck${r.left === 1 ? '' : 's'} at ${usd(r.regFit, true)}`, usd(r.regFit * r.left)),
        futureFit ? ln('Bonuses or vests still expected, at 22%', usd(futureFit)) : '',
        spouseFit ? ln(`Spouse's withholding <small>${usd(sp.ytdF)} so far, plus ${sp.n} more at ${usd(sp.perFit, true)}</small>`, usd(spouseFit)) : '',
      ]),
      ln('Top bracket', Math.round(r.marginal * 100) + '%'),
    ];
    $('rows').innerHTML = rows.filter(Boolean).join('');
    for (const el of document.querySelectorAll('.spouse')) el.style.display = r.status === 'mfj' ? '' : 'none';
  }

  document.querySelectorAll('input:not([type=file]):not(#hideWords),select').forEach(el => el.addEventListener('input', () => { el.classList.remove('from'); if (el.id === 'left') leftManual = el.value.trim() !== ''; if (el.id === 'payDate') payDateSet = el.value !== ''; if (el.id === 'spouseDate') spouseDateSet = true; if (el.id === 'spouseFreq') spouseFreqSet = true; if (el.id === 'spouseChecks') spouseChecksManual = el.value.trim() !== ''; compute(); }));
  document.querySelectorAll('select').forEach(el => el.addEventListener('change', compute));
  // A date box reads as empty while it's half typed, so only fall back to the pay date once they leave it blank.
  $('spouseDate').addEventListener('change', e => { if (e.target.value === '') { spouseDateSet = false; compute(); } });

  // ---------- upload ----------
  let pages = null, boxes = [], history = [];
  const drop = $('drop'), file = $('file');
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) handle(e.dataTransfer.files[0]); });
  file.addEventListener('change', () => { if (file.files[0]) handle(file.files[0]); });

  function setStatus(msg, err) { const s = $('readStatus'); s.textContent = msg; s.classList.toggle('err', !!err); }

  async function handle(f) {
    $('out').innerHTML = ''; $('saveStatus').textContent = '';
    const isPdf = /pdf/i.test(f.type) || /\.pdf$/i.test(f.name);
    try {
      setStatus('Reading your paystub…');
      if (isPdf) {
        if (!window.pdfjsLib) throw new Error('The PDF reader did not load. Check your connection and reload.');
        pages = await Stub.loadPdf(await f.arrayBuffer());
        fill(Stub.extract(pages));
      } else if (/image\//.test(f.type)) {
        pages = await Stub.loadImage(f);
        setStatus('Images can be blacked out by hand below, but we can only read numbers from PDFs. Type your numbers in.', true);
      } else throw new Error('Please use a PDF, PNG or JPG.');
      redetect();
    } catch (e) {
      console.error(e);
      setStatus(/password/i.test(e.message || e.name) ? 'This PDF is password protected. Open it, print it to a new PDF, and try again.' : (e.message || 'Could not read that file.'), true);
    }
  }

  function fill(found) {
    // Gross and pre-tax come straight off the stub. If it only prints federal taxable pay,
    // back the pre-tax amount out of gross, or enter taxable pay as gross with no deductions.
    const split = (gross, pretax, taxable) => {
      if (taxable != null && taxable.how !== 'derived') {
        return gross ? [gross.v, Math.max(0, round2(gross.v - taxable.v))] : [taxable.v, 0];
      }
      return gross ? [gross.v, pretax?.v ?? 0] : [undefined, undefined];
    };
    const round2 = n => Math.round(n * 100) / 100;
    const [gc, pc] = split(found.grossCur, found.pretaxCur, found.fedTaxableCur);
    const [gy, py] = split(found.grossYtd, found.pretaxYtd, found.fedTaxableYtd);
    const map = {
      payDate: found.payDate && isoLocal(found.payDate.v), freq: found.freq?.v,
      grossCur: gc, pretaxCur: pc, grossYtd: gy, pretaxYtd: py,
      curFit: found.fitCur?.v, ytdFit: found.fitYtd?.v, oneOff: found.bonusCur?.v,
    };
    let got = 0;
    for (const [id, v] of Object.entries(map)) {
      const tag = document.querySelector(`.tag[data-f="${id}"]`);
      if (tag) tag.textContent = '';
      $(id).classList.remove('from');
      if (v == null || v === '') {
        // A new stub replaces the old one: don't keep numbers from a previous file.
        if (id === 'oneOff') $(id).value = '0';
        else if (id === 'pretaxCur' || id === 'pretaxYtd') $(id).value = '0';
        else if (id !== 'freq') $(id).value = '';
        continue;
      }
      $(id).value = typeof v === 'number' ? fmtMoney(v) : v;
      $(id).classList.add('from');
      if (tag) tag.textContent = 'from stub';
      got++;
    }
    leftManual = false;
    if (map.payDate) payDateSet = true;
    const missing = ['grossCur', 'curFit', 'grossYtd', 'ytdFit', 'payDate'].filter(k => map[k] == null);
    const names = { grossCur: 'Gross Pay (Current)', curFit: 'Federal Withholding (Current)', grossYtd: 'Gross Pay (YTD)', ytdFit: 'Federal Withholding (YTD)', payDate: 'pay date' };
    setStatus(missing.length
      ? `Found ${5 - missing.length} of 5 numbers. Couldn't find ${missing.map(k => names[k]).join(', ')}: type ${missing.length > 1 ? 'them' : 'it'} in. Check the orange fields against your stub.`
      : 'Found your numbers. Check the orange fields against your stub.', missing.length > 2);
    const notes = [];
    if (found.fedTaxableCur && found.fedTaxableCur.how !== 'derived' && !found.grossCur)
      notes.push('Your stub lists federal taxable pay but not gross pay, so we entered it as gross pay with no pre-tax deductions. The result is the same.');
    else if (found.pretaxCur || found.pretaxYtd)
      notes.push('We added up the Pre Tax Deductions (401(k), HSA, medical) on your stub. Check the totals.');
    if (found.bonusCur) notes.push(`This check seems to include ${usd(found.bonusCur.v, true)} of bonus or stock pay. We leave it out of future checks.`);
    $('derivedNote').innerHTML = notes.map(n => `<p class="warn"></p>`).join('');
    [...$('derivedNote').children].forEach((p, i) => p.textContent = notes[i]);
    $('sampleNote').style.display = 'none';
    compute();
  }

  // ---------- redaction ----------
  const CATS = { ssn: 'Social Security numbers', account: 'Account and long ID numbers', id: 'Employee and company IDs', name: 'Names', address: 'Addresses', words: 'Your words', manual: 'Boxes you drew' };
  const catOn = Object.fromEntries(Object.keys(CATS).map(k => [k, true]));

  function redetect() {
    if (!pages) return;
    const words = $('hideWords').value.split(',');
    const manual = boxes.map(bs => (bs || []).filter(b => b.cat === 'manual'));
    boxes = Stub.detect(pages, words).map((bs, i) => bs.concat(manual[i] || []));
    for (const bs of boxes) for (const b of bs) b.on = catOn[b.cat];
    history = [];
    buildPages(); drawAll(); chips();
  }
  $('hideWords').addEventListener('input', () => { clearTimeout(redetect.t); redetect.t = setTimeout(redetect, 250); });

  function chips() {
    const counts = {};
    for (const bs of boxes) for (const b of bs) counts[b.cat] = (counts[b.cat] || 0) + 1;
    const c = $('chips');
    c.innerHTML = '';
    for (const k of Object.keys(CATS)) {
      if (!counts[k]) continue;
      const lab = document.createElement('label');
      lab.className = 'chip';
      lab.innerHTML = `<input type="checkbox" ${catOn[k] ? 'checked' : ''}><span></span>`;
      lab.querySelector('span').textContent = `${CATS[k]} (${counts[k]})`;
      lab.querySelector('input').addEventListener('change', e => {
        catOn[k] = e.target.checked;
        for (const bs of boxes) for (const b of bs) if (b.cat === k) b.on = catOn[k];
        drawAll();
      });
      c.appendChild(lab);
    }
    if (!Object.keys(counts).length && pages) c.innerHTML = '<span class="status">Nothing found automatically. Drag across anything you want hidden.</span>';
  }

  let views = [];
  function buildPages() {
    const holder = $('pages');
    holder.innerHTML = '';
    views = pages.map((p, i) => {
      const cv = document.createElement('canvas');
      cv.width = p.canvas.width; cv.height = p.canvas.height;
      cv.setAttribute('aria-label', `Page ${i + 1} preview`);
      holder.appendChild(cv);
      wire(cv, i);
      return cv;
    });
    for (const id of ['save', 'copy']) $(id).disabled = false;
  }

  function drawAll() { views.forEach((cv, i) => draw(cv, i)); $('undo').disabled = !history.length; }
  function draw(cv, i, temp) {
    const g = cv.getContext('2d');
    g.drawImage(pages[i].canvas, 0, 0);
    for (const b of boxes[i]) {
      if (b.on) { g.fillStyle = '#000'; g.fillRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6); }
      else { g.setLineDash([6, 4]); g.lineWidth = 2; g.strokeStyle = '#ff4f00'; g.strokeRect(b.x - 3, b.y - 3, b.w + 6, b.h + 6); g.setLineDash([]); }
    }
    if (temp) { g.fillStyle = 'rgba(255,79,0,.35)'; g.fillRect(temp.x, temp.y, temp.w, temp.h); }
  }

  function wire(cv, i) {
    let start = null, moved = false;
    const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
    const rect = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
    cv.addEventListener('pointerdown', e => { start = pt(e); moved = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!start) return; const p = pt(e); if (Math.hypot(p.x - start.x, p.y - start.y) > 8) moved = true; if (moved) draw(cv, i, rect(start, p)); });
    cv.addEventListener('pointerup', e => {
      if (!start) return;
      const p = pt(e);
      if (moved) {
        const r = rect(start, p);
        if (r.w > 6 && r.h > 6) { const b = { ...r, x: r.x + 3, y: r.y + 3, w: r.w - 6, h: r.h - 6, cat: 'manual', on: true }; boxes[i].push(b); history.push({ add: b, i }); }
      } else {
        const hit = [...boxes[i]].reverse().find(b => p.x >= b.x - 4 && p.x <= b.x + b.w + 4 && p.y >= b.y - 4 && p.y <= b.y + b.h + 4);
        if (hit) { hit.on = !hit.on; history.push({ toggle: hit }); }
      }
      start = null; drawAll(); chips();
    });
  }

  $('undo').addEventListener('click', () => {
    const h = history.pop();
    if (!h) return;
    if (h.add) boxes[h.i] = boxes[h.i].filter(b => b !== h.add);
    if (h.toggle) h.toggle.on = !h.toggle.on;
    drawAll(); chips();
  });

  const toBlob = cv => new Promise(ok => cv.toBlob(ok, 'image/png'));
  function showOut(blob) {
    const url = URL.createObjectURL(blob);
    $('out').innerHTML = '<p class="status">Your blacked-out copy. On a phone, press and hold it to save.</p><img alt="Blacked-out paystub">';
    $('out').querySelector('img').src = url;
  }

  let downloads = null;
  (async () => { try { downloads = await window.claude?.use?.('downloads'); } catch (e) { downloads = null; } })();

  $('save').addEventListener('click', async () => {
    const blob = await toBlob(Stub.flatten(pages, boxes));
    showOut(blob);
    if (!downloads && window.top === window) {
      // Standalone website: a normal browser download works.
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'paystub-blacked-out.png';
      document.body.appendChild(a); a.click(); a.remove();
      $('saveStatus').textContent = 'Saved to your downloads.'; return;
    }
    if (!downloads) { $('saveStatus').textContent = 'Saving files isn\'t available here. Right-click or press and hold the image below to save it.'; return; }
    try { await downloads.save({ filename: 'paystub-blacked-out.png', data: blob }); $('saveStatus').textContent = 'Saved.'; }
    catch (e) { $('saveStatus').textContent = e?.code === 'declined' ? 'Not saved.' : 'Couldn\'t save here. Right-click or press and hold the image below to save it.'; }
  });

  $('copy').addEventListener('click', async () => {
    const blob = await toBlob(Stub.flatten(pages, boxes));
    showOut(blob);
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); $('saveStatus').textContent = 'Copied. Paste it wherever you need it.'; }
    catch (e) { $('saveStatus').textContent = 'Copying images isn\'t allowed here. Right-click or press and hold the image below instead.'; }
  });

  // ---------- remember inputs in this browser ----------
  const STORE = 'willIOwe.inputs.v1';
  const fields = () => [...document.querySelectorAll('input:not([type=file]):not(#hideWords),select')].filter(el => el.id);
  const flagged = { payDate: () => payDateSet, left: () => leftManual, spouseDate: () => spouseDateSet, spouseFreq: () => spouseFreqSet, spouseChecks: () => spouseChecksManual };
  function saveInputs() {
    try {
      const o = {};
      for (const el of fields()) {
        if (flagged[el.id] && !flagged[el.id]()) continue; // still auto-calculated
        o[el.id] = el.value;
      }
      localStorage.setItem(STORE, JSON.stringify(o));
    } catch (e) { /* storage blocked: the page still works */ }
  }
  function restoreInputs() {
    try {
      const o = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!o) return;
      for (const [id, v] of Object.entries(o)) { const el = $(id); if (el && typeof v === 'string') el.value = v; }
      payDateSet = 'payDate' in o; leftManual = 'left' in o; spouseDateSet = 'spouseDate' in o; spouseFreqSet = 'spouseFreq' in o; spouseChecksManual = 'spouseChecks' in o;
      $('sampleNote').style.display = 'none';
    } catch (e) { /* ignore a bad saved value */ }
  }
  document.addEventListener('click', e => {
    if (e.target.id !== 'clearSaved') return;
    e.preventDefault();
    try { localStorage.removeItem(STORE); } catch (err) { /* nothing to clear */ }
    location.reload();
  });

  $('rows').addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.k; if (k) e.target.open ? openCalc.add(k) : openCalc.delete(k); }, true);
  document.addEventListener('click', e => { if (e.target.id === 'leftReset') { e.preventDefault(); leftManual = false; compute(); } if (e.target.id === 'spouseChecksReset') { e.preventDefault(); spouseChecksManual = false; compute(); } });
  $('payDate').value = isoLocal(new Date());
  restoreInputs();
  compute();
}
