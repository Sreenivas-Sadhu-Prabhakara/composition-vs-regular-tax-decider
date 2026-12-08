/* Composition vs Regular Tax Decider — the browser interface.
   All arithmetic lives in Decider (assets/decider.js); this file only moves
   strings between the form and the page. No network calls, no storage. */
(function () {
  "use strict";

  var D = window.Decider;
  var MARKETS = D.MARKETS;
  var market = "IN";

  var FIELDS = ["sales", "b2b", "purchases", "pass", "flatRate", "limit",
    "outRate", "inRate", "costFlat", "costRegular"];

  function byId(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function setAll(sel, text) {
    var ns = document.querySelectorAll(sel);
    for (var i = 0; i < ns.length; i++) ns[i].textContent = text;
  }

  /* ---------- market and category chrome ---------- */

  function fillCategories() {
    var cats = MARKETS[market].categories;
    var sel = byId("category");
    sel.textContent = "";
    if (!cats) return;
    Object.keys(cats).forEach(function (key) {
      var o = el("option", null, cats[key].label);
      o.value = key;
      sel.appendChild(o);
    });
  }

  function applyMarket(prefill) {
    var m = MARKETS[market];
    var buttons = document.querySelectorAll("[data-market]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", String(buttons[i].dataset.market === market));
    }
    setAll(".cursym", m.symbol);
    setAll(".flat-name", m.flatLower);
    setAll(".reg-name", m.regularLower);
    byId("flat-name").textContent = m.flat;
    byId("reg-name-out").textContent = m.tax;
    byId("reg-name-in").textContent = m.tax;
    byId("h-flat").textContent = m.flat;
    byId("h-regular").textContent = m.regular;
    byId("h2-flat").textContent = m.flat;
    byId("h2-regular").textContent = m.regular;
    byId("category-field").hidden = !m.categories;
    byId("interstate-field").hidden = market !== "IN";
    fillCategories();
    if (prefill) {
      var d = m.defaults;
      FIELDS.forEach(function (k) { byId(k).value = d[k] || ""; });
      if (m.categories) byId("category").value = d.category;
      byId("interstate").checked = false;
    }
  }

  // Picking a category resets only the two figures it governs.
  function applyCategory() {
    var cats = MARKETS[market].categories;
    if (!cats) return;
    var c = cats[byId("category").value];
    if (!c) return;
    byId("flatRate").value = c.flatRate;
    byId("limit").value = c.limit;
  }

  /* ---------- rendering ---------- */

  function money(v) { return D.formatMoney(v, market); }

  function showErrors(errors) {
    var box = byId("errors");
    box.textContent = "";
    if (!errors.length) return;
    var note = el("div", "note");
    note.appendChild(el("strong", null, errors.length === 1 ? "Check this field" : "Check these fields"));
    var ul = el("ul");
    errors.forEach(function (e) { ul.appendChild(el("li", null, e)); });
    note.appendChild(ul);
    box.appendChild(note);
  }

  // Rows 1-6 are exactly additive: receipts - purchases - input tax - tax remitted
  // - compliance = what you keep, under either regime.
  var ROWS = [
    ["r-receipts-flat", "r-receipts-reg", function (r) { return [r.flat.receipts, r.regular.receipts]; }],
    ["r-purch-flat", "r-purch-reg", function (r) { return [r.flat.purchases, r.regular.purchases]; }],
    ["r-intax-flat", "r-intax-reg", function (r) { return [r.flat.inputTax, r.regular.inputTax]; }],
    ["r-tax-flat", "r-tax-reg", function (r) { return [r.flat.taxPaid, r.regular.taxPaid]; }],
    ["r-comp-flat", "r-comp-reg", function (r) { return [r.flat.compliance, r.regular.compliance]; }],
    ["r-net-flat", "r-net-reg", function (r) { return [r.flat.net, r.regular.net]; }],
    ["r-cost-flat", "r-cost-reg", function (r) { return [r.flat.taxCost + r.flat.compliance, r.regular.taxCost + r.regular.compliance]; }],
    ["r-lost-flat", "r-lost-reg", function (r) { return [r.flat.unrecovered, r.regular.unrecovered]; }],
    ["r-abs-flat", "r-abs-reg", function (r) { return [0n, r.regular.absorbed]; }],
    ["r-bc-flat", "r-bc-reg", function (r) { return [r.flat.buyerCredit, r.regular.buyerCredit]; }]
  ];

  function blank() {
    ROWS.forEach(function (row) { byId(row[0]).textContent = "—"; byId(row[1]).textContent = "—"; });
    byId("notes").textContent = "";
  }

  function reasonText(reason, inp) {
    var m = MARKETS[market];
    if (reason === "over-limit") {
      return "Your annual sales of " + money(inp.sales) + " exceed the " + money(inp.limit) +
        " limit you entered, so " + m.flatLower + " is not open to you — " +
        (market === "IN" ? "regular GST applies." : "VAT registration is mandatory.");
    }
    if (reason === "interstate") {
      return "You make inter-State outward supplies, which CGST Act s. 10(2)(b) bars from the composition scheme.";
    }
    return reason;
  }

  function render() {
    var raw = { market: market, interstate: byId("interstate").checked };
    FIELDS.forEach(function (k) { raw[k] = byId(k).value; });

    var parsed = D.parseInputs(raw);
    showErrors(parsed.errors);
    if (!parsed.value) {
      byId("verdict").textContent = "—";
      byId("verdict-sub").textContent = "Fix the fields above to see a recommendation.";
      blank();
      return;
    }

    var inp = parsed.value;
    var m = MARKETS[market];
    var r = D.decide(inp);
    var winnerName = r.winner === "flat" ? m.flat : m.regular;

    ROWS.forEach(function (row) {
      var v = row[2](r);
      byId(row[0]).textContent = money(v[0]);
      byId(row[1]).textContent = money(v[1]);
    });

    if (r.forced) {
      byId("verdict-k").textContent = "Not a choice you have";
      byId("verdict").textContent = m.regular;
      byId("verdict-sub").textContent = r.reasons.map(function (x) { return reasonText(x, inp); }).join(" ");
    } else if (r.winner === "tie" || r.close) {
      byId("verdict-k").textContent = "Too close to call";
      byId("verdict").textContent = winnerName + ", just";
      byId("verdict-sub").textContent = "The two land within " + D.formatRate(r.advantageShare) +
        "% of sales of each other (" + money(r.advantage) +
        " a year). Decide it on paperwork and on the invoices your buyers want, not on this figure.";
    } else {
      byId("verdict-k").textContent = "Choose";
      byId("verdict").textContent = winnerName;
      byId("verdict-sub").textContent = "It leaves you " + money(r.advantage) + " more a year — " +
        D.formatRate(r.advantageShare) + "% of sales.";
    }

    var notes = byId("notes");
    notes.textContent = "";

    if (!r.forced) {
      var be = r.breakEven;
      var line;
      if (be.kind === "cross") {
        line = "Break-even buyer mix: " + m.regular + " wins once " + D.formatRate(be.share) +
          "% or more of your sales go to registered buyers who claim the tax back. You entered " +
          D.formatRate(inp.b2bShare) + "%.";
      } else if (be.kind === "regular-always") {
        line = m.regular + " wins at every buyer mix on these figures, even selling only to consumers.";
      } else {
        line = m.flat + " wins at every buyer mix on these figures, even selling only to registered buyers.";
      }
      notes.appendChild(el("p", "hint", line));
    }

    notes.appendChild(el("p", "hint", "Tax and compliance cost you " +
      D.formatRate(r.flatCostShare) + "% of sales under " + m.flatLower + " and " +
      D.formatRate(r.regularCostShare) + "% under " + m.regularLower + "."));

    if (r.flat.unrecovered > 0n) {
      notes.appendChild(el("p", "hint", "The " + money(r.flat.unrecovered) + " of input tax on your purchases " +
        "is a dead cost under " + m.flatLower + ", because no input credit may be claimed."));
    }
    if (r.regular.buyerCredit > 0n) {
      notes.appendChild(el("p", "hint", "Your registered buyers would claim back " + money(r.regular.buyerCredit) +
        " of tax on your invoices. Under " + m.flatLower + " they claim nothing, which is what makes " +
        "them prefer a supplier in the regular regime."));
    }
    if (!r.forced && inp.limit > 0n && inp.sales > inp.limit - inp.sales / 10n) {
      notes.appendChild(el("p", "hint", "Your sales are within 10% of the " + money(inp.limit) +
        " limit. Cross it and the flat option closes" +
        (market === "IN" ? " from the day you cross it (CGST Act s. 10(3))" : "") + "."));
    }
  }

  /* ---------- wiring ---------- */

  function init() {
    applyMarket(true);
    document.querySelectorAll("[data-market]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.dataset.market === market) return;
        market = b.dataset.market;
        applyMarket(true);
        render();
      });
    });
    byId("category").addEventListener("change", function () { applyCategory(); render(); });
    FIELDS.forEach(function (k) { byId(k).addEventListener("input", render); });
    byId("interstate").addEventListener("change", render);
    byId("print").addEventListener("click", function () { window.print(); });
    byId("reset").addEventListener("click", function () { applyMarket(true); render(); });
    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
