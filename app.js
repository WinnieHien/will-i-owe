{
  const $ = id => document.getElementById(id);
  // ?layout=stack and ?layout=side are the paycheck-first build. Anything else is today's page.
  const LAYOUT = new URLSearchParams(location.search).get('layout');
  const NEW = LAYOUT === 'stack' || LAYOUT === 'side';
  document.body.dataset.layout = NEW ? LAYOUT : 'current';
  const num = id => { const v = parseFloat(String($(id).value).replace(/[^\d.\-]/g, '')); return isNaN(v) ? 0 : v; };
  const usd = (n, cents) => (n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  const fmtMoney = n => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const localDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const round10 = n => Math.round(n / 10) * 10;
  const round1k = n => Math.round(n / 1000) * 1000;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const FREQS = ['weekly', 'biweekly', 'semimonthly', 'monthly'];
  const FREQ_WORDS = { weekly: 'every week', biweekly: 'every two weeks', semimonthly: 'twice a month', monthly: 'once a month' };
  const FILING_WORDS = { mfs: 'married, filing separately', hoh: 'head of household' };

  if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

  // ---------- state ----------
  // "Set" flags mean the person chose a value, so we stop filling it in for them.
  let leftManual = false, payDateSet = false, freqSet = false, spouseDateSet = false, spouseFreqSet = false, spouseChecksManual = false;
  let fileSet = !NEW, kidsSet = NEW ? '' : 'yes', prevDone = null;
  const askState = {}; // 'no' once someone says an extra doesn't apply to them
  const openCalc = new Set();
  const OTHER_INCOME = [['incInterest', 'Interest from a bank'], ['incDividends', 'Dividends'], ['incSideWork', 'Side work or freelance'], ['incGains', 'Profit from selling stock or crypto'], ['incRent', 'Rent you collect'], ['incOther', 'Other income']];
  const otherIncomeTotal = () => OTHER_INCOME.reduce((t, [id]) => t + num(id), 0);
  const stage = () => $('stage').value;
  function setStage(s) { $('stage').value = s; document.body.dataset.stage = s; }
  function setSource(s) { $('source').value = s; document.body.dataset.source = s; }
  const hideSample = () => { $('sampleNote').style.display = 'none'; };

  // Spouse's year, projected from one paystub: same amount every paycheck, counted from their pay date.
  function spouseYear() {
    if ($('status').value !== 'mfj') return { wages: 0, fit: 0, n: 0, per: 0, perFit: 0, ytdW: 0, ytdF: 0 };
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
    // So far this year: use what they typed, otherwise estimate it as the same check for every paycheck so far.
    const ytdW = blank('spouseGrossYtd') && blank('spousePretaxYtd') ? per * soFar : Math.max(0, num('spouseGrossYtd') - num('spousePretaxYtd'));
    const ytdF = blank('spouseFitYtd') ? perFit * soFar : num('spouseFitYtd');
    return { wages: ytdW + per * n, fit: ytdF + perFit * n, n, per, perFit, ytdW, ytdF };
  }

  // Guess the pay schedule from how many paychecks "so far this year" adds up to.
  function guessFreq(pd) {
    if (freqSet) return;
    const g = num('grossCur'), y = num('grossYtd');
    if (!(g > 0 && y > 0)) return;
    const k = y / g;
    let best = $('freq').value, bestDiff = Infinity;
    for (const f of FREQS) {
      const diff = Math.abs(k - (Tax.paychecksInYear(pd, f) - Tax.paychecksLeft(pd, f)));
      if (diff < bestDiff - 1e-9) { bestDiff = diff; best = f; }
    }
    $('freq').value = best;
  }

  // Gut check: show what the paycheck adds up to in a year, so a wrong pay schedule is easy to spot.
  // "Looks right to me" hides it until the numbers or the schedule change.
  const gutSig = () => [num('grossCur'), num('grossYtd'), $('freq').value, payDateSet ? $('payDate').value : ''].join('|');
  function gutCheck(pd, left) {
    const g = num('grossCur'), y = num('grossYtd'), f = $('freq').value;
    if (!(g > 0) || $('gutOk').value === gutSig()) { $('gut').innerHTML = ''; return; }
    const total = Tax.paychecksInYear(pd, f);
    const regular = Math.max(0, g - num('oneOff'));
    const salary = round1k(regular * total);
    const soFar = round1k(y > 0 ? y + g * left : g * total);
    const how = FREQ_WORDS[f];
    const lead = freqSet ? `Paid ${how} means ${total} paychecks a year.` : y > 0 ? `Looks like you're paid ${how}, which is ${total} paychecks a year.` : `Paid ${how}? That's ${total} paychecks a year.`;
    let msg = `${lead} ${usd(regular, true)} × ${total} is about <b>${usd(salary)} a year</b> before anything comes out. Sound right?`;
    // Total pay differs from salary when pay so far this year includes more than regular paychecks.
    let nudge = '';
    if (y > 0 && Math.abs(soFar - salary) > salary * 0.03) nudge = `Counting your pay so far this year, you're on track for about ${usd(soFar)} in total. That's different from your salary because of things like a bonus, a raise or a new job. We use both.`;
    $('gut').innerHTML = `${msg}<span class="gutbtns"><button type="button" class="ghostbtn" id="gutOkBtn">Looks right to me</button><a href="#" id="gutChange">Change how often</a></span>` + (nudge ? `<small>${nudge}</small>` : '');
  }

  function compute() {
    const pd = $('payDate').value ? localDate($('payDate').value) : new Date();
    guessFreq(pd);
    const sp = spouseYear();
    const auto = Tax.paychecksLeft(pd, $('freq').value);
    if (!leftManual) $('left').value = String(auto);
    const leftRaw = $('left').value.trim();
    const left = leftRaw === '' ? auto : Math.max(0, Math.round(num('left')));
    const base = {
      year: Tax.yearFor(pd), status: $('status').value, freq: $('freq').value, payDate: pd, left,
      ytdWages: Math.max(0, num('grossYtd') - num('pretaxYtd')), ytdFit: num('ytdFit'),
      curWages: Math.max(0, num('grossCur') - num('pretaxCur')), curFit: num('curFit'),
      kids: num('kids'), otherDeps: num('otherDeps'), oneOff: num('oneOff'), spouseWages: sp.wages, spouseFit: sp.fit,
    };
    // A bonus already on the paystub: estimate what was taken out of it by comparing this check to the earlier ones.
    let seen = null;
    if (num('oneOff') > 0 && $('oneOff').classList.contains('from')) {
      const prior = Tax.paychecksInYear(pd, $('freq').value) - left - 1;
      if (prior >= 1) {
        const typical = Math.max(0, (num('ytdFit') - num('curFit')) / prior);
        const r = (num('curFit') - typical) / num('oneOff');
        if (r >= 0.05 && r <= 0.5) seen = Math.round(r * 100) / 100;
      }
    }
    if (seen != null) base.oneOffRate = seen;
    const extras = {
      itemized: num('itemized'),
      futureBonus: num('futureBonus'), priorTax: num('priorTax'), priorAgi: num('priorAgi'),
    };
    const paychecks = Tax.project(base); // Stage 1: your job (and your spouse's) only
    const everything = Tax.project({ ...base, ...extras }); // Stage 2: the full picture
    const without = keys => everything.gap - Tax.project({ ...base, ...extras, ...Object.fromEntries(keys.map(k => [k, 0])) }).gap;
    const effects = { bonus: without(['futureBonus']), deductions: without(['itemized']), kids: without(['kids', 'otherDeps']) };
    // Income outside the paycheck is its own question. It stacks on top of the same year the paycheck answer uses.
    const stacked = stage() === '2' ? { ...base, ...extras } : base;
    const xTotal = otherIncomeTotal();
    const xWith = Tax.project({ ...stacked, otherIncome: xTotal }), xWithout = Tax.project(stacked);
    const need = p => p.safe ? 0 : Math.max(0, p.safeTarget - p.withheld);
    const xinc = {
      total: xTotal, pd, year: xWith.year, left, sideWork: num('incSideWork'), investing: num('incDividends') + num('incGains'),
      rate: xWith.marginal,
      tax: xTotal * xWith.marginal, // a simple estimate: the amount at the top rate
      pay: Math.max(0, xTotal * xWith.marginal - Math.max(0, -xWithout.gap)), // after any paycheck surplus; the paycheck's own shortfall stays in the paycheck answer
      min: Math.max(0, need(xWith) - need(xWithout)), safe: xWith.safe,
    };
    // Is 22% enough for the bonus still coming? We know their top rate, so we can say.
    let bonus = null;
    if (num('futureBonus') > 0) {
      bonus = { short: num('futureBonus') * (everything.marginal - Tax.SUPPLEMENTAL_RATE), top: everything.marginal };
    }
    renderBonus(bonus, seen, pd);
    gutCheck(pd, left);
    render(paychecks, everything, sp, effects, xinc);
    if (NEW) renderNew(paychecks);
    saveInputs();
  }

  const owes = gap => gap >= 5;
  const getsBack = gap => gap <= -5;
  const shortAnswer = gap => owes(gap) ? `owe about ${usd(round10(gap))}` : getsBack(gap) ? `get about ${usd(round10(-gap))} back` : 'right on target';

  // One row of the math. The label is the tax term (the paystub's own where there is one);
  // the plain explanation and any breakdown sit one click deeper.
  const slug = t => String(t).toLowerCase().replace(/[^a-z]+/g, '-');
  function mrow(label, cells, note, lines, cls, tag) {
    const k = slug(label), cs = Array.isArray(cells) ? cells : [cells];
    // Colour says why a line helps or hurts: things that lower what you owe are green, what's left to pay is amber.
    const tone = { 'Federal Withholding': 'good', 'Refund': 'good', 'Balance due': 'owe' }[label];
    cls = [cls, /\bnotone\b/.test(cls || '') ? '' : tone].filter(Boolean).join(' ');
    return `<details class="mrow${cs.length > 1 ? ' c4' : ''}${cls ? ' ' + cls : ''}" data-k="${k}"${openCalc.has(k) ? ' open' : ''}><summary><span>${label}${tag ? ` <small class="on">${tag}</small>` : ''}</span>${cs.map(c => `<span>${/^−/.test(c) ? `<span class="neg">${c}</span>` : c}</span>`).join('')}</summary>` +
      `<div class="more">${note ? `<p class="note">${note}</p>` : ''}${(lines || []).filter(Boolean).join('')}</div></details>`;
  }
  // The math reads as three steps, each ending in its answer: what gets taxed, what that costs, what you've already paid.
  const blk = (cls, title, term, plain, rows) => `<section class="mblk ${cls}"><h4><span>${title}</span><small>${term}</small></h4><p class="bl">${plain}</p>${rows.filter(Boolean).join('')}</section>`;
  const steps = (A, B, C, last, head) => (head || '') +
    blk('g', 'What gets taxed', 'Taxable income', 'Your income, minus what you get to subtract before tax.', A) +
    blk('a', 'What that costs', 'Total tax', 'Your tax bill.', B) +
    blk('b', 'Where that leaves you', last, 'Your tax bill compared with what your paychecks will have paid by year end.', C);
  // Who contributes what: already counted (on your paystubs) versus still coming (our estimate), one row per person.
  function buildup(people, caption, fullTotal, more) {
    const d = v => Math.round(v);
    const rows = people.map(p => ({ ...p, full: p.sofar + p.still }));
    const sum = k => rows.reduce((a, p) => a + p[k], 0);
    const cell = p => `<span>${p.who}</span><span>${usd(p.sofar)}</span><span>${p.still ? usd(p.still) : '–'}${p.n ? `<small>${plural(p.n, 'paycheck')}${p.note ? ' ' + p.note : ''}</small>` : p.note ? `<small>${p.note}</small>` : ''}</span><span>${usd(p.full)}</span>`;
    const tot = rows.length > 1 ? (() => { const so = sum('sofar'), full = fullTotal != null ? fullTotal : sum('full'); return `<span class="tt">Together</span><span class="tt">${usd(so)}</span><span class="tt">${usd(full - so)}</span><span class="tt">${usd(full)}</span>`; })() : '';
    return `<div class="bu"><span class="h"></span><span class="h">So far</span><span class="h">Still coming</span><span class="h">Full year</span>${rows.map(cell).join('')}${tot}</div>${caption ? `<p class="bucap">${caption}</p>` : ''}${more ? `<p class="bucap">${more}</p>` : ''}`;
  }
  const srow = (label, cells) => mrow(label, cells, '', [], 'static sub');
  const totalNote = full => 'Your tax bill for the year.' + (full ? '' : ' What you owe to the IRS from just your job.');
  const STATUS_NAME = { single: 'Single', mfj: 'Married filing jointly', mfs: 'Married filing separately', hoh: 'Head of household' };
  const deductionNote = status => `The amount the IRS lets everyone subtract from income before tax. This amount is for ${STATUS_NAME[status] || 'your filing status'}.`;
  const NOTE = {
    taxable: 'What\'s left to be taxed.',
    tax: 'The tax on your income. Income is taxed in buckets, and each bucket has its own rate.',
    credits: 'Money off your tax itself, for kids and people you support.',
    withholding: 'Taken out of paychecks to pay federal income tax.',
    rate: 'Only your last dollars are taxed at this rate, not all of your pay.',
  };
  const settle = r => owes(r.gap) ? ['Balance due', 'What you\'ll owe in April.'] : getsBack(r.gap) ? ['Refund', 'What comes back to you.'] : ['Difference', 'About what you\'ve paid in.'];

  // Couples: one rounded chain of numbers used by both the split table and the math, so they always agree.
  // Each row is [you, your spouse, together]. Your spouse's cell is the remainder, so rows and columns add up.
  function coupleChain(paychecks, sp, even) {
    const rd = round10;
    const sh = Tax.splitTax(paychecks.year, paychecks.wages, sp.wages, paychecks.tax);
    const alone = sh.aloneYou + sh.aloneSpouse;
    const marriage = alone - paychecks.before; // what being married and filing together saves on the tax itself
    const credit = Math.min(paychecks.credits, paychecks.before);
    const p = sh.payYou;
    // Totals are rounded once and chained, so the household column always adds down.
    const tFinal = rd(paychecks.tax), tCr = -rd(credit), tJoint = tFinal - tCr, tAlone = rd(alone), tSav = tJoint - tAlone;
    // The person with the smaller amounts rounds on their own (a $0 stays $0); the other takes the remainder.
    // Either way every row and every column adds up exactly.
    const youSmall = paychecks.wages <= sp.wages;
    const q = youSmall ? p : 1 - p, aloneSmall = youSmall ? sh.aloneYou : sh.aloneSpouse;
    const a1 = rd(aloneSmall), a2 = rd(-marriage * q), a3 = rd(-credit * q), a4 = a1 + a2, a5 = a4 + a3;
    const tr = (small, t) => youSmall ? [small, t - small, t] : [t - small, small, t];
    const c = { sh, p, shareYou: even ? paychecks.tax / 2 : sh.shareYou,
      alone: tr(a1, tAlone), saving: tr(a2, tSav), joint: tr(a4, tJoint), credit: tr(a3, tCr),
      final: even ? tr(youSmall ? rd(paychecks.tax / 2) : tFinal - rd(paychecks.tax / 2), tFinal) : tr(a5, tFinal) };
    c.slice = [c.saving[0] + c.credit[0], c.saving[1] + c.credit[1], c.saving[2] + c.credit[2]];
    return c;
  }
  // Negative amounts are good news (they lower the tax bill), so show them in green with a real minus sign.
  const money = n => n < 0 ? `<span class="neg">−${usd(-n)}</span>` : usd(n);


  // "Show me the math" for a couple: the same steps as everyone gets, one column each plus the household.
  function coupleMath(paychecks, r, sp, full, extra) {
    const even = $('splitMode').value === 'even';
    const T = Tax.YEARS[paychecks.year], std = T.std.single;
    const c = coupleChain(paychecks, sp, even);
    const yw = paychecks.wages, sw = sp.wages;
    const crow = (label, y, s2, t) => `<div class="crow"><span>${label}</span><span>${y}</span><span>${s2}</span><span>${t}</span></div>`;
    const m3 = a => a.map(money);
    const bracketLines = (rows, who) => rows.map((b, i) =>
      `${who}${i === 0 ? 'The first' : i === rows.length - 1 ? 'The last' : 'The next'} ${usd(b.amount)} at ${Math.round(b.rate * 100)}%`);
    const aloneLines = [];
    for (const [who, wages, col] of [['You: ', yw, 0], ['Your spouse: ', sw, 1]]) {
      const rows = Tax.bracketRows(Math.max(0, wages - std), T.starts.single);
      bracketLines(rows, who).forEach((t, i) => aloneLines.push(crow(t, col === 0 ? usd(rows[i].tax) : '', col === 1 ? usd(rows[i].tax) : '', '')));
    }
    const jointLines = bracketLines(paychecks.brackets, 'As a couple: ').map((t, i) => crow(t, '', '', usd(paychecks.brackets[i].tax)));

    const gapY = c.shareYou - r.withheldYou, gapS = (paychecks.tax - c.shareYou) - sp.fit;
    const outcome = g => Math.abs(g) < 50 ? 'About right' : g > 0 ? `<span class="oc-owe">Owe ${usd(round10(g))}</span>` : `<span class="oc-good">Back ${usd(round10(-g))}</span>`;
    const wy = round10(r.withheldYou), wt = round10(r.withheld);
    const futureFit = full ? num('futureBonus') * Tax.SUPPLEMENTAL_RATE : 0;
    const left = r.left;
    const head = '<div class="crow h"><span></span><span>You</span><span>Your spouse</span><span>Together</span></div>';
    const A = [], B = [], C = [];
    A.push(mrow('Total income', [usd(yw), usd(sw), usd(yw + sw)], `An estimate for the full year, from your Gross Pay minus Pre-tax deductions. Tax year ${r.year}. You: ${usd(Math.max(0, num('grossYtd') - num('pretaxYtd')))} so far${paychecks.left ? `, plus ${plural(paychecks.left, 'more paycheck')} at ${usd(paychecks.regWages, true)}` : ''}. Your spouse: ${usd(sp.ytdW)} so far${sp.n ? `, plus ${plural(sp.n, 'more paycheck')} at ${usd(sp.per, true)}` : ''}.`));
    A.push(mrow('Standard deduction', ['−' + usd(std), '−' + usd(std), '−' + usd(paychecks.deduction)], 'The amount the IRS lets everyone subtract from income before tax. You and your spouse each get the Single amount, and together you get the Married filing jointly amount.'));
    A.push(mrow('Taxable income', [money(yw - std), money(sw - std), usd(paychecks.taxable)], NOTE.taxable + ' A green minus is a standard deduction you don\'t use. It lowers the tax on your partner\'s pay.'));
    if (even) {
      B.push(mrow('Income tax, filing jointly', ['', '', usd(round10(paychecks.before))], 'The tax on your combined taxable income when you file together.'));
      if (paychecks.credits) B.push(mrow('Tax credits', ['', '', '−' + usd(round10(Math.min(paychecks.credits, paychecks.before)))], NOTE.credits));
    } else {
      B.push(mrow('Tax as single filers', m3(c.alone), 'What each of you would owe if you were single. Being married is what saves you the difference below.', aloneLines));
      B.push(mrow('Joint filing savings', m3(c.saving), 'Couples get wider tax brackets, and any standard deduction one of you doesn\'t use goes to the other. Shared by how much each of you earns.', jointLines));
      B.push(mrow('Income tax, filing jointly', m3(c.joint), 'The tax on your combined taxable income when you file together.', [], 'sub'));
      if (paychecks.credits) B.push(mrow('Tax credits', m3(c.credit), NOTE.credits + ' Shared by how much each of you earns.'));
    }
    B.push(mrow(full ? 'Tax on paychecks' : 'Total tax', m3(c.final), full ? 'The tax on your two paychecks.' : totalNote(full), [], full ? 'sub' : 'tot'));
    if (full && Math.abs(extra) >= 5) {
      B.push(mrow('Other income and deductions', ['', '', money(round10(extra))], 'Bonus, stock or big deductions. Shared between you.'));
      B.push(mrow('Total tax', ['', '', usd(round10(r.tax))], totalNote(full), [], 'tot'));
    }
    C.push(srow('Total tax', full ? ['', '', usd(round10(r.tax))] : m3(c.final)));
    C.push(mrow('Federal Withholding', [usd(wy), usd(wt - wy), usd(wt)], NOTE.withholding, [
      crow('Federal Withholding so far this year', usd(round10(num('ytdFit'))), usd(round10(sp.ytdF)), usd(round10(num('ytdFit') + sp.ytdF))),
      left ? crow(`${plural(left, 'more paycheck')} at ${usd(r.regFit, true)}`, usd(round10(r.regFit * left)), '', '') : '',
      sp.n ? crow(`${plural(sp.n, 'more paycheck')} at ${usd(sp.perFit, true)}`, '', usd(round10(sp.perFit * sp.n)), '') : '',
      futureFit ? crow('Bonus or stock still coming, at 22%', usd(round10(futureFit)), '', '') : '',
    ]));
    const [label, lnote] = settle(r);
    C.push(mrow(label, [full ? '' : outcome(gapY), full ? '' : outcome(gapS), `<span class="${owes(r.gap) ? 'oc-owe' : getsBack(r.gap) ? 'oc-good' : ''}">${usd(round10(Math.abs(r.gap)))}</span>`], lnote, [], 'tot notone'));
    return steps(A, B, C, label, head);
  }

  // "Show me the math" for a couple, in household numbers. The per-person split lives in "Each of you".
  function householdMath(paychecks, r, sp, full, extra) {
    const c = coupleChain(paychecks, sp, false);
    const yw = paychecks.wages, sw = sp.wages;
    const ln = (x, y) => `<div class="ln"><span>${x}</span><span>${y}</span></div>`;
    const bl = (rows, who) => rows.map((b, i) =>
      ln(`${who}${i === 0 ? 'The first' : i === rows.length - 1 ? 'The last' : 'The next'} ${usd(b.amount)} at ${Math.round(b.rate * 100)}%`, usd(b.tax)));
    const futureFit = full ? num('futureBonus') * Tax.SUPPLEMENTAL_RATE : 0;
    const left = r.left, wt = round10(r.withheld);
    const A = [], B = [], C = [];
    const youSo = Math.round(Math.max(0, num('grossYtd') - num('pretaxYtd'))), spSo = Math.round(sp.ytdW);
    const incPeople = [
      { who: 'You', sofar: youSo, still: Math.max(0, Math.round(yw) - youSo), n: paychecks.left },
      { who: 'Your spouse', sofar: spSo, still: Math.max(0, Math.round(sw) - spSo), n: sp.n },
    ];
    const incTotal = incPeople.reduce((a, p) => a + p.sofar + p.still, 0);
    A.push(mrow('Total income', usd(incTotal), '', [
      buildup(incPeople, '', null, `An estimate for the full year, from your Gross Pay minus Pre-tax deductions. Tax year ${r.year}.`),
    ]));
    A.push(mrow('Standard deduction', '−' + usd(paychecks.deduction), deductionNote(r.status)));
    A.push(mrow('Taxable income', usd(paychecks.taxable), NOTE.taxable));
    B.push(mrow('Income tax', usd(round10(paychecks.before)), 'The tax on your income. Income is taxed in buckets, and each bucket has its own rate.', bl(paychecks.brackets, ''), '', 'on ' + usd(paychecks.taxable)));
    if (paychecks.credits) B.push(mrow('Tax credits', '−' + usd(round10(Math.min(paychecks.credits, paychecks.before))), NOTE.credits));
    if (full && Math.abs(extra) >= 5) {
      B.push(mrow('Tax on paychecks', usd(c.final[2]), 'The tax on your two paychecks.'));
      B.push(mrow('Other income and deductions', money(round10(extra)), 'Bonus, stock or big deductions.'));
    }
    B.push(mrow('Total tax', usd(full ? round10(r.tax) : c.final[2]), totalNote(full), [], 'tot'));
    C.push(srow('Total tax', usd(full ? round10(r.tax) : c.final[2])));
    const wPeople = [
      { who: 'You', sofar: round10(num('ytdFit')), still: round10(r.regFit * left + futureFit), n: left, note: futureFit ? '+ bonus' : '' },
      { who: 'Your spouse', sofar: round10(sp.ytdF), still: round10(sp.perFit * sp.n), n: sp.n },
    ];
    C.push(mrow('Federal Withholding', usd(wt), NOTE.withholding, [
      buildup(wPeople, futureFit ? 'The bonus or stock still coming is taken out at 22%.' : '', wt),
    ]));
    const [label, lnote] = settle(r);
    C.push(mrow(label, usd(round10(Math.abs(r.gap))), lnote, [], 'tot'));
    return steps(A, B, C, label);
  }

  // One plain sentence on why extra income lands at your top rate: your pay already used up the lower ones.
  const pctList = a => a.length === 1 ? `${a[0]}%` : a.length === 2 ? `${a[0]}% and ${a[1]}%` : `${a.slice(0, -1).map(r => r + '%').join(', ')}, and ${a[a.length - 1]}%`;
  function rateStory(rate, what) {
    const i = Math.max(0, Tax.RATES.findIndex(r => Math.abs(r - rate) < 1e-9));
    const top = Math.round(Tax.RATES[i] * 100), lower = Tax.RATES.slice(0, i).map(r => Math.round(r * 100));
    const last = i === Tax.RATES.length - 1;
    const tail = last ? '' : `, until that rate fills up${lower.length ? ' too' : ''}`;
    const used = lower.length ? ` Your pay has already used up the ${pctList(lower)} ${lower.length > 1 ? 'rates' : 'rate'}, which means you got ${lower.length > 1 ? 'their' : 'its'} full benefit.` : '';
    return `<b>Your top tax bracket is ${top}%${lower.length ? '' : ', the lowest'}.</b>${used} ${what} is taxed at ${top}%: ${top} cents of every dollar${tail}.`;
  }

  function renderBonus(b, seen, pd) {
    $('bonusSeen').textContent = seen == null ? '' : `On your ${pd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} paycheck, about ${Math.round(seen * 100)}% was taken out of your bonus.`;
    const el = $('bonusCheck');
    el.style.display = b ? '' : 'none';
    if (!b) return;
    const top = Math.round(b.top * 100), flat = Math.round(Tax.SUPPLEMENTAL_RATE * 100);
    if (b.short >= 25) {
      el.innerHTML = `<div style="font-weight:500">Your employer takes out about ${flat}%, so plan on roughly ${usd(round10(b.short))} more in April.</div>
        <p style="margin:6px 0 0">${rateStory(b.top, 'This bonus')}</p>
        <p style="margin:6px 0 0">Asking your employer to take out ${top}% on it would cover it, if they let you.</p>
        <details><summary>Other ways to cover it</summary><p style="margin:6px 0 0">A bit extra on each paycheck works, on step 4(c) of your W-4. So does a quarterly payment to the IRS later. Any of these is an easy fix.</p></details>`;
    } else el.textContent = b.short <= -25
      ? `👍 ${flat}% is more than enough. Your top rate is ${top}%, so a little of this comes back to you as a refund.`
      : `👍 ${flat}% is about right for this bonus. Your top rate is ${top}%.`;
  }

  // Income outside the paycheck: one plain estimate, with the how and when to pay behind a fold.
  const longDate = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  let xFold = false;
  function renderExtra(x) {
    const out = $('xout');
    if (!(x.total > 0)) { out.innerHTML = '<p class="hint" style="font-size:15px">Add anything above to see roughly what you\'ll owe on it.</p>'; return; }
    const today = new Date(x.pd.getFullYear(), x.pd.getMonth(), x.pd.getDate());
    const dates = Tax.estimatedDueDates(x.year).filter(d => d >= today);
    const k = dates.length, owe = round10(x.pay);
    const parts = [];
    parts.push(`<div class="xbig">You'll owe roughly <em>${usd(round10(x.tax))}</em> in taxes on this.</div>`);
    parts.push(`<p>${rateStory(x.rate, 'This income')}</p>`);
    if (x.sideWork > 0) parts.push('<p class="warn">Side work also owes self-employment tax, roughly 14% of what you net. It isn\'t in these numbers yet.</p>');
    const fold = [];
    if (x.pay < 5) {
      fold.push('<p>Your paychecks already take out enough to cover this, so there\'s nothing to send the IRS on top.</p>');
    } else if (!k) {
      fold.push(`<p>If you do nothing, you'd owe about ${usd(owe)} more in April.</p>`);
    } else {
      fold.push(x.safe
        ? `<p>If you do nothing, you'd owe about ${usd(owe)} more in April. That's small enough that you likely won't get a penalty. To skip the surprise bill, pay as you go:</p>`
        : `<p>If you do nothing, you'd owe about ${usd(owe)} more in April, and likely a penalty. Pay it in ${k === 1 ? 'one payment' : k + ' payments'} instead:</p>`);
      fold.push(`<div class="xsched">${dates.map(d => `<span>${longDate(d)}</span><b>${usd(Math.ceil(x.pay / k))}</b>`).join('')}</div>`);
      if (!x.safe && x.min >= 5 && x.min < x.pay - 5) fold.push(`<p class="meta">To just avoid a penalty, about ${usd(Math.ceil(x.min / k))} per payment is enough.</p>`);
      fold.push('<p class="meta">Pay at <a href="https://www.irs.gov/payments" target="_blank" rel="noopener noreferrer">irs.gov/payments</a> and choose "Estimated tax". If the 15th falls on a weekend or holiday, it\'s due the next business day.</p>');
      if (x.left > 0) fold.push(`<p class="meta">Prefer not to make payments? Have about ${usd(Math.ceil(x.pay / x.left))} more taken out of each of your ${plural(x.left, 'paycheck')} instead, on step 4(c) of your W-4. The IRS treats tax taken out of paychecks as if it were paid evenly all year, so this works even late in the year.</p>`);
    }
    if (x.investing > 0) fold.push('<p class="meta">Dividends from stocks you\'ve held a while and profit on things you owned over a year are often taxed lower, so the estimate may run a little high.</p>');
    parts.push(`<details id="xFold"${xFold ? ' open' : ''}><summary>When and how to pay it</summary>${fold.join('')}</details>`);
    out.innerHTML = parts.join('');
  }
  $('xout').addEventListener('toggle', e => { if (e.target.id === 'xFold') xFold = e.target.open; }, true);

  function render(paychecks, everything, sp, effects, xinc) {
    const full = stage() === '2';
    const r = full ? everything : paychecks;
    const together = r.status === 'mfj';
    const amt = round10(Math.abs(r.gap)), owe = owes(r.gap), back = getsBack(r.gap);

    // Answer
    $('answerLabel').textContent = full ? 'With everything you added' : together ? 'Based on both of your paychecks' : 'Based on your paychecks alone';
    $('headline').innerHTML = owe ? `You'll likely owe about <em class="owe">${usd(amt)}</em> in April.`
      : back ? `No, you're on track. You'll likely get about <em class="back">${usd(amt)}</em> back.`
      : 'You\'re right on target. You won\'t owe much, if anything.';
    const what = full ? 'the tax needed to cover your income for the year' : 'the tax needed to cover your work income for the year';
    $('why').textContent = owe ? `Your paychecks will take out about ${usd(amt)} less than ${what}.`
      : back ? `Your paychecks will take out about ${usd(amt)} more than ${what}. The extra comes back to you as a refund.`
      : `Your paychecks will take out about the same as ${what}.`;
    const extra = everything.gap - paychecks.gap;
    // Only worth saying when the rest of the picture actually changes the answer.
    $('compare').textContent = Math.abs(extra) >= 5
      ? `From your paychecks alone, you'd ${shortAnswer(paychecks.gap)}. Everything else ${extra > 0 ? 'adds' : 'takes off'} about ${usd(round10(Math.abs(extra)))}.` : '';
    $('compare').style.display = $('compare').textContent ? '' : 'none';

    // Want to fix it?
    // From October on there are too few paychecks left to fix a bill that way. A quarterly payment to the IRS is the realistic fix.
    const pdate = $('payDate').value ? localDate($('payDate').value) : new Date();
    const late = pdate.getMonth() >= 9;
    let a = '', text, small = '';
    if (owe && late) {
      text = `Recommended: make a one-time payment to the IRS of about ${usd(amt)} to break even.`;
      small = `Pay online at IRS Direct Pay and choose "Estimated Tax" for tax year ${r.year}.`;
    } else if (r.left === 0) {
      text = owe ? `There are no paychecks left this year to fix it. Set aside about ${usd(amt)} for April.` : 'There are no paychecks left this year, so there\'s nothing to change.';
    } else if (owe) {
      const pc = Math.ceil(r.perCheck);
      a = `+${usd(pc)} per paycheck`;
      text = `Fill out a new W-4 so about ${usd(pc)} more is taken out of each paycheck, and you'll break even.`;
      small = `Give your employer a new W-4, the form you filled out when you started. Add ${usd(pc)} to step 4(c), "Extra withholding". ` +
        (r.safe ? 'Even if you don\'t, you likely won\'t get a penalty, just the bill.' : `To just avoid a penalty, about ${usd(Math.ceil(r.perCheckSafe))} more per paycheck is enough.`);
    } else if (back) {
      const pc = Math.floor(-r.perCheck);
      a = `${usd(pc)} more per paycheck`;
      text = `You could take home about ${usd(pc)} more each paycheck instead of waiting for a refund.`;
      small = 'Lower step 4(c) on your W-4, the form you gave your employer. Keeping a little extra is fine if your pay might change.';
    } else text = 'Nothing to change.';
    $('fixBox').style.display = owe || back ? '' : 'none';
    $('fixBtn').textContent = owe ? 'Fix it' : 'Get more in each paycheck';
    $('actAmt').textContent = a; $('actText').textContent = text; $('actSmall').textContent = small;
    $('mathTitle').textContent = owe || back ? `How did you get ${usd(amt)}?` : 'How did you get this?';
    $('mathSub').textContent = together ? 'Your household\'s tax, step by step' : 'Your tax, step by step';
    $('coverTitle').textContent = owe ? 'Whose paycheck is short?' : back ? 'Whose paychecks are ahead?' : 'Who\'s covering what?';

    // Each of you: the paychecks' tax, split between the two of you
    $('coverBox').style.display = together ? '' : 'none';
    if (together) {
      const even = $('splitMode').value === 'even';
      const yw = paychecks.wages, sw = sp.wages, tot = yw + sw;
      const c = coupleChain(paychecks, sp, even), sh = coupleChain(paychecks, sp, false).sh;
      const shareY = c.shareYou, shareS = paychecks.tax - shareY;
      const takenY = paychecks.withheldYou, takenS = sp.fit;
      const gapY = shareY - takenY, gapS = shareS - takenS;
      const state = g => Math.abs(g) < 50 ? 'About right' : g > 0 ? `${usd(round10(g))} short` : `${usd(round10(-g))} ahead`;
      const pct = f => `${Math.round(f * 100)}%`;
      const row = (k, y, s, t, cls) => `<div class="k ${cls || ''}">${k}</div><div class="${cls || ''}">${y}</div><div class="${cls || ''}">${s}</div><div class="${cls || ''}">${t === undefined ? '' : t}</div>`;
      const amounts = (k, a) => row(k, money(a[0]), money(a[1]), money(a[2]));
      const head = `<div></div><div class="h">You</div><div class="h">Your spouse</div><div class="h">Together</div>`;
      // When splitting evenly, let the numbers show who is stretched: anyone left "short" stands out.
      const cell = g => `<div class="res${even && g > 50 ? ' short' : ''}">${state(g)}</div>`;
      $('splitTitle').textContent = even ? 'We split your tax evenly between you.' : 'We split your tax by what each of you earns.';
      $('splitGrid').innerHTML = head + amounts('Share of the tax', c.final) +
        row('Federal Withholding', usd(round10(takenY)), usd(round10(takenS)), usd(round10(takenY + takenS))) +
        `<div class="k res">Where that leaves you</div>${cell(gapY)}${cell(gapS)}${cell(gapY + gapS)}`;
      const extraNote = full && Math.abs(extra) >= 5 ? `The rest of your full picture ${extra > 0 ? 'adds' : 'takes off'} about ${usd(round10(Math.abs(extra)))}. That part is shared between you.` : '';
      const negNote = !even && (round10(shareY) < 0 || round10(shareS) < 0) ? 'A green minus means that person lowers the household\'s tax by more than they\'d owe on their own.' : '';
      $('splitShared').textContent = [negNote, extraNote].filter(Boolean).join(' ');
      const lowerIsSpouse = sw < yw, close = Math.abs(yw - sw) < 0.1 * Math.max(yw, sw, 1);
      const note = close ? 'You earn about the same, so this comes out close to splitting by pay.'
        : `Even looks simple, but ${lowerIsSpouse ? 'your spouse would' : 'you would'} cover as much as ${lowerIsSpouse ? 'you' : 'your spouse'} on much less pay. That's why we split by pay.`;
      document.querySelectorAll('.evennote').forEach(el => { el.hidden = !even; el.textContent = note; });
      document.querySelectorAll('[data-split]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.split === (even ? 'even' : 'pay'))));
      $('eachRows').innerHTML = coupleMath(paychecks, r, sp, full, extra);
    }

    // How you file
    const st = $('status').value;
    $('fileSolo').setAttribute('aria-pressed', String(fileSet && st === 'single'));
    $('fileJoint').setAttribute('aria-pressed', String(fileSet && st === 'mfj'));
    $('fileOther').textContent = fileSet && FILING_WORDS[st] ? `Filing as ${FILING_WORDS[st]}.` : '';
    for (const el of document.querySelectorAll('.spouse')) el.style.display = together ? '' : 'none';

    // Paychecks left
    const autoLeft = Tax.paychecksLeft($('payDate').value ? localDate($('payDate').value) : new Date(), $('freq').value);
    $('leftTag').textContent = leftManual ? 'edited' : 'auto';
    $('leftHint').innerHTML = leftManual ? `We count ${autoLeft} from your pay date. <a href="#" id="leftReset">Use ${autoLeft}</a>` : 'Counted from your pay date. Change it if it\'s wrong.';

    // Stage 2 effects
    const badge = (id, d, has) => {
      const el = $(id);
      el.textContent = !has ? 'Not added' : Math.abs(d) < 5 ? 'No change' : d > 0 ? `Adds ${usd(round10(d))}` : `Saves ${usd(round10(-d))}`;
      el.classList.toggle('on', !!has);
    };
    badge('b-bonus', effects.bonus, num('futureBonus') || num('oneOff'));
    renderExtra(xinc);
    $('b-xinc').textContent = !xinc.total ? 'Not added' : xinc.tax < 5 ? 'No change' : `Adds ${usd(round10(xinc.tax))}`;
    $('b-xinc').classList.toggle('on', xinc.total > 0);
    const otherSrc = num('incSideWork') + num('incRent') + num('incOther');
    $('b-moreinc').textContent = otherSrc > 0 ? `${usd(otherSrc)} added` : 'Not added';
    $('b-moreinc').classList.toggle('on', otherSrc > 0);
    badge('b-deductions', effects.deductions, num('itemized'));
    if (NEW) {
      badge('b-kids', effects.kids, num('kids') + num('otherDeps'));
      if (kidsSet === 'none') { $('b-kids').textContent = "Doesn't apply"; $('b-kids').classList.add('on'); }
    }
    const prior = num('priorTax') > 0;
    $('b-penalty').textContent = prior ? (everything.safe ? 'No penalty' : 'Penalty possible') : 'Not added';
    $('b-penalty').classList.toggle('on', prior);
    if (NEW) for (const [k, id, has] of [['bonus', 'b-bonus', num('futureBonus') > 0], ['xinc', 'b-xinc', xinc.total > 0], ['ded', 'b-deductions', num('itemized') > 0], ['pen', 'b-penalty', prior]]) {
      if (askState[k] === 'no' && !has) { $(id).textContent = "Doesn't apply"; $(id).classList.add('on'); }
    }
    $('penaltyNote').textContent = !prior ? 'Add last year\'s numbers to check.'
      : everything.safe ? 'Enough is coming out of your paychecks to avoid a penalty, even if you owe a little.'
      : late ? `To avoid a penalty, pay the IRS about ${usd(Math.ceil(Math.max(0, everything.safeTarget - everything.withheld)))} as a quarterly estimated tax payment by January 15.`
      : everything.left > 0 ? `To avoid a penalty, have about ${usd(Math.ceil(everything.perCheckSafe))} more taken out of each paycheck.`
      : 'There are no paychecks left. Paying the IRS by January 15 can still lower a penalty.';
    $('dedHint').textContent = `Only helps if the total is more than ${usd(Tax.YEARS[everything.year].std[everything.status])}, the amount everyone gets tax free.`;

    // What if I earn more? The top rate, as the answer to that question.
    const top = Math.round(r.marginal * 100);
    $('moreBody').innerHTML = `<div class="rateline"><span>Marginal tax rate</span><b>${top}%</b></div><p>Your last dollars are taxed at ${top}%, so an extra $1,000 of income adds about ${usd(Math.round(r.marginal * 1000))} in tax. The rest of your pay isn't taxed at this rate.</p>`;

    // Show me the math
    if (together) { $('rows').innerHTML = householdMath(paychecks, r, sp, full, extra); return; }
    const ln = (x, y) => `<div class="ln"><span>${x}</span><span>${y}</span></div>`;
    const futureFit = full ? num('futureBonus') * Tax.SUPPLEMENTAL_RATE : 0;
    const last = r.brackets.length - 1;
    const [settleLabel, settleNote] = settle(r);
    const A = [
      mrow('Total income', usd(r.agi), '', [
        buildup([{ who: 'You', sofar: Math.round(Math.max(0, num('grossYtd') - num('pretaxYtd'))), still: Math.max(0, Math.round(r.wages) - Math.round(Math.max(0, num('grossYtd') - num('pretaxYtd')))), n: r.left }],
          'It should match box 1 of your W-2 next January.' + (Math.abs(r.agi - r.wages) >= 5 ? ` Other income and deductions of ${money(round10(r.agi - r.wages))} are included in the total.` : ''), null, `An estimate for the full year, from your Gross Pay minus Pre-tax deductions. Tax year ${r.year}.`),
      ]),
      mrow(r.usedStd ? 'Standard deduction' : 'Itemized deductions', '−' + usd(r.deduction), r.usedStd ? deductionNote(r.status) : 'Your big deductions, used instead of the standard deduction.'),
      mrow('Taxable income', usd(r.taxable), NOTE.taxable, [], 'sub'),
    ];
    const B = [
      mrow('Income tax', usd(r.before), NOTE.tax, r.brackets.map((b, i) =>
        ln(`${i === 0 ? 'The first' : i === last ? 'The last' : 'The next'} ${usd(b.amount)} is taxed at ${Math.round(b.rate * 100)}%`, usd(b.tax))), '', 'on ' + usd(r.taxable)),
      r.credits ? mrow('Tax credits', '−' + usd(r.credits), NOTE.credits) : '',
      mrow('Total tax', usd(r.tax), totalNote(full), [], 'tot'),
    ];
    const C = [
      srow('Total tax', usd(r.tax)),
      mrow('Federal Withholding', usd(r.withheld), NOTE.withholding, [
        buildup([{ who: 'You', sofar: round10(num('ytdFit')), still: round10(r.regFit * r.left + futureFit), n: r.left, note: futureFit ? '+ bonus' : '' }],
          futureFit ? 'The bonus or stock still coming is taken out at 22%.' : ''),
      ]),
      mrow(settleLabel, usd(Math.abs(r.gap)), settleNote, [], 'tot'),
    ];
    $('rows').innerHTML = steps(A, B, C, settleLabel);
  }

  document.querySelectorAll('input:not([type=file]):not(#hideWords),select').forEach(el => el.addEventListener('input', () => {
    el.classList.remove('from');
    hideSample();
    if (el.id === 'left') leftManual = el.value.trim() !== '';
    if (el.id === 'payDate') payDateSet = el.value !== '';
    if (el.id === 'status') fileSet = true;
    if ((el.id === 'kids' || el.id === 'otherDeps') && NEW && num('kids') + num('otherDeps') > 0) kidsSet = 'yes';
    if (el.id === 'freq') freqSet = true;
    if (el.id === 'spouseDate') spouseDateSet = true;
    if (el.id === 'spouseFreq') spouseFreqSet = true;
    if (el.id === 'spouseChecks') spouseChecksManual = el.value.trim() !== '';
    compute();
  }));
  document.querySelectorAll('select').forEach(el => el.addEventListener('change', compute));
  // A date box reads as empty while it's half typed, so only fall back to the pay date once they leave it blank.
  $('spouseDate').addEventListener('change', e => { if (e.target.value === '') { spouseDateSet = false; compute(); } });

  // ---------- upload ----------
  let pages = null, boxes = [], history = [];
  const drop = $('drop'), file = $('file');
  const soon = () => drop.classList.contains('soon');
  drop.addEventListener('dragover', e => { e.preventDefault(); if (!soon()) drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); if (!soon() && e.dataTransfer.files[0]) handle(e.dataTransfer.files[0]); });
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
    for (const [id, v] of Object.entries(map)) {
      const tag = document.querySelector(`.tag[data-f="${id}"]`);
      if (tag) tag.textContent = '';
      $(id).classList.remove('from');
      if (v == null || v === '') {
        // A new stub replaces the old one: don't keep numbers from a previous file.
        if (id === 'oneOff' || id === 'pretaxCur' || id === 'pretaxYtd') $(id).value = '0';
        else if (id !== 'freq') $(id).value = '';
        continue;
      }
      $(id).value = typeof v === 'number' ? fmtMoney(v) : v;
      $(id).classList.add('from');
      if (tag) tag.textContent = 'from your paystub';
    }
    leftManual = false;
    if (map.payDate) payDateSet = true;
    if (map.freq) freqSet = true;
    const missing = ['grossCur', 'curFit', 'grossYtd', 'ytdFit', 'payDate'].filter(k => map[k] == null);
    const names = { grossCur: 'Gross Pay for this paycheck', curFit: 'Federal Withholding for this paycheck', grossYtd: 'Gross Pay so far this year', ytdFit: 'Federal Withholding so far this year', payDate: 'your pay date' };
    setStatus(missing.length
      ? `Here's what we read from your paystub. We couldn't find ${missing.map(k => names[k]).join(', ')}, so please type ${missing.length > 1 ? 'them' : 'it'} in. Check the numbers outlined in orange against your stub.`
      : 'Here\'s what we read from your paystub. Check the numbers outlined in orange against your stub.', missing.length > 2);
    const notes = [];
    if (found.fedTaxableCur && found.fedTaxableCur.how !== 'derived' && !found.grossCur)
      notes.push('Your stub shows your taxed pay but not your total pay, so we entered the taxed pay with no Pre-tax deductions. The answer comes out the same.');
    else if (found.pretaxCur || found.pretaxYtd)
      notes.push('We added up the Pre-tax deductions on your stub, like 401(k) and health insurance. Check the totals.');
    if (found.bonusCur) notes.push(`This paycheck seems to include ${usd(found.bonusCur.v, true)} of bonus or stock. We leave it out of your future paychecks.`);
    $('derivedNote').innerHTML = notes.map(() => '<p class="warn"></p>').join('');
    [...$('derivedNote').children].forEach((p, i) => p.textContent = notes[i]);
    hideSample();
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
  const STORE = NEW ? 'willIOwe.inputs.v2' : 'willIOwe.inputs.v1';
  const fields = () => [...document.querySelectorAll('input:not([type=file]):not(#hideWords),select')].filter(el => el.id);
  const flagged = { payDate: () => payDateSet, freq: () => freqSet, left: () => leftManual, spouseDate: () => spouseDateSet, spouseFreq: () => spouseFreqSet, spouseChecks: () => spouseChecksManual };
  function saveInputs() {
    try {
      const o = {};
      for (const el of fields()) {
        if (flagged[el.id] && !flagged[el.id]()) continue; // still filled in for them
        o[el.id] = el.value;
      }
      if (NEW) o._p = JSON.stringify({ fileSet, kidsSet, askState });
      localStorage.setItem(STORE, JSON.stringify(o));
    } catch (e) { /* storage blocked: the page still works */ }
  }
  function restoreInputs() {
    try {
      const o = JSON.parse(localStorage.getItem(STORE) || 'null');
      if (!o) return;
      for (const [id, v] of Object.entries(o)) { const el = $(id); if (el && typeof v === 'string') el.value = v; }
      payDateSet = 'payDate' in o; freqSet = 'freq' in o; leftManual = 'left' in o;
      if (NEW) {
        if (o._p) { const q = JSON.parse(o._p); fileSet = !!q.fileSet; kidsSet = q.kidsSet || ''; Object.assign(askState, q.askState || {}); }
        else { fileSet = true; kidsSet = num('kids') + num('otherDeps') > 0 ? 'yes' : 'none'; }
      }
      spouseDateSet = 'spouseDate' in o; spouseFreqSet = 'spouseFreq' in o; spouseChecksManual = 'spouseChecks' in o;
      // Saved by an older version, before the start step existed: go straight to the answer.
      if (!o.stage || o.stage === 'start') { if (!o.stage) { $('stage').value = '1'; $('source').value = 'manual'; } }
      hideSample();
    } catch (e) { /* ignore a bad saved value */ }
  }

  // ---------- steps and buttons ----------
  const on = (id, fn) => $(id).addEventListener('click', e => { e.preventDefault(); fn(e); });
  const begin = st => { if (!$('source').value) setSource('paystub'); setStage(st); compute(); window.scrollTo({ top: 0 }); };
  on('startQuick', () => begin('1'));
  on('startFull', () => begin('2'));
  if (!NEW) on('toStage2', () => { setStage('2'); compute(); $('stage2').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  if (!NEW) on('toStage1', () => { setStage('1'); compute(); });
  if (!NEW) on('startOver', () => { setStage('start'); setSource(''); compute(); window.scrollTo({ top: 0 }); });
  on('fileSolo', () => { $('status').value = 'single'; fileSet = true; hideSample(); compute(); });
  on('fileJoint', () => { $('status').value = 'mfj'; fileSet = true; hideSample(); compute(); });
  document.querySelectorAll('[data-split]').forEach(b => b.addEventListener('click', () => { $('splitMode').value = b.dataset.split; compute(); }));
  // Show me the math: one button opens the panel; Together is the default view.
  const toggle = (btn, panel) => { const open = $(panel).hidden; $(panel).hidden = !open; $(btn).setAttribute('aria-expanded', String(open)); };
  on('mathBtn', () => toggle('mathBtn', 'mathPanel'));
  on('coverBtn', () => toggle('coverBtn', 'coverPanel'));
  on('fixBtn', () => toggle('fixBtn', 'fixPanel'));
  on('moreBtn', () => toggle('moreBtn', 'morePanel'));
  on('fullBtn', () => toggle('fullBtn', 'fullPanel'));
  // Wipe everything: put every field back to its starting value, forget the saved copy, and reload so
  // nothing from a paystub or earlier answers is left in memory. Reset first because browsers can
  // restore typed values across a reload.
  function clearData() {
    if (!confirm('Clear everything you entered and any paystub you added? This can\'t be undone.')) return;
    for (const el of fields()) {
      if (el.tagName === 'SELECT') { for (const o of el.options) o.selected = o.defaultSelected; }
      else el.value = el.defaultValue;
    }
    try { localStorage.removeItem(STORE); } catch (err) { /* nothing to clear */ }
    location.reload();
  }
  on('clearData', clearData);

  for (const id of ['rows', 'eachRows']) $(id).addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.k; if (k) e.target.open ? openCalc.add(k) : openCalc.delete(k); }, true);
  document.addEventListener('click', e => {
    if (e.target.id === 'leftReset') { e.preventDefault(); leftManual = false; compute(); }
    if (e.target.id === 'spouseChecksReset') { e.preventDefault(); spouseChecksManual = false; compute(); }
    if (e.target.id === 'gutChange') { e.preventDefault(); for (const id of ['payDate', 'freq']) $(id).classList.add('hl'); $('freq').focus(); }
    if (e.target.id === 'gutOkBtn') { e.preventDefault(); $('gutOk').value = gutSig(); clearHl(); compute(); }
  });

  const clearHl = () => { for (const id of ['payDate', 'freq']) $(id).classList.remove('hl'); };
  for (const id of ['payDate', 'freq']) $(id).addEventListener('change', clearHl);
  $('payDate').value = isoLocal(new Date());
  if (NEW) {
    // The key fields start empty; the sample numbers show as light placeholders instead.
    for (const id of ['grossCur', 'grossYtd', 'curFit', 'ytdFit', 'spouseGross', 'spouseFitCur']) { const el = $(id); el.placeholder = id === 'spouseGross' ? '2,000.00' : id === 'spouseFitCur' ? '100.00' : el.defaultValue; el.value = ''; }
    $('askKids').appendChild($('deps'));
    $('deps').querySelector('.q').textContent = 'Kids or others you support';
    $('stage').value = '2'; $('source').value = 'paystub';
    // Fold the paycheck card: everything under the heading goes in a collapsible body.
    const pc = $('payCard'), h = $('payH'), body = document.createElement('div'), inner = document.createElement('div');
    body.className = 'cardbody'; inner.className = 'cardinner';
    while (h.nextSibling) inner.appendChild(h.nextSibling);
    body.appendChild(inner); pc.appendChild(body);
    h.innerHTML = '<span class="hck"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg></span><span id="payTitle">Your paycheck</span><small id="paySum"></small><button type="button" class="editbtn" id="editPay">Edit</button>';
    $('startOver') && ($('startOver').hidden = true);
  }
  restoreInputs();
  if (NEW) { $('stage').value = '2'; $('source').value = 'paystub'; }
  setStage($('stage').value || 'start');
  setSource($('source').value);
  if (num('incSideWork') + num('incRent') + num('incOther') > 0) $('moreInc').open = true;
  if (num('incInterest') + num('incDividends') + num('incGains') > 0 || $('moreInc').open) $('xDetails').open = true;
  compute();

  // ---------- paycheck-first build (?layout=stack and ?layout=side) ----------
  function progress() {
    const filled = ['grossCur', 'grossYtd', 'curFit', 'ytdFit'].filter(id => num(id) > 0).length + (payDateSet ? 1 : 0);
    const pay = 30 * filled / 5;
    const joint = $('status').value === 'mfj';
    const file = !fileSet ? 0 : joint ? 8 + (num('spouseGross') > 0 ? 6 : 0) + (num('spouseFitCur') > 0 ? 6 : 0) : 20;
    const kids = kidsSet === 'none' || (kidsSet === 'yes' && num('kids') + num('otherDeps') > 0) ? 20 : 0;
    const asks = [['bonus', num('futureBonus') > 0], ['xinc', otherIncomeTotal() > 0], ['ded', num('itemized') > 0], ['pen', num('priorTax') > 0]].map(([k, has]) => has || askState[k] === 'no');
    const extras = 5 * asks.slice(0, 3).filter(Boolean).length;
    const fin = asks.every(Boolean) ? 15 : 0;
    return { filled, pay, file, kids, extras, fin, joint, asks, payDone: filled === 5, fileDone: file === 20, kidsDone: kids === 20, ready: pay + file + kids >= 70, total: Math.round(pay + file + kids + extras + fin) };
  }
  const CHECK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>';
  function renderNew(paychecks) {
    const P = progress();
    const done = { pay: P.payDone, file: P.fileDone, kids: P.kidsDone, more: P.asks.every(Boolean) };
    const chip = (k, label) => `<span class="pchip${done[k] ? ' on' : ''}${done[k] && prevDone && !prevDone[k] ? ' new' : ''}">${done[k] ? CHECK : ''}${label}</span>`;
    const nAsks = P.asks.filter(Boolean).length;
    const next = !P.payDone ? (P.filled === 0 ? 'Next: your paycheck' : `Next: finish your paycheck (${5 - P.filled} left)`)
      : !fileSet ? 'Next: how you file' : P.joint && !P.fileDone ? "Next: your spouse's paycheck" : !P.kidsDone ? 'Next: kids or others you support' : '';
    const line = P.ready ? (P.total >= 100 ? 'All set.' : `${P.total}% of the way there. Add anything else that applies to finish.`) : next;
    $('prog').innerHTML = `<div class="pline"><b>${P.total}% of the way there</b><span>${P.ready ? (P.total >= 100 ? 'All set.' : 'Add anything else that applies to finish.') : next}</span></div><div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${P.total}"><i style="width:${P.total}%"></i></div><div class="pchips">${chip('pay', 'Your paycheck')}${chip('file', 'How you file')}${chip('kids', 'Kids')}${chip('more', `Anything else (${nAsks} of 4)`)}</div>`;
    prevDone = done;
    $('answerLabel').setAttribute('data-pct', P.total);
    const ans = document.querySelector('.answer');
    ans.classList.toggle('building', !P.ready);
    if (!P.ready) $('answerLabel').textContent = 'Your answer';
    if (!P.ready) {
      const facts = [];
      if (num('grossCur') > 0 && num('curFit') > 0) facts.push(`<div class="fact"><b>${Math.round(num('curFit') / num('grossCur') * 100)}% of this paycheck goes to federal tax</b><small>${usd(num('curFit'), true)} withheld on ${usd(num('grossCur'), true)} gross</small></div>`);
      if (num('ytdFit') > 0) { const l = parseInt($('left').value, 10) || 0; facts.push(`<div class="fact"><b>${usd(num('ytdFit'))} is already taken out this year</b>${l > 0 && num('curFit') > 0 ? `<small>${plural(l, 'paycheck')} left at the same amount</small>` : ''}</div>`); }
      if (P.payDone && P.fileDone) facts.push(`<div class="fact"><b>What gets taxed: ${usd(round10(paychecks.taxable))}</b><small>Your income minus the amount everyone gets to subtract.</small></div>`);
      $('build').innerHTML = `<div class="ghost" aria-hidden="true">You'll likely owe about $8,888 in April</div><span class="sr-only">Your answer is locked until you add your paycheck, how you file, and kids.</span>${facts.join('')}`;
    }
    // The paycheck card: offer to fold once the paycheck and filing are in.
    const pc = $('payCard');
    $('payTitle').textContent = P.joint && fileSet ? 'Your paychecks' : 'Your paycheck';
    const st = $('status').value;
    $('paySum').textContent = !fileSet ? '' : st === 'mfj' ? 'Filing with your spouse' : st === 'single' ? 'Filing on your own' : `Filing as ${FILING_WORDS[st]}`;
    const canFold = P.payDone && P.fileDone;
    pc.querySelector('.foldrow').hidden = !canFold || pc.classList.contains('folded');
    if (!canFold) pc.classList.remove('folded');
    $('seeExample').hidden = P.filled > 0 && pc.classList.contains('folded');
    $('nothingElse').hidden = P.asks.every(Boolean);
    const sel = (id, on) => { $(id).setAttribute('aria-pressed', String(on)); };
    sel('kidsNone', kidsSet === 'none'); sel('kidsYes', kidsSet === 'yes');
    $('kidsGrid').hidden = kidsSet !== 'yes';
  }
  if (NEW) {
    on('foldPay', () => { $('payCard').classList.add('folded'); compute(); });
    on('editPay', () => { $('payCard').classList.remove('folded'); compute(); });
    on('seeExample', () => {
      for (const [id, v] of [['grossCur', '5,000.00'], ['grossYtd', '130,000.00'], ['curFit', '600.00'], ['ytdFit', '15,600.00']]) $(id).value = v;
      $('payDate').value = isoLocal(new Date()); payDateSet = true;
      compute();
    });
    on('kidsNone', () => { kidsSet = 'none'; $('kids').value = '0'; $('otherDeps').value = '0'; $('askKids').open = false; compute(); });
    on('kidsYes', () => { kidsSet = 'yes'; compute(); $('kids').focus(); });
    const NO = { bonus: ['askBonus', ['futureBonus', 'oneOff']], xinc: ['xDetails', OTHER_INCOME.map(x => x[0])], ded: ['askDed', ['itemized']], pen: ['askPen', ['priorTax', 'priorAgi']] };
    const answerNo = k => { askState[k] = 'no'; for (const id of NO[k][1]) $(id).value = '0'; $(NO[k][0]).open = false; };
    document.querySelectorAll('[data-no]').forEach(b => b.addEventListener('click', () => { answerNo(b.dataset.no); compute(); }));
    on('nothingElse', () => { for (const k of Object.keys(NO)) if (!(askState[k] === 'no')) { const has = NO[k][1].some(id => num(id) > 0); if (!has) answerNo(k); } compute(); });
  }

  // ---------- collapsible cards ----------
  // Each card has a caret. Collapsed, it shrinks to one line with the key point (the answer card keeps its headline).
  // Which cards are collapsed is remembered in this browser.
  {
    const COLL = 'willIOwe.collapsed';
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(COLL) || '[]'); } catch (e) { /* ignore */ }
    const cards = [...document.querySelectorAll('main > .card')].filter(card => !card.classList.contains('start')).map(card => {
      const h2 = card.querySelector('h2');
      const isAnswer = card.classList.contains('answer');
      const title = h2 ? h2.textContent : 'Your answer';
      const key = card.id || title;
      const bar = document.createElement('button');
      bar.type = 'button'; bar.className = 'tbar dup';
      card.prepend(bar);
      const refresh = () => {
        const collapsed = card.classList.contains('tcollapsed');
        const text = isAnswer ? ($('headline').textContent || title) : title;
        bar.textContent = text;
        bar.setAttribute('aria-label', (collapsed ? 'Show ' : 'Hide ') + title);
        bar.setAttribute('aria-expanded', String(!collapsed));
      };
      const set = (collapsed, persist) => {
        card.classList.toggle('tcollapsed', collapsed); refresh();
        if (persist) save();
      };
      bar.addEventListener('click', () => set(!card.classList.contains('tcollapsed'), true));
      if (isAnswer) new MutationObserver(refresh).observe($('headline'), { childList: true, characterData: true, subtree: true });
      return { card, key, set };
    });
    const save = () => { try { localStorage.setItem(COLL, JSON.stringify(cards.filter(c => c.card.classList.contains('tcollapsed')).map(c => c.key))); } catch (e) { /* ignore */ } };
    for (const c of cards) c.set(saved.includes(c.key), false);
    const tools = document.createElement('div');
    tools.className = 'ttools wrap';
    tools.innerHTML = '<button type="button" id="tCollapse">Collapse all</button><button type="button" id="tExpand">Expand all</button>';
    document.querySelector('main').before(tools);
    $('tCollapse').addEventListener('click', () => { cards.forEach(c => c.set(true)); save(); });
    $('tExpand').addEventListener('click', () => { cards.forEach(c => c.set(false)); save(); });
  }
}
