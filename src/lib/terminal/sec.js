// US company fundamentals straight from SEC filings (EDGAR XBRL "company facts"), free.
// The SEC asks automated clients to identify themselves: set SEC_USER_AGENT on the server
// to something like "Your Name you@example.com".
const UA = () => ({ 'User-Agent': process.env.SEC_USER_AGENT || 'TradePursuit research tool (trade-pursuit.onrender.com)', Accept: 'application/json' });
const DAY = 864e5;
const days = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY;

// tag chains: earlier tags win when two report the same period
const DUR = {
  revenue: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueNet', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'RevenuesNetOfInterestExpense'],
  costOfRevenue: ['CostOfRevenue', 'CostOfGoodsAndServicesSold', 'CostOfGoodsSold'],
  grossProfit: ['GrossProfit'],
  opIncome: ['OperatingIncomeLoss'],
  netIncome: ['NetIncomeLoss', 'ProfitLoss'],
  preTax: ['IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest', 'IncomeLossFromContinuingOperationsBeforeIncomeTaxesMinorityInterestAndIncomeLossFromEquityMethodInvestments'],
  tax: ['IncomeTaxExpenseBenefit'],
  ocf: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'],
  da: ['DepreciationDepletionAndAmortization', 'DepreciationAndAmortization', 'DepreciationAmortizationAndAccretionNet', 'Depreciation'],
  interest: ['InterestExpense', 'InterestExpenseNonoperating', 'InterestExpenseDebt'],
  buybacks: ['PaymentsForRepurchaseOfCommonStock'],
  dividends: ['PaymentsOfDividendsCommonStock', 'PaymentsOfDividends'],
  sbc: ['ShareBasedCompensation'],
};
const INST = {
  assets: ['Assets'], liabilities: ['Liabilities'], equity: ['StockholdersEquity', 'StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'],
  currentAssets: ['AssetsCurrent'], currentLiabilities: ['LiabilitiesCurrent'],
  cash: ['CashAndCashEquivalentsAtCarryingValue', 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents', 'Cash'],
  shortInvest: ['ShortTermInvestments', 'MarketableSecuritiesCurrent', 'AvailableForSaleSecuritiesDebtSecuritiesCurrent'],
  ltDebt: ['LongTermDebtNoncurrent', 'LongTermDebt'], stDebt: ['LongTermDebtCurrent', 'DebtCurrent', 'ShortTermBorrowings'],
  receivables: ['AccountsReceivableNetCurrent', 'ReceivablesNetCurrent'], inventory: ['InventoryNet'], payables: ['AccountsPayableCurrent'],
  goodwill: ['Goodwill'],
};

const OK_FORMS = /^(10-K|10-Q|20-F|40-F|10-KT)(\/A)?$/;

/** All facts for a tag chain in one unit, de-duplicated by period (latest filing wins, earlier tag wins) */
function collect(facts, tags, unit = 'USD', duration = true) {
  const g = facts?.['us-gaap'] || {};
  const best = new Map();
  tags.forEach((tag, prio) => {
    for (const f of g[tag]?.units?.[unit] || []) {
      if (!OK_FORMS.test(f.form || '') || !f.end || f.val == null) continue;
      if (duration !== !!f.start) continue;
      const k = `${f.start || ''}|${f.end}`, cur = best.get(k);
      if (!cur || prio < cur.prio || (prio === cur.prio && (f.filed || '') > (cur.filed || ''))) best.set(k, { start: f.start, end: f.end, val: f.val, filed: f.filed, prio });
    }
  });
  return [...best.values()];
}

/** Quarterly values from a mix of quarterly and year-to-date facts (cash-flow items are year-to-date in 10-Qs) */
export function quarterize(facts) {
  const out = new Map();
  for (const f of facts) { const d = days(f.start, f.end); if (d >= 80 && d <= 100) out.set(f.end, { start: f.start, end: f.end, val: f.val }); }
  const groups = new Map();
  for (const f of facts) { const k = f.start; (groups.get(k) || groups.set(k, []).get(k)).push(f); }
  for (const list of groups.values()) {
    list.sort((a, b) => a.end.localeCompare(b.end));
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i], d = days(a.end, b.end);
      if (d >= 80 && d <= 100 && !out.has(b.end)) out.set(b.end, { start: a.end, end: b.end, val: b.val - a.val, derived: true });
    }
  }
  // Q4 = full year minus the three quarters, when only quarters and the year were filed
  for (const f of facts) {
    const d = days(f.start, f.end);
    if (d < 350 || d > 380 || out.has(f.end)) continue;
    const inside = [...out.values()].filter((q) => q.start >= f.start && q.end < f.end).sort((a, b) => a.end.localeCompare(b.end));
    if (inside.length === 3) out.set(f.end, { start: inside[2].end, end: f.end, val: f.val - inside.reduce((s, q) => s + q.val, 0), derived: true });
  }
  return [...out.values()].sort((a, b) => a.end.localeCompare(b.end));
}

/** Reduce a company-facts document to what the Terminal shows */
export function reduceFacts(doc) {
  const facts = doc?.facts;
  if (!facts) throw new Error('no XBRL facts for this company');
  const q = {};
  for (const [k, tags] of Object.entries(DUR)) q[k] = quarterize(collect(facts, tags));
  // gross profit can be derived when only revenue and cost of revenue are reported
  if (!q.grossProfit.length && q.revenue.length && q.costOfRevenue.length) {
    const cost = new Map(q.costOfRevenue.map((x) => [x.end, x.val]));
    q.grossProfit = q.revenue.filter((x) => cost.has(x.end)).map((x) => ({ ...x, val: x.val - cost.get(x.end) }));
  }
  const ends = [...new Set(q.revenue.map((x) => x.end).concat(q.netIncome.map((x) => x.end)))].sort().slice(-16);
  const at = (k, e) => q[k].find((x) => x.end === e)?.val ?? null;
  const quarters = ends.map((end) => ({ end, ...Object.fromEntries(Object.keys(DUR).filter((k) => k !== 'costOfRevenue').map((k) => [k, at(k, end)])) }));
  const eps = collect(facts, ['EarningsPerShareDiluted'], 'USD/shares').filter((f) => { const d = days(f.start, f.end); return d >= 80 && d <= 100; });
  quarters.forEach((x) => { x.epsDiluted = eps.find((f) => f.end === x.end)?.val ?? null; });
  const inst = {};
  for (const [k, tags] of Object.entries(INST)) inst[k] = collect(facts, tags, 'USD', false).sort((a, b) => a.end.localeCompare(b.end));
  const iends = [...new Set(inst.assets.map((x) => x.end))].sort().slice(-12);
  const balance = iends.map((end) => ({ end, ...Object.fromEntries(Object.keys(INST).map((k) => [k, inst[k].find((x) => x.end === end)?.val ?? null])) }));
  const dei = facts.dei || {};
  const sh = [...(dei.EntityCommonStockSharesOutstanding?.units?.shares || [])].sort((a, b) => a.end.localeCompare(b.end)).at(-1)
    || collect(facts, ['WeightedAverageNumberOfDilutedSharesOutstanding'], 'shares').sort((a, b) => a.end.localeCompare(b.end)).at(-1);
  return { name: doc.entityName, cik: doc.cik, quarters, balance, shares: sh?.val ?? null, sharesDate: sh?.end ?? null };
}

const cache = new Map(); // key -> { at, data }
async function cached(key, ttl, load) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.data;
  const data = await load();
  cache.set(key, { at: Date.now(), data });
  return data;
}
async function sget(url, fetchImpl) {
  const r = await fetchImpl(url, { headers: UA(), signal: AbortSignal.timeout(20000) });
  if (r.status === 403) throw Object.assign(new Error('The SEC refused the request. Set SEC_USER_AGENT on the server to "Your Name your@email.com" (the SEC requires a contact).'), { status: 403 });
  if (!r.ok) throw new Error(`SEC HTTP ${r.status}`);
  return r.json();
}

export async function cikFor(ticker, fetchImpl = fetch) {
  const map = await cached('tickers', 24 * 3600e3, async () => {
    const j = await sget('https://www.sec.gov/files/company_tickers.json', fetchImpl);
    return new Map(Object.values(j).map((x) => [String(x.ticker).toUpperCase(), { cik: x.cik_str, title: x.title }]));
  });
  return map.get(ticker.toUpperCase().replace('-', '.')) || map.get(ticker.toUpperCase()) || null;
}

const FORMS = /^(10-K|10-Q|8-K|20-F|6-K|S-1|DEF 14A|4|SC 13D|SC 13G|13F-HR)(\/A)?$/;
export function recentFilings(sub, cik) {
  const r = sub?.filings?.recent; if (!r?.form) return { filings: [], insider90: 0 };
  const out = [];
  let insider90 = 0;
  const since = Date.now() - 90 * DAY;
  for (let i = 0; i < r.form.length; i++) {
    if (r.form[i] === '4' && Date.parse(r.filingDate[i]) >= since) insider90++;
    if (out.length < 25 && FORMS.test(r.form[i]) && r.form[i] !== '4') {
      const acc = String(r.accessionNumber[i]).replace(/-/g, '');
      out.push({ form: r.form[i], date: r.filingDate[i], report: r.reportDate?.[i] || null, url: `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${acc}/${r.primaryDocument[i]}`, desc: r.primaryDocDescription?.[i] || '' });
    }
  }
  return { filings: out, insider90, sic: sub.sicDescription || null, fiscalYearEnd: sub.fiscalYearEnd || null, exchanges: sub.exchanges || [] };
}

export async function fundamentals(ticker, fetchImpl = fetch) {
  const hit = await cikFor(ticker, fetchImpl);
  if (!hit) return null; // not an SEC registrant (e.g. an Indian or European listing)
  const cik = String(hit.cik).padStart(10, '0');
  return cached(`f:${cik}`, 12 * 3600e3, async () => {
    const [facts, sub] = await Promise.all([sget(`https://data.sec.gov/api/xbrl/companyfacts/CIK${cik}.json`, fetchImpl), sget(`https://data.sec.gov/submissions/CIK${cik}.json`, fetchImpl).catch(() => null)]);
    return { ...reduceFacts(facts), title: hit.title, ...recentFilings(sub, cik), source: 'SEC EDGAR (XBRL company facts)' };
  });
}
export const _resetSec = () => cache.clear();
