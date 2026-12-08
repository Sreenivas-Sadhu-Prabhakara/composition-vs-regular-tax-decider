# Composition vs Regular Tax Decider

Compare a **flat tax on turnover** against the **regular credit-based tax** on your own figures:
the GST Composition Scheme versus regular GST in India, or percentage tax versus VAT in the
Philippines. It counts the input credit you give up and the registered buyers who get nothing to
claim back, and tells you which regime leaves you more money.

**Live tool:** <https://sreenivas-sadhu-prabhakara.github.io/composition-vs-regular-tax-decider/>

Part of [Open MSME](https://sreenivas-sadhu-prabhakara.github.io/openmsme/) — open-source software
for micro and small businesses in India and the Philippines.

## What it does

You enter annual sales, the share of those sales going to tax-registered buyers, your purchases
from registered suppliers, and how much of the tax you could add to consumer prices. The tool
costs both regimes over one year and compares them on a single figure — **what you keep**:

```
what customers pay you
  − purchases, before tax
  − tax your suppliers charge you
  − tax paid to the government (after input credit is set off)
  − compliance cost
  = what you keep
```

Under the **flat regime** you bill exactly what you bill today, pay the flat rate on your whole
turnover out of your own margin, and claim no input credit — the tax on your purchases is a dead
cost, and your registered buyers get a bill of supply they cannot claim against.

Under the **regular regime** the tax is a pass-through, but only for buyers who recover it. For
registered (B2B) buyers it is added on top and your pre-tax price holds. For consumers the shelf
price is what the market bears, so whatever share of the tax you cannot add on top is carved out of
the revenue you were already earning. Input tax is set off against output tax; credit above the
year's output tax is carried forward and is **not** counted as recovered.

It also solves for the **break-even buyer mix** — the share of sales to registered buyers at which
the regular regime catches up — and says plainly when the two land too close together to call, or
when the flat option is not open to you at all.

## Who it's for

Sub-threshold small businesses and new registrants making the choice for the first time: traders,
small manufacturers, restaurants, service providers and retailers who have to pick a regime without
an accountant on retainer.

## The named rules it implements

Every rate, threshold and limit below is an **editable field** in the tool, prefilled and labelled
*check current rules*. None is hard-coded; the tool makes no network call to look anything up.

| Rule | What the tool does with it | Prefilled default |
|---|---|---|
| **CGST Act s. 10** (IN) | A flat percentage of turnover in place of regular GST | — |
| **CGST Rules r. 7** (IN) | Composition rate for a manufacturer or trader of goods, and for restaurant service | 1% goods · 5% restaurant |
| **CGST Act s. 10(2A)**, introduced for service providers by **Notification No. 2/2019-Central Tax (Rate)** (IN) | Composition option for a supplier of services or a mixed supplier | 6% |
| **CGST Act s. 10(1)** turnover limit (IN) | Above it the flat option closes and regular GST applies | ₹1,50,00,000 (goods/restaurant) · ₹50,00,000 (s. 10(2A) services) |
| **CGST Act s. 10(4)** (IN) | A composition supplier neither collects tax nor claims input credit, and issues a bill of supply — so all input tax is a cost and registered buyers get no credit | — |
| **CGST Act s. 10(2)(b)** (IN) | Inter-State outward supplies bar the scheme; tick the box and the option closes | — |
| **CGST Act s. 10(3)** (IN) | Noted when sales are within 10% of the limit: the option lapses from the day it is crossed | — |
| **NIRC Sec. 116**, as amended by the **TRAIN Act (RA 10963)** (PH) | Percentage tax on gross sales for a seller outside VAT | 3% |
| **NIRC Sec. 109(BB)** (PH) | VAT-exempt threshold; above it VAT registration is mandatory | ₱3,000,000 |
| **NIRC Sec. 106** (PH) | VAT rate, with input VAT creditable against output VAT | 12% |

The Indian turnover limits are lower in some special category States, and the Philippine
percentage-tax rate has been changed temporarily before — confirm both before you file an option.

## Install and run

No build step, no dependencies, no server. Open `index.html` in a browser:

```sh
git clone https://github.com/Sreenivas-Sadhu-Prabhakara/composition-vs-regular-tax-decider
cd composition-vs-regular-tax-decider
open index.html          # macOS; or xdg-open index.html, or just double-click it
```

To run the tests over the decision logic (Node 18 or newer, no packages to install):

```sh
node --test
```

The logic lives in `assets/decider.js` as a pure module with no DOM and no network access. It works
both as a browser global (`window.Decider`) and as a CommonJS module, which is how the tests import
it. `assets/app.js` only moves strings between the form and the page.

## Scope and accuracy

This is an aid to a conversation with your accountant, **not tax advice**.

- **One year, one set of figures.** It does not model entering or leaving a regime part-way through
  a year, the date an option takes effect, or a limit breached mid-year.
- **It does not look rates up.** Every rate and threshold is a default you are expected to check and
  correct. Nothing in the tool asserts what today's law is.
- **Purchases means purchases from registered suppliers** that would carry creditable input tax,
  entered before that tax. Purchases from unregistered suppliers cost the same either way and belong
  outside that field.
- **Unused input credit is not treated as recovered.** Refund of accumulated credit — for exports or
  an inverted rate structure — is not modelled.
- **Left out entirely:** income tax of any kind, including the Philippine 8% income-tax option for
  small taxpayers, which is a separate choice from percentage tax versus VAT; reverse charge;
  state-specific thresholds; cess; interest and late fees; your cost of capital on credit carried
  forward; and the value of being able to issue a tax invoice beyond its effect on your buyer mix.
- **No network calls.** Every figure you type stays in your browser. Nothing is stored, uploaded or
  sent anywhere, and there is no analytics script.
- **Money is exact.** Amounts are held as whole paise or centavos in integer (BigInt) arithmetic and
  rounded half away from zero. No binary floating point touches a currency figure. Percentages are
  held to three decimal places.

## Licence

MIT — see [LICENSE](LICENSE).
