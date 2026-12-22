// Federal income tax projection engine. Pure functions, no DOM.
// Sources: IRS Rev. Proc. 2025-32 (tax year 2026, HoH brackets via Tax Foundation's
// reproduction of it) and IRS Rev. Proc. 2026-35 (tax year 2027).
// Each array lists the taxable income where each rate begins: 10,12,22,24,32,35,37%.
(function (root) {
  const RATES = [0.10, 0.12, 0.22, 0.24, 0.32, 0.35, 0.37];

  const YEARS = {
    2026: {
      std: { single: 16100, mfj: 32200, mfs: 16100, hoh: 24150 },
      starts: {
        single: [0, 12400, 50400, 105700, 201775, 256225, 640600],
        mfj:    [0, 24800, 100800, 211400, 403550, 512450, 768700],
        mfs:    [0, 12400, 50400, 105700, 201775, 256225, 384350],
        hoh:    [0, 17700, 67450, 105700, 201750, 256200, 640600],
      },
      ctc: 2200,
    },
    2027: {
      std: { single: 16600, mfj: 33200, mfs: 16600, hoh: 24925 },
      starts: {
        single: [0, 12800, 52025, 109125, 208325, 264550, 661375],
        mfj:    [0, 25600, 104050, 218250, 416650, 529100, 793650],
        mfs:    [0, 12800, 52025, 109125, 208325, 264550, 396825],
        hoh:    [0, 18250, 69650, 109100, 208300, 264550, 661350],
      },
      ctc: 2300,
    },
  };

  const OTHER_DEPENDENT_CREDIT = 500;
  const SUPPLEMENTAL_RATE = 0.22; // flat federal rate on bonuses/RSUs up to $1M
  const PERIODS = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12 };

  function bracketTax(taxable, starts) {
    let tax = 0;
    for (let i = 0; i < starts.length; i++) {
      const lo = starts[i], hi = i + 1 < starts.length ? starts[i + 1] : Infinity;
      if (taxable <= lo) break;
      tax += (Math.min(taxable, hi) - lo) * RATES[i];
    }
    return tax;
  }

  // One row per bracket the income reaches: rate, bracket start/end, income in it, tax on it.
  function bracketRows(taxable, starts) {
    const rows = [];
    for (let i = 0; i < starts.length; i++) {
      const lo = starts[i], hi = i + 1 < starts.length ? starts[i + 1] : Infinity;
      if (taxable <= lo) break;
      const amount = Math.min(taxable, hi) - lo;
      rows.push({ rate: RATES[i], lo, hi, amount, tax: amount * RATES[i] });
    }
    return rows;
  }

  function marginalRate(taxable, starts) {
    let r = RATES[0];
    for (let i = 0; i < starts.length; i++) if (taxable > starts[i]) r = RATES[i];
    return r;
  }

  // Paychecks still to come in the calendar year AFTER the one dated payDate.
  function paychecksLeft(payDate, freq) {
    const d = payDate instanceof Date ? payDate : new Date(payDate);
    if (isNaN(d)) return 0;
    const y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
    if (freq === 'weekly' || freq === 'biweekly') {
      const step = freq === 'weekly' ? 7 : 14;
      const end = new Date(y, 11, 31);
      const days = Math.round((end - new Date(y, m, day)) / 86400000);
      return Math.floor(days / step);
    }
    if (freq === 'semimonthly') return (11 - m) * 2 + (day <= 20 ? 1 : 0);
    if (freq === 'monthly') return 11 - m;
    return 0;
  }

  // Total paychecks in the calendar year of payDate, counting payDate's own cadence backward and forward.
  function paychecksInYear(payDate, freq) {
    const d = payDate instanceof Date ? payDate : new Date(payDate);
    if (isNaN(d)) return 0;
    if (freq === 'semimonthly') return 24;
    if (freq === 'monthly') return 12;
    if (freq !== 'weekly' && freq !== 'biweekly') return 0;
    const step = freq === 'weekly' ? 7 : 14, y = d.getFullYear();
    const day = Date.UTC(y, d.getMonth(), d.getDate());
    const back = Math.floor((day - Date.UTC(y, 0, 1)) / 86400000 / step);
    const fwd = Math.floor((Date.UTC(y, 11, 31) - day) / 86400000 / step);
    return back + 1 + fwd;
  }

  // Estimated tax payment due dates for a tax year: Apr 15, Jun 15, Sep 15, and Jan 15 of the next year.
  // (A 15th on a weekend or holiday moves to the next business day. We show the 15th.)
  function estimatedDueDates(year) {
    return [new Date(year, 3, 15), new Date(year, 5, 15), new Date(year, 8, 15), new Date(year + 1, 0, 15)];
  }

  function yearFor(date) {
    const y = new Date(date).getFullYear();
    if (YEARS[y]) return y;
    return y < 2026 ? 2026 : 2027;
  }

  /**
   * in: { year, status, freq, payDate, left (optional override),
   *       ytdWages, ytdFit, curWages, curFit, oneOff (bonus on this check), oneOffRate (optional, share withheld on it),
   *       futureBonus, kids, otherDeps, otherIncome, itemized,
   *       spouseWages, spouseFit, priorTax, priorAgi }
   * All money values are federal-taxable wages / federal income tax withheld.
   */
  function project(input) {
    const p = Object.assign({ kids: 0, otherDeps: 0, otherIncome: 0, itemized: 0,
      spouseWages: 0, spouseFit: 0, oneOff: 0, futureBonus: 0 }, input);
    const year = YEARS[p.year] ? p.year : yearFor(p.payDate);
    const T = YEARS[year];
    const status = T.std[p.status] != null ? p.status : 'single';
    const left = Number.isFinite(p.left) ? Math.max(0, p.left) : paychecksLeft(p.payDate, p.freq);

    // A bonus on this check would inflate every future check, so take it out of the run rate.
    const regWages = Math.max(0, p.curWages - p.oneOff);
    const oneOffRate = p.oneOffRate != null ? p.oneOffRate : SUPPLEMENTAL_RATE; // what we saw taken out of it, if known
    const regFit = Math.max(0, p.curFit - p.oneOff * oneOffRate);

    const wages = p.ytdWages + regWages * left + p.futureBonus;
    const withheldYou = p.ytdFit + regFit * left + p.futureBonus * SUPPLEMENTAL_RATE;
    const withheld = withheldYou + (status === 'mfj' ? p.spouseFit : 0);
    const agi = wages + (status === 'mfj' ? p.spouseWages : 0) + p.otherIncome;

    const std = T.std[status];
    const deduction = Math.max(std, p.itemized || 0);
    const taxable = Math.max(0, agi - deduction);
    const before = bracketTax(taxable, T.starts[status]);

    const phaseStart = status === 'mfj' ? 400000 : 200000;
    const over = Math.max(0, agi - phaseStart);
    const reduction = Math.ceil(over / 1000) * 50;
    const credits = Math.max(0, p.kids * T.ctc + p.otherDeps * OTHER_DEPENDENT_CREDIT - reduction);
    const tax = Math.max(0, before - credits);

    const gap = tax - withheld; // >0 means owe in April
    const priorMult = p.priorAgi > (status === 'mfs' ? 75000 : 150000) ? 1.1 : 1;
    const priorTarget = p.priorTax > 0 ? p.priorTax * priorMult : Infinity;
    const safeTarget = Math.min(tax * 0.9, priorTarget);
    const safe = gap < 1000 || withheld >= safeTarget;

    const perCheck = left > 0 ? gap / left : null;
    const perCheckSafe = left > 0 ? Math.max(0, safeTarget - withheld) / left : null;

    return {
      year, status, left, wages, agi, deduction, usedStd: deduction === std, taxable,
      before, brackets: bracketRows(taxable, T.starts[status]), credits, tax, withheld, withheldYou, gap, safeTarget, priorTarget, safe,
      perCheck, perCheckSafe, marginal: marginalRate(taxable, T.starts[status]),
      regWages, regFit,
    };
  }

  // Who covers what on a joint return. Each person starts from the tax they'd owe filing on their own.
  // Everything a joint return saves (filing together, credits) is shared by pay, so the two shares add up to
  // the real joint tax. A share can be negative: that person lowers the household's tax by more than they'd owe alone.
  function splitTax(year, yourWages, spouseWages, jointTax) {
    const T = YEARS[YEARS[year] ? year : yearFor(new Date(year, 0, 1))];
    const alone = w => bracketTax(Math.max(0, w - T.std.single), T.starts.single);
    const aloneYou = alone(yourWages), aloneSpouse = alone(spouseWages);
    const total = yourWages + spouseWages;
    const payYou = total > 0 ? yourWages / total : 0.5;
    const savings = aloneYou + aloneSpouse - jointTax;
    const sliceYou = savings * payYou, sliceSpouse = savings - sliceYou;
    return { aloneYou, aloneSpouse, payYou, savings, sliceYou, sliceSpouse, shareYou: aloneYou - sliceYou, shareSpouse: aloneSpouse - sliceSpouse };
  }

  const api = { splitTax, YEARS, RATES, PERIODS, SUPPLEMENTAL_RATE, bracketTax, bracketRows, marginalRate, paychecksLeft, paychecksInYear, estimatedDueDates, yearFor, project };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Tax = api;
})(this);
