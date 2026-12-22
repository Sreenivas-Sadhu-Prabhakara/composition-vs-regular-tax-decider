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
turnover (a trader, on taxable sales only) out of your own margin, and claim no input credit — the tax on your purchases is a dead
cost, and your registered buyers get a bill of supply they cannot claim against.

Under the **regular regime** the tax is a pass-through, but only for buyers who recover it. For
registered (B2B) buyers it is added on top and your pre-tax price holds. For consumers the shelf
price is what the market bears, so whatever share of the tax you cannot add on top is carved out of
the revenue you were already earning. Input tax is set off against output tax; credit above the
year's output tax is carried forward and is **not** counted as recovered. A restaurant outside
specified premises charges 5% and gets no input credit under regular GST either, apart from tax on
restaurant service it buys from another restaurant.

It also solves for the **break-even buyer mix** — the share of sales to registered buyers at which
the regular regime catches up — and says plainly when the two land too close together to call, or
when the flat option is not open to you at all.

## Who it's for

Sub-threshold small businesses and new registrants making the choice for the first time: traders,
small manufacturers, restaurants, service providers and retailers who have to pick a regime without
an accountant on retainer.

## The named rules it implements

Every rate, threshold and limit below is an **editable field** in the tool, prefilled and labelled
*check current rules*. The one exception is the 5% used for the credit on restaurant service bought
in, a constant in `assets/decider.js`. The tool makes no network call to look anything up.

| Rule | What the tool does with it | Prefilled default |
|---|---|---|
| **CGST Act s. 10** (IN) | A flat percentage of turnover in place of regular GST | — |
| **CGST Rules r. 7** (IN) | Composition rate. A manufacturer and a restaurant pay on all turnover in the State, a trader on taxable turnover only ([rule 7](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter2/rule7_v1.00.html)) | 1% goods · 5% restaurant |
| **Notification 11/2017-Central Tax (Rate)**, as amended (IN) | A restaurant under regular GST: 5% without input credit; 18% with credit only at specified premises ([CBIC FAQ](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)) | 5% · 18% |
| **[Notification 06/2026-Central Tax (Rate)](https://www.caalley.com/gst26/cgst-rate-notification-06.pdf)**, 27 October 2026, item 7(ii) (IN) | From 1 November 2026 a 5% restaurant may take credit on restaurant service bought from another restaurant not at specified premises. Its own field; empty means none | — |
| **CGST Act s. 10(2A)**, introduced for service providers by **Notification No. 2/2019-Central Tax (Rate)** (IN) | Composition option for a supplier of services or a mixed supplier | 6% |
| **CGST Act s. 10(1)** turnover limit (IN) | Above it the flat option closes and regular GST applies. Lower in Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland, Sikkim, Tripura and Uttarakhand, from 1 April 2019 ([Notification 14/2019-Central Tax](https://www.gstcouncil.gov.in/sites/default/files/2024-05/notfctn-14-central-tax-english-2019.pdf)) | ₹1,50,00,000 (goods/restaurant), ₹75,00,000 in those eight States · ₹50,00,000 (s. 10(2A) services) in every State |
| **CGST Act s. 10(4)** (IN) | A composition supplier neither collects tax nor claims input credit, and issues a bill of supply — so all input tax is a cost and registered buyers get no credit | — |
| **[CGST Act s. 10(2)(c)](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter3/section10_v1.00.html)**, and **s. 10(2A)(b)** for services (IN) | Inter-State outward supplies bar the scheme; tick the box and the option closes | — |
| **CGST Act s. 10(1)**, second proviso, and **s. 10(2)(e)** (IN) | Asked under the verdict, not tested: other services such as room rent above 10% of last year's turnover in the State or ₹5 lakh, for a restaurant at specified premises; and making ice cream, pan masala, tobacco, aerated water, or bricks and roofing tiles, for a manufacturer | — |
| **[CGST Act s. 17(5)(b)](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/acts/2017_CGST_act/active/chapter5/section17_v1.00.html)** (IN) | A registered buyer mostly cannot claim the GST on food and catering. Choosing Restaurant sets the share of sales to registered buyers to 0% | 0% for a restaurant |
| **CGST Act s. 10(3)** (IN) | Noted when sales are within 10% of the limit: the option lapses from the day it is crossed | — |
| **NIRC Sec. 116**, as amended by the **TRAIN Act (RA 10963)** (PH) | Percentage tax on gross sales for a seller outside VAT. It was 1% from 1 July 2020 to 30 June 2023 ([RA 11534](https://lawphil.net/statutes/repacts/ra2021/ra_11534_2021.html)) | 3% |
| **NIRC Sec. 24(A)(2)(b)**, [RA 10963](https://lawplayer.com/ph/act/ra-10963) (PH) | The 8% income tax replaces both the graduated income tax and percentage tax for a self-employed person who chooses it. The tool tells you to set the percentage tax rate to 0; it computes no income tax | — |
| **NIRC Sec. 109(1)(CC)** (PH), paragraph (BB) before [RA 11534](https://lawphil.net/statutes/repacts/ra2021/ra_11534_2021.html); also cited in [RA 11976](https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html) | VAT-exempt threshold; above it VAT registration is mandatory | ₱3,000,000 |
| **NIRC Sec. 106** (PH) | VAT rate, with input VAT creditable against output VAT | 12% |

Confirm the current rates before you file an option: the Philippine percentage-tax rate, for one, has
been changed temporarily before.

**If you used a version from before 22 December 2026, run your figures again.** It treated a
restaurant as charging 18% with full credit, counted GST on its bills as credit for registered buyers, used ₹1.5 crore as the limit in every State, and charged
a trader 1% on exempt sales too.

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
  outside that field. So do exempt goods you buy, which carry no tax.
- **Exempt sales** carry no tax under either regime for a trader. The buyer mix you enter applies to
  the taxable part. Reversal of credit on costs shared between taxable and exempt sales, such as rent,
  is not modelled.
- **Unused input credit is not treated as recovered.** Refund of accumulated credit — for exports or
  an inverted rate structure — is not modelled.
- **Left out entirely:** income tax of any kind, including the Philippine 8% income tax (a
  self-employed person who chooses it pays no percentage tax either); restaurant orders through Swiggy
  or Zomato, on which the operator pays the GST except at specified premises (CGST Act s. 9(5)); reverse charge; cess; interest and late fees; your cost of capital on credit carried
  forward; and the value of being able to issue a tax invoice beyond its effect on your buyer mix.
- **No network calls.** Every figure you type stays in your browser. Nothing is stored, uploaded or
  sent anywhere, and there is no analytics script.
- **Money is exact.** Amounts are held as whole paise or centavos in integer (BigInt) arithmetic and
  rounded half away from zero. No binary floating point touches a currency figure. Percentages are
  held to three decimal places.

## Licence

MIT — see [LICENSE](LICENSE).
