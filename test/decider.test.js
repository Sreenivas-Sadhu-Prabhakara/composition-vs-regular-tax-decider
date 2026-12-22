"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../assets/decider.js");

const RS = D.RS;          // 1000n rate units per 1%
const HUNDRED = D.HUNDRED; // 100000n

// Shorthands: rupees/pesos -> paise/centavos, percent -> rate units.
const M = (rupees) => BigInt(rupees) * 100n;
const P = (percent) => BigInt(percent) * RS;

// India, a trader on 60 lakh of sales: the worked example in the README.
const IN_TRADER = {
  market: "IN",
  sales: M(6000000),
  b2bShare: P(20),
  outRate: P(18),
  purchases: M(4200000),
  inRate: P(18),
  flatRate: P(1),
  limit: M(15000000),
  pass: 0n,
  costFlat: 0n,
  costRegular: 0n,
  interstate: false,
  category: "trader", lowState: false, specified: false, exempt: 0n, sameLine: 0n
};

const PH_RETAILER = {
  market: "PH",
  sales: M(2400000),
  b2bShare: P(20),
  outRate: P(12),
  purchases: M(1500000),
  inRate: P(12),
  flatRate: P(3),
  limit: M(3000000),
  pass: 0n,
  costFlat: 0n,
  costRegular: 0n,
  interstate: false,
  category: "", specified: false, exempt: 0n, sameLine: 0n
};

/* ---------------- parsing ---------------- */

test("parseMoney reads grouped and decimal amounts as whole paise", () => {
  assert.equal(D.parseMoney("1,50,00,000"), 1500000000n);
  assert.equal(D.parseMoney("3,000,000"), 300000000n);
  assert.equal(D.parseMoney("1250000.50"), 125000050n);
  assert.equal(D.parseMoney("0.07"), 7n);
  assert.equal(D.parseMoney(".5"), 50n);
  assert.equal(D.parseMoney(""), 0n);
  assert.equal(D.parseMoney("   "), 0n);
  assert.equal(D.parseMoney(null), 0n);
});

test("parseMoney rounds a third decimal half away from zero", () => {
  assert.equal(D.parseMoney("12.344"), 1234n);
  assert.equal(D.parseMoney("12.345"), 1235n);
  assert.equal(D.parseMoney("12.346"), 1235n);
});

test("parseMoney rejects anything that is not a non-negative number", () => {
  for (const bad of ["abc", "-5", "1.2.3", "5%", "1e5", "₹500", "--", "."]) {
    assert.equal(D.parseMoney(bad), null, bad);
  }
});

test("parseRate keeps three decimal places", () => {
  assert.equal(D.parseRate("18"), 18000n);
  assert.equal(D.parseRate("0.5"), 500n);
  assert.equal(D.parseRate("1.2345"), 1235n);
  assert.equal(D.parseRate("100"), HUNDRED);
});

/* ---------------- integer money arithmetic ---------------- */

test("divRound rounds half away from zero", () => {
  assert.equal(D.divRound(5n, 2n), 3n);
  assert.equal(D.divRound(-5n, 2n), -3n);
  assert.equal(D.divRound(4n, 2n), 2n);
  assert.equal(D.divRound(1n, 3n), 0n);
  assert.equal(D.divRound(2n, 3n), 1n);
  assert.equal(D.divRound(0n, 7n), 0n);
});

test("pct takes a percentage of an exact amount", () => {
  assert.equal(D.pct(M(100000), P(1)), M(1000));
  assert.equal(D.pct(M(100000), P(18)), M(18000));
  assert.equal(D.pct(M(100000), 0n), 0n);
  assert.equal(D.pct(M(100000), HUNDRED), M(100000));
  // 0.5% of 1 paisa is half a paisa: rounds up, never to a float
  assert.equal(D.pct(1n, P(50)), 1n);
  assert.equal(D.pct(1n, P(49)), 0n);
});

test("formatMoney groups Indian lakh/crore and Western thousands", () => {
  assert.equal(D.formatMoney(123456789n, "IN"), "₹12,34,567.89");
  assert.equal(D.formatMoney(100n, "IN"), "₹1.00");
  assert.equal(D.formatMoney(7n, "IN"), "₹0.07");
  assert.equal(D.formatMoney(240000000n, "PH"), "₱2,400,000.00");
  assert.equal(D.formatMoney(-50n, "IN"), "−₹0.50");
});

test("formatRate drops trailing zeros", () => {
  assert.equal(D.formatRate(18000n), "18");
  assert.equal(D.formatRate(10850n), "10.85");
  assert.equal(D.formatRate(500n), "0.5");
  assert.equal(D.formatRate(0n), "0");
});

/* ---------------- the two regimes ---------------- */

test("composition on the Indian trader: flat tax on turnover, all input tax lost", () => {
  const { flat } = D.compute(IN_TRADER);
  assert.equal(flat.receipts, M(6000000));      // customers pay the same as today
  assert.equal(flat.outputTax, 0n);             // no tax is collected
  assert.equal(flat.taxPaid, M(60000));         // 1% of 60,00,000
  assert.equal(flat.inputTax, M(756000));       // 18% of 42,00,000
  assert.equal(flat.unrecovered, M(756000));    // s. 10(4): no input credit
  assert.equal(flat.buyerCredit, 0n);           // a bill of supply gives the buyer nothing
  assert.equal(flat.taxCost, M(816000));
  assert.equal(flat.net, M(984000));
});

test("regular GST on the Indian trader: B2B tax passes through, B2C tax is absorbed", () => {
  const { regular } = D.compute(IN_TRADER);
  assert.equal(regular.b2b, M(1200000));
  assert.equal(regular.b2c, M(4800000));
  assert.equal(regular.b2cTaxable, 406779661n);  // 48,00,000 inclusive of 18% GST
  assert.equal(regular.absorbed, 73220339n);
  assert.equal(regular.outputTax, 94820339n);
  assert.equal(regular.creditUsed, M(756000));
  assert.equal(regular.taxPaid, 19220339n);
  assert.equal(regular.unrecovered, 0n);
  assert.equal(regular.buyerCredit, M(216000));  // 18% of the 12,00,000 B2B sales
  assert.equal(regular.receipts, 621600000n);
  assert.equal(regular.net, 106779661n);
});

test("the Philippine retailer: 3% percentage tax against 12% VAT", () => {
  const { flat, regular } = D.compute(PH_RETAILER);
  assert.equal(flat.taxPaid, M(72000));        // 3% of 2,400,000
  assert.equal(flat.unrecovered, M(180000));   // 12% of 1,500,000, not creditable
  assert.equal(flat.net, M(648000));
  assert.equal(regular.absorbed, 20571429n);
  assert.equal(regular.creditUsed, M(180000));
  assert.equal(regular.taxPaid, 8331429n);
  assert.equal(regular.net, 69428571n);
  assert.ok(regular.net > flat.net, "VAT should win at a 20% VAT-registered buyer mix");
});

test("input credit above the year's output tax is carried forward, not recovered", () => {
  const inp = Object.assign({}, IN_TRADER, {
    sales: M(1000000), purchases: M(2000000), b2bShare: 0n, pass: HUNDRED
  });
  const { regular } = D.compute(inp);
  assert.equal(regular.absorbed, 0n, "a fully passed-on tax costs the seller nothing");
  assert.equal(regular.inputTax, M(360000));
  assert.equal(regular.outputTax, M(180000));
  assert.equal(regular.creditUsed, M(180000));
  assert.equal(regular.taxPaid, 0n);
  assert.equal(regular.unrecovered, M(180000), "the unused half of the credit is not a recovery");
});

test("selling only to consumers who will not pay more: composition wins", () => {
  const inp = Object.assign({}, IN_TRADER, { b2bShare: 0n, purchases: 0n, pass: 0n });
  const r = D.decide(inp);
  assert.equal(r.winner, "flat");
  assert.equal(r.forced, false);
  assert.ok(r.advantage > 0n);
});

test("selling only to registered buyers: regular wins", () => {
  const inp = Object.assign({}, IN_TRADER, { b2bShare: HUNDRED });
  const r = D.decide(inp);
  assert.equal(r.winner, "regular");
  assert.equal(r.regular.absorbed, 0n);
  assert.equal(r.regular.taxCost, 0n, "with no B2C and full credit, regular GST is a pure pass-through");
});

/* ---------------- the books balance ---------------- */

test("every regime's figures add up: receipts - purchases - input tax - tax remitted - compliance = kept", () => {
  for (const base of [IN_TRADER, PH_RETAILER]) {
    for (const b2b of [0n, P(25), P(50), P(99), HUNDRED]) {
      for (const pass of [0n, P(40), HUNDRED]) {
        for (const purchases of [0n, M(100000), base.purchases, M(9000000)]) {
          const inp = Object.assign({}, base, {
            b2bShare: b2b, pass: pass, purchases: purchases,
            costFlat: M(3000), costRegular: M(18000)
          });
          const r = D.compute(inp);
          for (const side of [r.flat, r.regular]) {
            assert.equal(
              side.receipts - side.purchases - side.inputTax - side.taxPaid - side.compliance,
              side.net,
              JSON.stringify({ b2b: String(b2b), pass: String(pass), purchases: String(purchases) })
            );
          }
          assert.ok(r.regular.creditUsed <= r.regular.inputTax);
          assert.ok(r.regular.creditUsed <= r.regular.outputTax);
          assert.equal(r.regular.unrecovered, r.regular.inputTax - r.regular.creditUsed);
        }
      }
    }
  }
});

/* ---------------- break-even ---------------- */

test("break-even B2B share is where regular overtakes the flat option", () => {
  const be = D.breakEven(IN_TRADER);
  assert.equal(be.kind, "cross");
  assert.ok(be.share > 0n && be.share <= HUNDRED);
  const below = D.compute(Object.assign({}, IN_TRADER, { b2bShare: be.share - 1n }));
  const at = D.compute(Object.assign({}, IN_TRADER, { b2bShare: be.share }));
  assert.ok(below.regular.net < below.flat.net, "one step below, the flat option still leads");
  assert.ok(at.regular.net >= at.flat.net, "at the break-even share, regular has caught up");
});

test("break-even reports the one-sided cases instead of inventing a share", () => {
  // Regular costs least at a 100% registered-buyer mix; a heavier compliance bill
  // there is what keeps the flat option ahead whatever the mix.
  const flatAlways = D.breakEven(Object.assign({}, IN_TRADER, {
    flatRate: 0n, purchases: 0n, costRegular: M(50000)
  }));
  assert.equal(flatAlways.kind, "flat-always");
  assert.equal(flatAlways.share, null);

  const regularAlways = D.breakEven(Object.assign({}, IN_TRADER, { flatRate: P(6), pass: HUNDRED }));
  assert.equal(regularAlways.kind, "regular-always");
  assert.equal(regularAlways.share, null);
});

/* ---------------- eligibility ---------------- */

test("turnover above the limit closes the flat option", () => {
  const inp = Object.assign({}, IN_TRADER, { sales: M(20000000) });
  assert.deepEqual(D.eligibility(inp), ["over-limit"]);
  const r = D.decide(inp);
  assert.equal(r.forced, true);
  assert.equal(r.winner, "regular");
});

test("a zero limit means no limit", () => {
  const inp = Object.assign({}, IN_TRADER, { sales: M(20000000), limit: 0n });
  assert.deepEqual(D.eligibility(inp), []);
});

test("inter-State outward supply bars composition in India only", () => {
  assert.deepEqual(D.eligibility(Object.assign({}, IN_TRADER, { interstate: true })), ["interstate"]);
  assert.deepEqual(D.eligibility(Object.assign({}, PH_RETAILER, { interstate: true })), []);
});

test("an ineligible business that would have saved money is told it has no choice", () => {
  const inp = Object.assign({}, IN_TRADER, { b2bShare: 0n, purchases: 0n, interstate: true });
  const r = D.decide(inp);
  assert.equal(r.winner, "regular");
  assert.equal(r.forced, true);
  assert.ok(r.flat.net > r.regular.net, "the flat option was the cheaper one, and is still barred");
});

/* ---------------- the verdict ---------------- */

test("decide reports the advantage as money and as a share of sales", () => {
  const r = D.decide(IN_TRADER);
  assert.equal(r.winner, "regular");
  assert.equal(r.diff, 8379661n);
  assert.equal(r.advantage, 8379661n);
  assert.equal(D.formatRate(r.advantageShare), "1.397");
  assert.equal(r.close, false);
});

test("a gap under half a percent of sales is flagged as too close to call", () => {
  const be = D.breakEven(IN_TRADER);
  const r = D.decide(Object.assign({}, IN_TRADER, { b2bShare: be.share }));
  assert.equal(r.close, true);
  assert.ok(r.advantage * 200n <= IN_TRADER.sales);
});

test("identical regimes are a tie, not a recommendation", () => {
  // Flat rate 0, no purchases, tax fully passed on: neither regime costs anything.
  const r = D.decide(Object.assign({}, IN_TRADER, { flatRate: 0n, purchases: 0n, pass: HUNDRED }));
  assert.equal(r.diff, 0n);
  assert.equal(r.winner, "tie");
  assert.equal(r.close, true);
});

/* ---------------- form input ---------------- */

test("parseInputs turns form strings into exact integers", () => {
  const out = D.parseInputs({
    market: "IN", category: "trader", sales: "60,00,000", b2b: "20", outRate: "18", purchases: "42,00,000",
    inRate: "18", flatRate: "1", limit: "1,50,00,000", pass: "0", costFlat: "", costRegular: ""
  });
  assert.deepEqual(out.errors, []);
  assert.deepEqual(out.value, IN_TRADER);
});

test("parseInputs reports every bad field and returns no value", () => {
  const out = D.parseInputs({
    market: "IN", sales: "", b2b: "120", outRate: "18", purchases: "oops",
    inRate: "18", flatRate: "1", limit: "", pass: "0", costFlat: "", costRegular: ""
  });
  assert.equal(out.value, null);
  assert.equal(out.errors.length, 3);
  assert.match(out.errors.join(" | "), /Annual sales/);
  assert.match(out.errors.join(" | "), /B2B share/);
  assert.match(out.errors.join(" | "), /Purchases/);
});

test("parseInputs rejects an absurd amount rather than computing with it", () => {
  const out = D.parseInputs({
    market: "IN", sales: "999999999999999999", b2b: "20", outRate: "18", purchases: "0",
    inRate: "18", flatRate: "1", limit: "0", pass: "0", costFlat: "", costRegular: ""
  });
  assert.equal(out.value, null);
  assert.match(out.errors.join(" "), /too large/);
});

test("an unknown market falls back to India, and interstate is ignored outside it", () => {
  const out = D.parseInputs({
    market: "ZZ", sales: "100", b2b: "0", outRate: "0", purchases: "0",
    inRate: "0", flatRate: "0", limit: "0", pass: "0", costFlat: "", costRegular: "",
    interstate: true
  });
  assert.equal(out.value.market, "IN");
  assert.equal(out.value.interstate, true);

  const ph = D.parseInputs({
    market: "PH", sales: "100", b2b: "0", outRate: "0", purchases: "0",
    inRate: "0", flatRate: "0", limit: "0", pass: "0", costFlat: "", costRegular: "",
    interstate: true
  });
  assert.equal(ph.value.interstate, false);
});

/* ---------------- the prefilled defaults ---------------- */

test("every market default parses, and every Indian category has a rate and a limit", () => {
  for (const code of Object.keys(D.MARKETS)) {
    const m = D.MARKETS[code];
    for (const k of ["symbol", "tax", "flat", "regular", "flatLower", "regularLower"]) {
      assert.ok(m[k] && m[k].length > 0, code + "." + k);
    }
    const raw = Object.assign({ market: code }, m.defaults, { b2b: m.defaults.b2b });
    const out = D.parseInputs(raw);
    assert.deepEqual(out.errors, [], code);
    const r = D.decide(out.value);
    assert.ok(r.winner === "flat" || r.winner === "regular" || r.winner === "tie", code);
    if (!m.categories) continue;
    for (const key of Object.keys(m.categories)) {
      const c = m.categories[key];
      assert.ok(c.label.length > 0, key);
      assert.ok(D.parseRate(c.flatRate) > 0n, key);
      assert.ok(D.parseMoney(c.limit) > 0n, key);
    }
    assert.ok(m.categories[m.defaults.category], "default category exists");
  }
});

/* ---------------- the rules corrected on 22 December 2026 ---------------- */

const RESTAURANT = Object.assign({}, IN_TRADER, {
  category: "restaurant", b2bShare: 0n, outRate: P(5), purchases: M(2400000), inRate: P(5), flatRate: P(5)
});

test("a restaurant under regular GST gets no input credit at 5%", () => {
  const r = D.decide(RESTAURANT);
  assert.equal(r.flat.net, M(3180000));       // 60,00,000 - 24,00,000 - 1,20,000 - 3,00,000
  assert.equal(r.regular.creditUsed, 0n);
  assert.equal(r.regular.unrecovered, M(120000));
  assert.equal(r.regular.net, 319428571n);    // 60,00,000 / 1.05 - 25,20,000
  assert.equal(r.winner, "regular");
  // the 5% added to the bill
  assert.equal(D.compute(Object.assign({}, RESTAURANT, { pass: HUNDRED })).regular.net, M(3480000));
});

test("a restaurant's one credit is 5% of the restaurant service it buys in", () => {
  const { regular } = D.compute(Object.assign({}, RESTAURANT, { sameLine: M(400000) }));
  assert.equal(regular.creditUsed, M(20000));
  assert.equal(regular.net, 319428571n + M(20000));
  // never more than the tax the suppliers charged
  const none = D.compute(Object.assign({}, RESTAURANT, { sameLine: M(400000), inRate: 0n }));
  assert.equal(none.regular.creditUsed, 0n);
});

test("at specified premises a restaurant takes full credit", () => {
  const { regular, flat } = D.compute(Object.assign({}, RESTAURANT, { specified: true, outRate: P(18), sameLine: M(400000) }));
  assert.equal(regular.creditUsed, M(120000));
  assert.equal(regular.unrecovered, 0n);
  assert.equal(flat.taxPaid, M(300000));
});

test("a trader's 1% skips exempt sales; a manufacturer's and a restaurant's does not", () => {
  const exempt = M(4000000);
  const trader = D.compute(Object.assign({}, IN_TRADER, { exempt }));
  assert.equal(trader.flat.taxPaid, M(20000));          // 1% of 20,00,000
  assert.equal(trader.flat.receipts, M(6000000));
  for (const [category, tax] of [["manufacturer", 60000], ["restaurant", 60000], ["services", 60000]]) {
    assert.equal(D.compute(Object.assign({}, IN_TRADER, { category, exempt })).flat.taxPaid, M(tax), category);
  }
  // regular GST: no tax on the exempt part either
  assert.equal(trader.regular.b2b, M(400000));          // 20% of the taxable 20,00,000
  assert.equal(trader.regular.buyerCredit, M(72000));
  assert.equal(trader.regular.b2cTaxable, 135593220n);  // 16,00,000 inclusive of 18%
  for (const side of [trader.flat, trader.regular]) {
    assert.equal(side.receipts - side.purchases - side.inputTax - side.taxPaid - side.compliance, side.net);
  }
  // exempt sales still count towards the turnover limit
  assert.deepEqual(D.eligibility(Object.assign({}, IN_TRADER, { exempt, limit: M(5000000) })), ["over-limit"]);
});

test("the lower State limit applies to goods and restaurants, not to s. 10(2A) services", () => {
  const c = D.MARKETS.IN.categories;
  for (const key of ["trader", "manufacturer", "restaurant"]) {
    assert.equal(D.parseMoney(c[key].limit), M(15000000), key);
    assert.equal(D.parseMoney(c[key].lowLimit), M(7500000), key);
  }
  assert.equal(D.parseMoney(c.services.limit), M(5000000));
  assert.equal(c.services.lowLimit, undefined);
  assert.equal(D.LOW_STATES.split(/, | or /).length, 8);
  const at = Object.assign({}, IN_TRADER, { limit: D.parseMoney(c.trader.lowLimit), sales: M(7500000) });
  assert.deepEqual(D.eligibility(at), []);
  assert.deepEqual(D.eligibility(Object.assign({}, at, { sales: M(7500000) + 1n })), ["over-limit"]);
});

test("parseInputs reads the new fields only where they apply", () => {
  const raw = {
    market: "IN", category: "restaurant", sales: "60,00,000", b2b: "0", outRate: "5", purchases: "24,00,000",
    inRate: "5", flatRate: "5", limit: "", pass: "0", exempt: "1,000", sameLine: "4,00,000"
  };
  const v = D.parseInputs(raw).value;
  assert.equal(v.exempt, M(1000));
  assert.equal(v.sameLine, M(400000));
  assert.equal(D.parseInputs(Object.assign({}, raw, { specified: true })).value.sameLine, 0n);
  const trader = D.parseInputs(Object.assign({}, raw, { category: "trader", specified: true })).value;
  assert.equal(trader.sameLine, 0n);
  assert.equal(trader.specified, false);
  const ph = D.parseInputs(Object.assign({}, raw, { market: "PH" })).value;
  assert.equal(ph.exempt, 0n);
  assert.equal(ph.category, "");
  assert.match(D.parseInputs(Object.assign({}, raw, { exempt: "70,00,000" })).errors.join(), /Exempt sales/);
  assert.match(D.parseInputs(Object.assign({}, raw, { sameLine: "25,00,000" })).errors.join(), /bought in/);
});

test("a restaurant starts with no buyers who claim the GST back", () => {
  // CGST Act s. 17(5)(b). At 20% the tool found Rs 57,143 a year for regular GST that is not there.
  assert.equal(D.MARKETS.IN.categories.restaurant.b2b, "0");
  const at = (b2bShare) => D.compute(Object.assign({}, RESTAURANT, { b2bShare })).regular.net;
  assert.equal(at(P(20)) - at(0n), 5714286n);
});

test("composition conditions the figures cannot settle are asked about", () => {
  const ask = (o) => D.cautions(Object.assign({}, IN_TRADER, { limit: M(15000000) }, o));
  assert.deepEqual(ask({ sales: M(7500000) }), []);
  assert.deepEqual(ask({ sales: M(7500000) + 1n }), ["state"]);
  assert.deepEqual(ask({ sales: M(7500000) + 1n, lowState: true }), []);
  assert.deepEqual(ask({ category: "restaurant", specified: true }), ["hotel"]);
  assert.deepEqual(ask({ category: "manufacturer" }), ["notified-goods"]);
  assert.deepEqual(ask({ category: "manufacturer", interstate: true }), []); // already closed
  assert.deepEqual(D.cautions(Object.assign({}, PH_RETAILER, { sales: M(9000000), limit: 0n })), []);
  assert.equal(D.MARKETS.IN.categories.services.interstateRule, "s. 10(2A)(b)");
});
