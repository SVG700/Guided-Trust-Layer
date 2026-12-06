// Five-year model (₹ crore). Every driver is an assumption (A); the deck shows them in speaker notes.
// Y1 = 2027 (pilot), Y5 = 2031.
const YEARS = ["2027", "2028", "2029", "2030", "2031"];

// Revenue drivers per scenario.
const DRIVERS = {
  base: {
    checksM: [0.1, 2, 40, 110, 220],          // paid checks per month, average over the year (millions)
    price: [0.05, 0.05, 0.045, 0.04, 0.035],  // ₹ per check, falling with volume
    outlets: [500, 10000, 40000, 100000, 150000], // outlets onboarded in the year (acquirer pays ₹150 once)
    issuers: [3, 25, 120, 300, 600],          // issuers vouching (free; paid ₹50 per outlet they vouch)
    packs: [0, 5000, 30000, 120000, 250000],  // evidence packs at ₹30
    pilotFees: [0.05, 0.10, 0, 0, 0],         // bank pilot fees (₹ cr)
  },
};
DRIVERS.conservative = { ...DRIVERS.base, checksM: [0.05, 0.8, 12, 35, 80], outlets: [300, 4000, 15000, 40000, 70000],
  issuers: [2, 12, 50, 120, 250], packs: [0, 2000, 10000, 40000, 90000], pilotFees: [0.04, 0.06, 0, 0, 0] };
DRIVERS.optimistic = { ...DRIVERS.base, checksM: [0.15, 4, 90, 260, 520], outlets: [800, 20000, 90000, 220000, 330000],
  issuers: [4, 40, 200, 550, 1100], packs: [0, 10000, 60000, 250000, 550000], pilotFees: [0.06, 0.15, 0, 0, 0] };

const CR = 1e7;
function revenue(d) {
  return YEARS.map((_, i) => {
    const checks = d.checksM[i] * 1e6 * 12 * d.price[i] / CR;
    const onboard = d.outlets[i] * 150 / CR, packs = d.packs[i] * 30 / CR;
    return { checks, onboard, packs, pilot: d.pilotFees[i], total: checks + onboard + packs + d.pilotFees[i] };
  });
}

// Base-case costs (₹ crore). Infra scales with checks at ₹0.005 each plus a fixed floor.
function costs(d, rev) {
  const team = [0.06, 0.45, 1.2, 2.6, 4.4];          // 4, 6, 10, 18, 28 people
  const sales = [0.03, 0.12, 0.45, 1.0, 1.6];        // field onboarding of issuers and outlets, bank sales
  const compliance = [0.05, 0.08, 0.2, 0.35, 0.5];   // security audits, DPDP review, legal, sandbox
  const ga = [0, 0.02, 0.1, 0.25, 0.4];
  const scale = (arr, i) => arr[i] * (d === DRIVERS.base ? 1 : d === DRIVERS.conservative ? 0.7 : 1.35);
  return YEARS.map((_, i) => {
    const infra = d.checksM[i] * 1e6 * 12 * 0.005 / CR + [0.01, 0.02, 0.06, 0.09, 0.13][i];
    const issuerShare = d.outlets[i] * 50 / CR;      // ₹50 of each ₹150 outlet fee goes to the issuer who vouched
    const c = { infra, issuerShare, team: scale(team, i), sales: scale(sales, i), compliance: scale(compliance, i), ga: scale(ga, i) };
    c.total = c.infra + c.issuerShare + c.team + c.sales + c.compliance + c.ga;
    c.gross = (rev[i].total - c.infra - c.issuerShare) / rev[i].total;
    c.ebitda = rev[i].total - c.total;
    return c;
  });
}

const out = {};
for (const k of ["conservative", "base", "optimistic"]) {
  const r = revenue(DRIVERS[k]); const c = costs(DRIVERS[k], r);
  out[k] = { rev: r.map((x) => +x.total.toFixed(2)), cost: c.map((x) => +x.total.toFixed(2)), ebitda: c.map((x) => +x.ebitda.toFixed(2)),
    gross: c.map((x) => +(x.gross * 100).toFixed(0)), parts: r, costParts: c };
}
// Funding (A): ₹15 L grant/pre-seed in Y1, ₹2 cr seed in Y2. Cash = funding + cumulative EBITDA (tax ignored pre-profit).
const funding = [0.15, 2.0, 0, 0, 0];
let cash = 0; out.base.cash = out.base.ebitda.map((e, i) => +(cash += e + funding[i]).toFixed(2));

// Valuation (A): EV / forward-year revenue multiples by scenario; Year 5 cross-checked with EV/EBITDA.
const MULT = { conservative: 5, base: 9, optimistic: 12 };
for (const k of ["conservative", "base", "optimistic"]) out[k].val = out[k].rev.map((r, i) => +((out[k].rev[Math.min(i + 1, 4)]) * MULT[k]).toFixed(1));
out.base.ebitdaCross = +(out.base.ebitda[4] * 20).toFixed(0);
out.YEARS = YEARS; out.MULT = MULT; out.funding = funding;
module.exports = out;
if (require.main === module) {
  for (const k of ["conservative", "base", "optimistic"]) console.log(k, "rev", out[k].rev, "cost", out[k].cost, "ebitda", out[k].ebitda, "gross%", out[k].gross, "val", out[k].val);
  console.log("cash base", out.base.cash, "EV/EBITDA cross Y5", out.base.ebitdaCross);
}
