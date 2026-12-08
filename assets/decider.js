/* Composition vs Regular Tax Decider — pure logic, no DOM, no network.
   Money is BigInt paise/centavos. Percentages are BigInt with 3 decimal places
   (RS per 1%), so 18% is 18000n and 100% is HUNDRED. Every currency figure is
   rounded half away from zero to a whole paisa/centavo.
   Works as a browser global (window.Decider) and a CommonJS module. */
(function (root) {
  "use strict";

  var RS = 1000n;              // rate units per 1%
  var HUNDRED = 100n * RS;     // 100%
  var MAX_MONEY = 10n ** 15n;  // 10 lakh crore paise: far beyond any small business
  var CLOSE_DIVISOR = 200n;    // "close call" = the two options differ by <= 0.5% of sales

  // Prefilled rates and limits. Every one is shown in an editable field labelled
  // "check current rules": they are defaults, not a statement of today's law.
  var MARKETS = {
    IN: {
      currency: "INR", symbol: "₹", grouping: "indian", tax: "GST",
      flat: "Composition", regular: "Regular",
      // mid-sentence forms: lower-casing an acronym like VAT reads badly
      flatLower: "composition", regularLower: "regular GST",
      categories: {
        trader: { label: "Trader (buys and resells goods)", flatRate: "1", limit: "1,50,00,000" },
        manufacturer: { label: "Manufacturer", flatRate: "1", limit: "1,50,00,000" },
        restaurant: { label: "Restaurant (no alcohol served)", flatRate: "5", limit: "1,50,00,000" },
        services: { label: "Service provider or mixed supplier", flatRate: "6", limit: "50,00,000" }
      },
      defaults: {
        category: "trader", sales: "60,00,000", b2b: "20", outRate: "18", purchases: "42,00,000",
        inRate: "18", flatRate: "1", limit: "1,50,00,000", pass: "0", costFlat: "", costRegular: ""
      }
    },
    PH: {
      currency: "PHP", symbol: "₱", grouping: "western", tax: "VAT",
      flat: "Percentage tax", regular: "VAT",
      flatLower: "percentage tax", regularLower: "VAT",
      categories: null,
      defaults: {
        category: "", sales: "2,400,000", b2b: "20", outRate: "12", purchases: "1,500,000",
        inRate: "12", flatRate: "3", limit: "3,000,000", pass: "0", costFlat: "", costRegular: ""
      }
    }
  };

  // Parse a non-negative decimal string into a BigInt with `dp` decimal places.
  // "" -> 0n. Invalid or negative -> null. Extra digits round half-up. Commas ignored.
  function parseScaled(text, dp) {
    var t = String(text == null ? "" : text).trim().replace(/,/g, "");
    if (t === "") return 0n;
    var m = /^(\d*)(?:\.(\d*))?$/.exec(t);
    if (!m || (m[1] === "" && !m[2])) return null;
    var frac = m[2] || "";
    var v = BigInt((m[1] || "0") + (frac + "0".repeat(dp)).slice(0, dp));
    if (frac.length > dp && frac.charCodeAt(dp) >= 53) v += 1n; // '5'..'9'
    return v;
  }
  function parseMoney(t) { return parseScaled(t, 2); }
  function parseRate(t) { return parseScaled(t, 3); }

  // Integer division rounded half away from zero. d > 0.
  function divRound(n, d) {
    var neg = n < 0n;
    var a = neg ? -n : n;
    var q = (2n * a + d) / (2n * d);
    return neg ? -q : q;
  }
  // amount x rate%
  function pct(amount, rate) { return divRound(amount * rate, HUNDRED); }

  function group(digits, style) {
    if (style === "indian") {
      if (digits.length <= 3) return digits;
      return digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + digits.slice(-3);
    }
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  // 123456789n paise, "IN" -> "₹12,34,567.89"
  function formatMoney(minor, market) {
    var m = MARKETS[market] || MARKETS.IN;
    var neg = minor < 0n;
    var a = neg ? -minor : minor;
    var frac = (a % 100n).toString().padStart(2, "0");
    return (neg ? "−" : "") + m.symbol + group((a / 100n).toString(), m.grouping) + "." + frac;
  }
  // 10850n -> "10.85", 18000n -> "18"
  function formatRate(rate) {
    var neg = rate < 0n;
    var a = neg ? -rate : rate;
    var frac = (a % RS).toString().padStart(3, "0").replace(/0+$/, "");
    return (neg ? "−" : "") + (a / RS).toString() + (frac ? "." + frac : "");
  }
  // share of sales as a rate (3 dp); 0 when sales is 0
  function shareOf(part, whole) { return whole > 0n ? divRound(part * HUNDRED, whole) : 0n; }

  /* The two regimes, for one year.
     `sales` is what customers pay when no GST/VAT is added to the bill.
     Flat (Composition / percentage tax): bill the same amounts, pay flatRate on turnover out of
       pocket, claim no input credit.
     Regular (Regular GST / VAT): B2B buyers pay tax on top and claim it back, so the pre-tax price
       holds. B2C buyers pay the same shelf price unless `pass` (share of the tax that can be
       added on top) is above zero, so the tax inside that price comes out of the seller's
       revenue. Input tax on purchases is credited against output tax; credit above the year's
       output tax is carried forward and is NOT counted as recovered. */
  function compute(inp) {
    var sales = inp.sales, purchases = inp.purchases;
    var inputTax = pct(purchases, inp.inRate);

    var flatTax = pct(sales, inp.flatRate);
    var flat = {
      receipts: sales, outputTax: 0n, creditUsed: 0n, taxPaid: flatTax, inputTax: inputTax,
      unrecovered: inputTax, buyerCredit: 0n, purchases: purchases, compliance: inp.costFlat,
      taxCost: flatTax + inputTax
    };
    flat.net = sales - purchases - flat.taxCost - flat.compliance;

    var b2b = pct(sales, inp.b2bShare);
    var b2c = sales - b2b;
    var b2cGross = b2c + pct(pct(b2c, inp.outRate), inp.pass);          // what B2C customers pay
    var b2cTaxable = divRound(b2cGross * HUNDRED, HUNDRED + inp.outRate); // tax-inclusive -> pre-tax
    var b2bTax = pct(b2b, inp.outRate);
    var outputTax = b2bTax + (b2cGross - b2cTaxable);
    var creditUsed = inputTax < outputTax ? inputTax : outputTax;
    var absorbed = b2c - b2cTaxable; // revenue given up to keep B2C prices where they are
    var regular = {
      b2b: b2b, b2c: b2c, b2cGross: b2cGross, b2cTaxable: b2cTaxable, absorbed: absorbed,
      receipts: b2b + b2bTax + b2cGross, outputTax: outputTax, creditUsed: creditUsed,
      taxPaid: outputTax - creditUsed, inputTax: inputTax, unrecovered: inputTax - creditUsed,
      buyerCredit: b2bTax, purchases: purchases, compliance: inp.costRegular,
      taxCost: absorbed + (inputTax - creditUsed)
    };
    regular.net = sales - purchases - regular.taxCost - regular.compliance;

    return { flat: flat, regular: regular };
  }

  // The B2B share at which Regular catches up with the flat option, other inputs held.
  // Regular's net never falls as the B2B share rises, so a binary search over the share finds it.
  function breakEven(inp) {
    function gap(share) { // Regular minus flat
      var r = compute(Object.assign({}, inp, { b2bShare: share }));
      return r.regular.net - r.flat.net;
    }
    if (gap(0n) >= 0n) return { kind: "regular-always", share: null };
    if (gap(HUNDRED) < 0n) return { kind: "flat-always", share: null };
    var lo = 0n, hi = HUNDRED; // gap(lo) < 0 <= gap(hi)
    while (hi - lo > 1n) {
      var mid = (lo + hi) / 2n;
      if (gap(mid) >= 0n) hi = mid; else lo = mid;
    }
    return { kind: "cross", share: hi };
  }

  // Why the flat option is closed to this business (empty array = it is open).
  function eligibility(inp) {
    var reasons = [];
    if (inp.limit > 0n && inp.sales > inp.limit) reasons.push("over-limit");
    if (inp.market === "IN" && inp.interstate) reasons.push("interstate");
    return reasons;
  }

  function decide(inp) {
    var r = compute(inp);
    var reasons = eligibility(inp);
    var diff = r.regular.net - r.flat.net; // > 0: Regular leaves more
    var abs = diff < 0n ? -diff : diff;
    var winner = reasons.length ? "regular" : diff > 0n ? "regular" : diff < 0n ? "flat" : "tie";
    return {
      flat: r.flat, regular: r.regular, diff: diff, advantage: abs,
      advantageShare: shareOf(abs, inp.sales),
      winner: winner, forced: reasons.length > 0, reasons: reasons,
      close: reasons.length === 0 && abs * CLOSE_DIVISOR <= inp.sales,
      breakEven: breakEven(inp),
      flatCostShare: shareOf(r.flat.taxCost, inp.sales),
      regularCostShare: shareOf(r.regular.taxCost, inp.sales)
    };
  }

  // Raw form strings -> validated BigInt inputs. Returns { value, errors }; value is null on error.
  function parseInputs(raw) {
    var errors = [];
    function money(key, label, required) {
      var v = parseMoney(raw[key]);
      if (v === null) { errors.push(label + ": enter an amount such as 12,50,000 or 1250000.50"); return 0n; }
      if (required && v === 0n) errors.push(label + ": enter an amount above zero");
      if (v > MAX_MONEY) { errors.push(label + ": amount is too large"); return 0n; }
      return v;
    }
    function rate(key, label) {
      var v = parseRate(raw[key]);
      if (v === null || v > HUNDRED) { errors.push(label + ": enter a percentage from 0 to 100"); return 0n; }
      return v;
    }
    var market = raw.market === "PH" ? "PH" : "IN";
    var value = {
      market: market,
      sales: money("sales", "Annual sales", true),
      b2bShare: rate("b2b", "B2B share"),
      outRate: rate("outRate", "Tax rate on your sales"),
      purchases: money("purchases", "Purchases"),
      inRate: rate("inRate", "Tax rate on purchases"),
      flatRate: rate("flatRate", MARKETS[market].flat + " rate"),
      limit: money("limit", "Turnover limit"),
      pass: rate("pass", "Pass-through to B2C prices"),
      costFlat: money("costFlat", "Compliance cost (" + MARKETS[market].flat + ")"),
      costRegular: money("costRegular", "Compliance cost (" + MARKETS[market].regular + ")"),
      interstate: market === "IN" && !!raw.interstate
    };
    return { value: errors.length ? null : value, errors: errors };
  }

  var api = {
    RS: RS, HUNDRED: HUNDRED, MARKETS: MARKETS,
    parseMoney: parseMoney, parseRate: parseRate, divRound: divRound, pct: pct,
    formatMoney: formatMoney, formatRate: formatRate, shareOf: shareOf,
    compute: compute, breakEven: breakEven, eligibility: eligibility, decide: decide,
    parseInputs: parseInputs
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Decider = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
