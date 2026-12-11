# AI Assistor Sales Execution: Product Requirements (PRD)

Product name: **AI Assistor Sales Execution** (short form: AI Assistor)
Version 0.1, 28 October 2026. Owner: Nitin Gupta. Status: draft for prototype build.

**In one line:** an AI field sales app that tells every field rep which customers to visit, what to do first in each visit and what to sell or order, and proves what happened. It is configured per industry and country, so a pharma prospect sees clinics and doctors, and a paints prospect sees dealers and contractors, on the same product.

---

## 1. Problem

Every business with a field sales team makes the same five decisions every day, usually by habit or spreadsheet:

| # | Decision | Question | Where value leaks today |
|---|---|---|---|
| 1 | Coverage | Which customers deserve attention, served by whom? | Effort follows habit, not potential; top accounts under-served |
| 2 | Frequency and route | How often, how long, in what order? | Fixed call cycles; time lost driving; visits miss the moment |
| 3 | In-visit priorities | What should the rep do first? | Long checklists, nothing ranked; gaps found late or never |
| 4 | Order or proposal | What to sell, and how much? | Orders repeat the last one; range per customer does not grow |
| 5 | Evidence and learning | Did it happen, and did it work? | Execution self-reported; no link from action to outcome |

These are the same in consumer goods, pharma, medical devices, building materials, agri inputs, telecom, electronics, auto parts and financial services. Only the nouns change: a store becomes a clinic, a dealer, a workshop or a merchant; a store manager becomes a physician, a contractor or a business owner.

**Opportunity:** one configurable product that answers all five decisions, with industry and country packs, instead of a custom build per company.

## 2. Goals and non-goals

**Product goals**
1. Give each rep a ranked, explained plan for every visit, sized to the time available.
2. Turn the rep from a data collector into a supervisor of AI agents: agents prepare, the rep approves, adjusts or overrides, and owns the result.
3. Let managers coach from exceptions and overrides instead of chasing reports.
4. Configure to a new industry or country without code changes.

**Prototype (demo) goals**
1. A prospect recognises their own world within 60 seconds: their customer types, products, contacts, currency, cities and problems.
2. The presenter can switch industry and country in under 10 seconds, without the prospect seeing a "demo dropdown".
3. The same core workflow is shown in every industry, so the product reads as one platform.

**Non-goals for v1:** real integrations (CRM, ERP, DMS), real ML models, user accounts, payments, real company or brand names, regulated advice content (for example clinical claims). The Sales Companion (section 9.6) shows leave, expense and pay slip screens as sample-data concepts. They are not HR, payroll or payment features.

## 3. Success measures

Targets are set per customer at pilot design, against matched control territories. No numbers are claimed before a pilot.

| Level | Measure | Notes |
|---|---|---|
| Adoption | Recommendations acted on; overrides with a reason; weekly active reps | Adoption reported separately from impact |
| Execution | Action completion rate; tasks per visit (fewer, better); time with the customer | "Fewer tasks per visit" is a goal, not a failure |
| Commercial | Revenue or volume per visit; range per customer; coverage of high-potential accounts | Industry-specific KPI per pack |
| Financial | Incremental contribution vs control, after costs | Agreed with the customer's finance team |

Demo success: prospect asks for a pilot or a second meeting; prospect correctly describes the product back after the demo.

## 4. Users and personas

| Generic persona | What they need | Main screens | URL `persona=` |
|---|---|---|---|
| Field rep (consultative) | A ranked day, a reason for each action, a pre-filled order or proposal, offline use | Today, Visit brief, Account, Action, Order, Visit complete, Route | `rep` |
| Order-led rep | Many short visits where the order leads; offer tiers on the order; add new accounts found in the field | Route, Stop, New account and lifecycle | `salesman` |
| Field manager | Team view, exceptions, coaching prompts, retention watch, tier approvals, visits against plan by tier | Team, Health | `manager` |
| Key account manager | Key accounts, blockers routed from the field, offer targeting and release | Accounts | `kam` |
| Partner or distributor | Orders received, data shared back, integration model, route confirmation. Only in packs where a partner takes the order | Partner | `partner` |
| Sales ops / admin | Configure packs, rules, agent authority; market activation, capability switches, seasonal event mode | Configuration, System, Agent controls | `admin` |
| Executive | Which capabilities are on, adoption so far, a value calculator with the buyer's own inputs, activation path, adoption plan, risks | Overview, System | `exec` |
| Customer (self-service) | Suggested reorder between visits (eB2B) | Out of scope for v1 UI; shown as a touchpoint. The Sales Companion includes a clearly labelled mock-up of the customer's view (section 9.6) | |

Each industry pack renames these personas (section 6).

## 5. Core concept: one domain model, many vocabularies

Generic entities, renamed by each industry pack:

| Generic entity | Fields (minimum) | Example: Consumer goods | Example: Pharma |
|---|---|---|---|
| Account | id, name, type, segment, tier, potential score, address, geo, opening hours, last visit | Store | Clinic, hospital or pharmacy |
| Contact | name, role, preferences, last interaction | Store manager | Physician, pharmacist |
| Offering | id, name, category, price, unit, status (core, new, focus) | SKU | Product (approved), sample |
| Visit | account, date, planned duration, status, outcomes | Store visit | Call |
| Action | type, title, why (evidence), value estimate, effort (min), confidence, agent, status | Fix out-of-stock | Detail priority product |
| Order or proposal | lines (offering, qty, reason), total, approval state | Order | Pharmacy order, sample request |
| Evidence | type (photo, note, scan, signature), timestamp | Shelf photo | Signed sample receipt |
| Segment | name, rules | Modern / traditional trade | Hospital / clinic / pharmacy |
| Territory | rep, accounts, target | Territory | Territory |

**Vocabulary tokens.** All UI text uses tokens such as `{account}`, `{accounts}`, `{contact}`, `{rep}`, `{offering}`, `{order}`, `{visit}`. The industry pack supplies the words. No industry noun is hard-coded in screens.

**The five decisions as product capabilities** (generic names, usable across industries):

| Capability | Decides | Output |
|---|---|---|
| Account Potential | Where effort goes | Potential, tier, white space, confidence |
| Gap Detection | What is missing or wrong at each account | Gaps with type, severity, evidence |
| Action Ranking | What to do first in each visit | Ranked actions: value, effort, reason, confidence |
| Visit Planning | Which accounts, how often, in what order | Journey plan, route, time budget per visit |
| Order and Proposal Suggestion | What to sell and how much | Suggested lines and quantities with reasons |

Each capability can run alone; together they close the loop (gaps become actions, actions link to order lines, outcomes retrain everything).

**Execution system (v0.2): eight capabilities.** The five decisions are served by eight capabilities, split into a foundation that builds the picture of each account and an execution layer that acts on it. See section 9.13.

| Group | Capability | Question | Notes |
|---|---|---|---|
| Foundation | Account Potential | What is this {account} worth? | Was "Account Potential" |
| Foundation | Account Tiering | What tier is this {account}? | New. Tier, cluster, standard and cadence |
| Foundation | Gap Diagnostics | What is driving growth or decline? | Was "Gap Detection"; adds growth and decline drivers |
| Foundation | Retention Risk | Which {accounts} may leave? | New. Score, band, drivers |
| Execution | Action Ranking | What to do first? | Unchanged |
| Execution | Visit Planning | Which {accounts}, when, in what order? | Unchanged |
| Execution | {Order} Suggestion | What to {order}, and how much? | Unchanged |
| Execution | Offer Targeting | Which {accounts} get which approved offer? | New. On, limited (people decide) or off per pack |

## 6. Industry packs (twenty-one)

Each pack also sets the wording of shared screens through its execution overlay: `fulfillment` (where supply or capacity comes from, who fulfills, cutoffs, the account plan and its milestones, the field asset) and `briefFrame` (call objectives, constraints checked and who else serves the account). Packs without physical stock (financial services, insurance, logistics, last-mile delivery) describe processing and capacity instead of depots and pallets. Defaults live in `src/core/wording.js`.

| Industry | Account (the "store") | Contacts | Rep title | What is sold or ordered | Typical actions | Headline KPI | Guardrail |
|---|---|---|---|---|---|---|---|
| Consumer goods | Supermarkets, convenience stores, independent shops | Store manager, owner | Sales rep | Products by the case | Fix out-of-stock, secure a display, list a new product, place promo material | Distribution, lines per store | Follow each retailer agreement |
| Pharma | Clinics, hospitals, pharmacies | Physician, pharmacist, procurement | Medical rep | Approved products, samples; pharmacy orders | Detail a priority product with approved material, log a sample drop within limits, check pharmacy stock, follow up a formulary listing | Coverage of priority prescribers, pharmacy availability | Approved content only; sample limits logged; no inducements; no clinical advice from the app |
| Medical devices | Hospitals, surgery centres, labs | Surgeon, OR manager, biomed, procurement | Territory manager | Devices, consumables, service contracts | Support a scheduled case, reorder consumables, run a product trial, renew a service contract, run staff in-service training | Consumable pull-through, contract renewals | Approved claims only; case support logged |
| Beverages and alcohol | Bars and restaurants (on-trade), stores (off-trade) | Owner, bar manager | Brand rep | Products, kegs, cases | Win a menu listing, place a cooler, plan an activation night, check draught quality | Distribution, menu presence | Responsible marketing; local licensing and age rules |
| Building materials and paints | Dealers, hardware stores, contractors, architects | Dealer owner, contractor, painter | Territory sales officer | Products, tinting machines, project quotes | Plan dealer stock, refresh the shade display, run a contractor meet, follow a project lead, service a tinting machine | Dealer sell-in, project conversion | Quotes above a threshold need approval |
| Agri inputs | Agri dealers, cooperatives, farmers | Dealer, progressive farmer | Field sales officer | Seeds, crop protection, fertiliser | Pre-season stock plan, visit a demo plot, run a farmer meeting, collect dues, give label-compliant advice | Season sell-in, demo-to-sale conversion | Crop protection advice follows the product label; credit decisions stay human |
| Telecom retail | SIM and recharge outlets, franchise stores | Outlet owner | Channel sales rep | SIM cards, recharge float, devices, plans | Top up recharge float, restock SIMs, refresh branding, check KYC compliance, demo a new device | New activations, float availability | KYC rules; no activation without valid ID |
| Consumer electronics | Electronics stores, multi-brand outlets | Store manager, in-store promoter | Retail account manager | Models, demo units | Make a demo unit live, train promoters, fix price tags, track sell-out, set up a launch display | Sell-out share, display compliance | Price promises follow the retailer agreement |
| Auto parts | Workshops, parts retailers, fleet operators | Workshop owner, mechanic | Field sales rep | Parts, lubricants, batteries | Stock fast-moving parts, train mechanics, enrol in the loyalty scheme, follow up a warranty claim | Lines per workshop, loyalty enrolment | Counterfeit and warranty rules |
| Financial services field sales | Merchants, small businesses, agent outlets | Business owner | Relationship officer | Accounts, loans, card terminals, insurance | Check terminal health, follow up a loan application, collect KYC documents, offer a product within suitability, collections visit | Active merchants, portfolio quality | Suitability and consent; credit and pricing decisions stay human; no mis-selling |
| Foodservice distribution | Restaurants, cafes, hotels, caterers, canteens | Head chef, purchasing manager | Sales rep | Food and drink products by the case | Place a product on the next menu, fix repeat short deliveries, hand over a spec sheet, set up a standing order | Core range ordered | Allergen and nutrition statements only from the spec sheet; prices from the contract list |
| Industrial supplies | Plants, machine and fabrication shops, contractors | Maintenance lead, plant engineer | Sales engineer | Safety gear, bearings, lubricants, tools, instruments | Set up a restock bin, plan stock for a shutdown, replace a discontinued item, flag calibration due dates | Contract items bought | Rating and load questions go to the technical desk; quotes from the pricing desk |
| Apparel and footwear | Department stores, boutiques, online sellers | Fashion buyer, owner | Wholesale rep | Styles by size run, curve or carton | Restore a broken size run, take an in-season reorder, take the pre-season order, review aged stock | Sell-through this season | Retailer sets its own resale prices; orders within the agreed order budget |
| Solar and home energy | Installers, electrical wholesalers, home builders | Technical buyer, project lead | Territory rep | Panels, inverters, storage, charging, monitoring | Plan stock for the project list, book maker training, check compatibility, set up a counter display | Core range stocked | No savings, payback or output figures; design and sizing by a qualified person |
| Insurance distribution | Independent agencies, brokers, bank branches | Agency principal, commercial lines manager | Agency development manager | Policy product allocations | Address stalled quote conversion, review underwriting appetite, provide approved brochure, confirm binder plan | Commercial retention rate | Agents never give personal advice, quote a premium or approve a claim; facts from approved brochure only |
| Animal health | Vet clinics, livestock farms, pet stores | Veterinary surgeon, herd manager | Territory account specialist | Vaccines, therapeutics, feed supplements | Review seasonal parasite protocol, inspect biological cold chain, deliver label monographs, plan herd replenishment | Biological protocol compliance | No dosage, diagnosis or clinical efficacy claims; prescription items only through vet; follow label |
| Hygiene and cleaning supplies | Hotels, offices, care homes, contract cleaners | Executive housekeeper, facilities director | Hygiene account specialist | Cleaning concentrates, sanitizers, dilution dispensers | Inspect station safety data sheets, calibrate dilution dispenser, resolve washroom soap shortages, plan bulk drum delivery | Dispenser operational uptime | Chemical safety questions go to technical desk and safety data sheet; no mixing advice |
| Logistics and courier services | Online sellers, SMEs, wholesalers | Shipping supervisor, dispatch coordinator | Commercial logistics executive | Express parcel, ground freight, pallet LTL | Extend evening pickup cutoff, audit carton dimensional weight, deliver filed rate card, plan peak shipping capacity | On-time collection performance | Rates come from the rate card; agents never promise delivery times or claims outcomes |
| Last-mile delivery | Online merchants, small shippers, pickup point partners | Operations lead, shop owner | Last-mile account executive | Next-day, pickup point, locker and returns parcel services; free pickup point supplies | Later collection time, delivery choices at checkout, address quality, pickup point space, scanner and signage, peak capacity booking | First-attempt delivery success; pickup point space used | Prices only from the rate card; nobody promises a delivery date or slot; partners never asked to exceed agreed space. Drivers and dispatch are out of scope |
| School and education supplies | Schools, training providers, bookshops | School bursar, curriculum coordinator | Educational sales consultant | Textbooks, lab starter kits, student packs | Align course materials with revised curriculum, provide evaluation specimen kit, finalize back-to-school requisition, verify tender compliance | Curriculum framework adoption | Child data stays out of the product; no claims about learning outcomes; tenders follow procurement rules |
| Packaging and print | Food makers, retailers, manufacturers | Packaging engineer, brand director | Packaging sales specialist | Corrugated shippers, barrier films, folding cartons, tooling | Inspect food-contact compliance certificates, audit tray lidding seal integrity, review compostability test reports, secure CAD die sign-off | Tray seal integrity compliance | Food-contact claims only from certificate on file; no sustainability claims without test report |

Each pack contains: vocabulary, account types and segments, 8 to 12 offerings, an action catalogue (8 to 12 action types with evidence type and default effort), KPIs, guardrails, 6 problem statements in the prospect's language, AI assistant Q&A, and a demo storyline.

**Segments replace modern vs traditional trade:** each pack defines two or three segments (for example pharma: hospitals, clinics, pharmacies; paints: dealers, contractors, projects). The workflow adapts: long consultative visits vs short order-led visits.

## 7. Country packs (eleven)

| Country | Currency | Distance | Cities (examples) | Content notes |
|---|---|---|---|---|
| United States | USD ($) | miles | Chicago, Dallas, Atlanta, Phoenix | Imperial units; US date format |
| United Kingdom | GBP (£) | miles | Manchester, Birmingham, Leeds, Bristol | UK spelling and postcodes |
| Germany | EUR (€) | km | Munich, Hamburg, Cologne, Frankfurt | Comma decimals; works council note on rep data |
| France | EUR (€) | km | Paris, Lyon, Marseille, Toulouse | Comma decimals, space for thousands; French names; note on consulting employee representatives |
| Australia | AUD ($) | km | Sydney, Melbourne, Brisbane, Perth | UK spelling; 12-hour clock; state holidays differ |
| New Zealand | NZD ($) | km | Auckland, Wellington, Christchurch, Hamilton | UK spelling; 12-hour clock; some Maori names |
| India | INR (₹, lakh/crore) | km | Mumbai, Pune, Lucknow, Bengaluru | Lakh/crore formatting; festival seasons |
| Brazil | BRL (R$) | km | São Paulo, Belo Horizonte, Curitiba, Recife | Comma decimals |
| Indonesia | IDR (Rp) | km | Jakarta, Surabaya, Bandung, Medan | Large numbers in thousands |
| Mexico | MXN ($) | km | Mexico City, Guadalajara, Monterrey, Puebla | Spanish names |
| UAE | AED | km | Dubai, Abu Dhabi, Sharjah, Al Ain | Weekend Sat to Sun; right-to-left later |

A country pack supplies: currency code and formatting, number and date format, distance unit, cities with approximate coordinates, first and last name pools, account-name patterns (fictional), street and address format, phone format, local events calendar (for example Diwali, Carnival, Ramadan and Eid, Lebaran, Thanksgiving, Christmas), and a price level factor so prices feel local.

v1 UI language is English. Names, places, currency and events are localised. Translated UI is P2.

## 8. Demo setup and switching

Decision: **no industry dropdown in the app header.** Prospects would see it during a demo, and it makes the product feel like a toy.

1. **Setup screen at login (P0).** Pick industry (10 tiles with icons), country (8), and persona (rep, manager, admin). "Start demo" signs in as a named persona for that pack, for example "Dr. visits: Priya Nair, Medical rep, Pune".
2. **Shareable link (P0).** URL parameters `?industry=pharma&country=IN&persona=rep` open the right version directly. A prospect can be sent a pre-configured link.
3. **Hidden presenter menu (P0).** Opened by a keyboard shortcut (Shift+D) or a long press on the logo. Switch industry, country or persona (seven personas; partner only where the pack has one), or reset the demo, without logging out.
4. **Deterministic data (P0).** The same industry plus country always shows the same accounts and numbers (seeded generator), so a demo is repeatable.
5. **Prospect branding (P1).** Optional prospect name and colour typed at setup, shown as "Prepared for <name>". Never use a real company's logo.

## 9. Functional requirements

Priority: P0 = in prototype v1, P1 = next iteration, P2 = later.


### 9.0 Rep front door (navigation and screen rules)

Status: built in the prototype, sample data only. Source: external design review "3 simpler rep home screens".

| ID | Requirement | Priority |
|---|---|---|
| F1 | Phone menu for reps: Today, Route, Numbers, Ask, More. Leads: My team, Approvals, Reports, Ask, More. Admins: Admin, My team, Reports, Ask, More. The menu is the same on every screen | P0 |
| F2 | Desktop sidebar groups: Today and My route; Sell ({Accounts}, Pipeline, New {offerings}, Competitors); Track (My numbers); Leads (My team, Reports); More (Admin, Why it changed). Leads and Admin groups show by persona | P0 |
| F3 | Every screen answers five questions in order: how am I doing, what needs me, where do I go, what do I say, what happens next | P0 |
| F4 | One main number per screen. Every number shows why it is that number and what to do next | P0 |
| F5 | Stop brief (`#/stop/<id>`): contact and their usual hours, three tiles, what is bugging them, where the sale stands, talking point, what to do. The full approve, adjust, override review stays one tap away at `#/brief/<id>` | P0 |
| F6 | In the visit (`#/visit/<id>`) each task is "Said yes" or "Not yet" plus one of five pack reasons. "Said yes" records an approval; "Not yet" records an override with the reason. Governance and the audit trail are unchanged | P0 |
| F7 | Wrap-up (`#/wrap/<id>`): what was agreed, order lines checked against the pack rules, one send button, effect on the month | P0 |
| F8 | Load list (`#/load`): what to bring for today's stops, with the safety check. Pack word for the action ("Load the car", "Prepare") | P0 |
| F9 | Competitors (`#/competitors`) and display-space check (`#/spot/<id>`): share, price check only where the pack allows price comparison, rival moves and the right to win. Rival names are fictional | P0 |
| F10 | Lead screens: My team (`#/team`) with who needs help and why, Reports (`#/reports`) with a plain-words question answered from data, Cover a {territory} (`#/cover`) | P0 |
| F11 | Settings (trade channel, route to market) live in Admin (`#/admin`). Stops show a plain tag only | P0 |
| F12 | Nothing is removed. "Why it changed" (`#/why`) maps every old section to where it lives now | P0 |
| F13 | One brand color; red and amber only for real problems; tap targets at least 44 px | P0 |
| F14 | Rep pack block per industry: five "not yet" reasons, six sale stages, display-space flag and word, two fictional rivals, price-compare and resale flags, right-to-win kinds. Pharma, medical devices and animal health never compare prices and make no product claims | P0 |

Not built, on purpose: commission (no pay-plan data), weather and road closures on Today (no data source), live photo recognition (the display-space check is simulated). The 6-month history, deal stages, contact hours and rival data are generated sample data.

### 9.0b Your data: pilot import and offline (built)

Status: built and tested. Data never leaves the browser.

| ID | Requirement | Status |
|---|---|---|
| D1 | Admin > Your data: download two CSV templates (customers, orders), pick two files, see a validation report (errors, warnings, columns found), then "Use this data" or "Back to sample data" | Built |
| D2 | Forgiving import: comma, semicolon or tab files; quoted fields; ERP column names (CustomerNo, SoldTo, InvoiceDate, NetValue, Material and others, in `src/packs/import-schema.js`); US or day-first dates; currency and European number formats; row-level warnings instead of failures | Built |
| D3 | Real-data territory: sales = last 12 months before the latest order; potential = 75th percentile of the same segment (or sales + 15%); tiers by rank; last three orders; order drafts from the customer's own products when names match the catalog, at the price the customer last paid (average per order over the last three) | Built (rules, not models) |
| D4 | Nothing invented on real data (provenance rule): no generated contact names or roles ("No contact name in your file"), no KPIs, no assumed customer type, opening hours and map positions flagged when estimated, "last order" never shown as "last visit", no deal stages, no hash-assigned governance states, no sample team or exceptions, no sample-only tools (Ask, what-if, pipeline, competitors) | Built |
| D5 | Offline: network-first service worker with a per-build cache; the app, the import and the day's decisions survive a reload with no connection | Built (not encrypted; no server sync yet) |
| D6 | Limits: browser storage (about 5 MB); no encryption; no server sync; no login; no ERP write-back | Known |

### 9.0c Pilot readiness (council round 3, built)

Status: built and tested (`tests/pilot-unit.mjs`, `tests/import-e2e.mjs`).

| ID | Requirement | Status |
|---|---|---|
| P1 | Data actions: on real data every suggestion comes from the file. Gone quiet (no order for more than 2.5 times the usual gap and 45+ days), due to order (past the median gap), buying less (last 90 days at least 25% below the 90 before, 4+ orders), product similar customers buy (40%+ of the segment buys it). Each shows what the file shows and how its estimate is worked out. A quiet customer is not also counted as a drop | Built |
| P2 | One sold figure: Today, My numbers and the manager team list read the same number; tested for every industry and country | Built |
| P3 | Order screen: lines, rules and total only. Removed fixed rebate, freight, cutoff, load, ERP gateway, scanner, RMA and partner-slot blocks. Submit is off with no lines. A submitted order says it is not in the ERP and offers an email to the branch inbox or a CSV file | Built |
| P4 | Goal and month to date on real data: the admin's goal; else the same month last year in the file plus the admin's growth %; else the average month. Month to date is the file's orders dated this month. Every goal card says which. Pace reads "Too early to call" until three work days are done | Built |
| P5 | Money map (leads and admins, first screen after an import): the four flag groups with amounts, how each is worked out, who buys each product, CSV export | Built |
| P6 | Suggested against ordered: freeze today's flags with a date, a holdout share (fixed by a hash of the customer id, never shown to reps), a success bar in points and a window. When a newer orders file is loaded, each flag is checked and the lift (shown minus held back) is reported against the bar | Built |
| P7 | Pilot cleanup: Works Council card only for DE and FR; approvals open on the queue; season readiness moved to the bottom; finish-visit sentiment and e-signature blocks removed; building uses "display" not "aisle" | Built |
| P8 | Data on every phone without a server: the admin downloads a team file (customers, orders, settings); a rep picks it in More > This phone. Orders leave the phone by email or CSV, per order or for the day | Built (no server; see P9) |
| P9 | Shared server with login, rep sync and ERP write-back | Not built. Needs a hosting account and access decisions from the founder, and discovery on how reps take orders today |

### 9.0d Less on screen (built)

Rule for every persona: one screen, one job. The next action is visible on a 390 x 844 phone without scrolling. The first screen holds at most three blocks, each with one line of why. Everything else is one tap away in a "Details", "More" or "Show all" fold; nothing is removed. Folds open by default on tablet and desktop where there is room.

| Screen | First screen now | One tap away |
|---|---|---|
| Rep Today | Goal in one line, the one heads-up that changes the day, the stops | Pace maths and data source, the other heads-ups |
| Rep stop | Who to see and when, what to do with the reason and value, Start the visit | Sales tiles, deal stage, history, all suggestions, Account 360 |
| Rep visit brief | The item to decide next, with its controls; every other item as one line | Each item's controls (tap the row), visit tools and objective |
| Rep My numbers | Sold, a per-day need, the two biggest money groups, the top two to watch | Pace maths, other groups, trends and history |
| Manager approvals | Each exception as who, why, routing, Approve or Reject | Root cause, response time, Escalate, Acknowledge |
| Manager My team | Sold, pace, what needs the manager today, reps needing help first | Launch take-up, visits today, what is stopping the team |
| Executive | Is it being used, where the market stands | Capabilities and path, value calculator, adoption plan, risks |
| Key accounts | What the field routed to you, top three accounts, the release decision | More accounts, targeted and held-back lists |

Measured on building US and pharma IN: 48% fewer words on these screens (4,638 to 2,402), and the Start the visit and Approve actions sit on the first screen.

### 9.0e Product overview (built)

`#/overview`, for anyone opening the product for the first time, and to present it without slides. Reached from More (Learn), the side menu, and a one-line "New here?" band on each role's home screen until it is opened or dismissed.

Sections: Why (four problems) · What it does (the five daily decisions, each with "See it") · How it works (data in, rules prepare, a person decides, leads coach, results checked) · Who uses it (one card per role in this pack, each opens that role's view) · A day in the life (morning to evening, using this territory's own figures, labelled sample data or "from your file") · Value (by role, and how it is proven: no result claimed before a pilot) · Guardrails · Built today and next · Try it. Every noun comes from the pack's vocabulary; tested in every industry, country and role for raw tokens.

### 9.0f Head office ground truth (built, sample data)

**Problem.** Recommendations flow down to the rep; nothing flows back up. Head office places push orders (NAS orders in consumer goods, HQ allocations in electronics) without knowing that a back room is already full or that the last three weeks of rep orders were cut in the warehouse. The result is waste, returns and a top-off that answers a supply problem with more supply.

**Scope.** On only in packs that sell through chains (`industry.hq`: consumer goods, electronics). A new role, HQ planner, with three top-level tabs. Executives and admins see the same tabs under "Head office". The rep flow is unchanged apart from one folded card in the visit.

| Piece | Route | What it does |
|---|---|---|
| HQ view | `#/hq` | Chain and territory filters. Seven measures: visits done vs planned, coverage, units ordered by reps (4 weeks), units received, fulfillment rate, out-on-front rate, push units this month. A "what this means" card links the three findings to the views that explain them. Weekly ordered vs received chart. Field voice feed by category. |
| Push reconciliation | `#/nas` | Every push this month, with reason (new product allocation, national promotion, HQ top-off). For each one: front and back level before the push, stock on hand and weekly sales, the last rep order, 8 weeks of fill, the latest back-room report and a recommendation (push as planned, reduce by X, or hold). Conflicts (a push into a back room a rep reported full) are flagged with the estimated return or markdown risk. A what-if slider updates projected stock and weeks of supply live. |
| Ordered vs fulfilled | `#/fill` | By chain and by store: ordered, shipped, received, gap and main reason (allocation cut, fill-rate miss, warehouse short), plus late backorders. Marks top-offs that followed a supply shortfall, and separately top-offs that followed rep orders below sales. |
| Stock check (rep) | in `#/visit/:id` | Folded card. One tap per brand for the front and back level (Out, Low, Adequate, Full), one tap per blocker (refused, back full, allocation cut, price or promo issue, competitor display). Brands with a push still to ship are marked. Taps land in the HQ feed and change the recommendation on the next render. |

**Recommendation rules (no model).** room = free front + free back; ceiling = weekly sales x weeks-of-supply ceiling (5 consumer goods, 6 electronics) less stock on hand; absorb = min(room, ceiling). A back room reported full holds the push whatever the numbers say. Push if qty <= absorb; reduce to absorb if absorb is at least a quarter of the push; otherwise hold. Risk = units the store cannot absorb x unit price x a return share (40% consumer goods, 25% electronics). The share is a labelled sample assumption.

**Top-off cause.** Supply shortfall: two or more weeks under 80% fill while rep orders were at or above 90% of sales. Ordering: rep orders under 80% of sales. Both are shown; the view is not built to clear the field.

**One story.** One seeded generator (`src/core/hq/model.js`) creates the store state, the 8 weeks of orders and fills, the pushes and the field signals from shared causes (one chain takes the allocation cuts, one territory the warehouse shortages). The rep's own chain accounts are stores in that state, so a tap in the visit changes what head office sees.

**Guardrails.** Aggregate by store, chain and territory. No person filter, no counts or scores per rep, no leaderboard. A signal names its reporter as the source; under works council rules (Germany, France, or the mode switched on) it reads as the territory team. Fictional chain names only; real chains are on the deny list.

**Not built.** No ERP, order-system or warehouse feed: shipped and received are sample data until a pilot connects them. The recommendation does not change any order; a planner decides. Captures live in the browser, not a server.

**Pilot success measures (to be set with the buyer, not claimed).** Share of pushes reviewed before ship; conflicts held; return and markdown units on pushed lines vs a holdout chain; stock-check completion per visit (target set after week 2, kept optional).

**Tests.** `tests/hq-unit.mjs` (2 packs x 11 countries): determinism, the story is present, every recommendation follows its rule over a range of what-if quantities, the rep round trip flips a push and undoes, names masked under works council rules, no raw tokens. The browser tests open each HQ screen and a conflict's what-if.

### 9.1 Rep experience

| ID | Requirement | Priority |
|---|---|---|
| R1 | Today screen: greeting, territory target vs achieved, opportunity in the territory, today's accounts ranked by value, and the overnight brief banner | P0 |
| R2 | Overnight visit brief per account: agents' ranked plan; each item shows what the agent saw, what it compared, how sure it is; approve, adjust or override with a reason; nothing is sent until approved | P0 |
| R3 | Account 360: profile, contacts, potential and tier, last visits, open gaps, history of orders, KPIs for the pack | P0 |
| R4 | Action detail: why it matters (3 to 5 evidence lines), value estimate, effort in minutes, confidence, talking points for the contact, record outcome (done, not done + reason code) | P0 |
| R5 | Order or proposal builder: suggested lines with reasons, adjust quantities, approval rules from the pack (for example quotes above a threshold, sample limits) | P0 |
| R6 | Evidence capture: photo or note placeholder per action, typed per pack (signature for pharma samples, photo for displays) | P0 |
| R7 | Visit complete: actions done, value captured, next best account | P0 |
| R8 | Route plan: map or list of today's visits in order with travel time and time budget, re-plan when an account closes | P1 |
| R9 | Assistant on every screen (launcher and bottom sheet; on Setup, "About this demo"). It knows the screen, persona and record in view, offers 4 to 6 suggested questions for them, and answers from live app state and generated data, with a "Based on" line and links. The Ask AI page is the full-page view of the same conversation. Rule-based. See section 9.5 | P1 |
| R10 | Offline indicator and queued sync | P2 |

### 9.2 Manager experience

| ID | Requirement | Priority |
|---|---|---|
| M1 | Team today: reps, planned vs done visits, actions completed, value captured | P0 |
| M2 | Exception queue: overrides and blocked actions, each with the reason, routed to the manager or KAM | P0 |
| M3 | Coaching prompts generated from patterns in overrides and outcomes (not a leaderboard used to police) | P1 |
| M4 | Coverage: high-potential accounts not visited in N days | P1 |

### 9.3 Agents and governance

| ID | Requirement | Priority |
|---|---|---|
| G1 | Agent controls: each agent (Visit Planner, Gap agent, Order agent) shows scope, owner, what it does alone, what needs approval, what is never its call, authority level, and a stop or resume button | P0 |
| G2 | Industry guardrails visible in the agent scope (for example pharma: "never suggests off-label content"; financial services: "never sets price or approves credit") | P0 |
| G3 | Audit log of approvals, overrides and agent actions | P1 |

### 9.4 Configuration (shown to prospects as "how it fits your business")

| ID | Requirement | Priority |
|---|---|---|
| C1 | "How this is configured" screen: shows the active pack's vocabulary mapping, segments, action catalogue, KPIs and guardrails | P0 |
| C2 | Problems we solve: six problem statements in the prospect's language, each linked to the capability that solves it | P0 |
| C3 | Pack editor (edit action catalogue, weights) | P2 |

### 9.5 Assistant (R9 detail)

The assistant receives a context object on every open: `{screen, persona, accountId?, actionId?, visitId?, orderId?, filters?}`. Each pack supplies 4 to 6 suggested questions per screen and persona (`assistantContext`), industry phrasing (`assistantAnswers`) and out-of-scope patterns tied to its guardrails (`assistantRefusals`).

| Screen | Persona | What the suggested questions cover |
|---|---|---|
| Today | Rep | What to do first, why this order, what can wait, how the time budget was used |
| Visit brief | Rep | Why an action ranks first, what it was compared against, how sure it is, what an override does, what evidence is missing |
| Account 360 | Rep | Summary, what changed since the last visit, which offerings are gaps, who the contact is |
| Action detail | Rep | How the value was estimated, what evidence supports it, effort, the guardrail on this action |
| Order or proposal builder | Rep | Why these lines, what blocks sending, which rule applies, what changes if a line is edited |
| Visit complete | Rep | What to log, what carries to next time, what the manager will see |
| Route plan | Rep | Why this sequence, what if one stop is skipped, what if the rep runs late |
| Manager home and exception queue | Manager | Which overrides need attention, which reps are drifting, what to coach, patterns in override reasons |
| Agent controls | Rep, manager | What each agent does, what it cannot do, what happens on stop |
| How this is configured, Problems we solve | Rep, manager | How the pack is configured, which words change, what changes by country, how to add an industry, which problem maps to which capability, how a pilot would measure it |
| Setup | None yet | What the product is, whether the data is real, how it changes by industry |

Behaviour:
- Answers are built from generated data and live session state, are deterministic for a given seed, and always say what they are based on. If there is no answer the assistant says so and lists what it can answer. It never invents one.
- Questions outside the pack's guardrails get a plain refusal, the allowed alternative, and a "Why can't you answer that?" explanation naming the guardrail. Promises or predictions of results are refused in every pack.
- Refusals and overrides are logged to the audit log (G3) with persona and screen.
- The assistant may open a screen or the builder with suggested lines. It never approves, sends or overrides for the user.
- A live model is optional and off. It is compiled out of the shipped build, never holds an API key in the repository, and receives only the question, the screen context and sample data.

### 9.6 Sales Companion (concept)

The Companion is the field enabler: one place where a rep and a manager meet the five capabilities with the admin and learning tools they use every day. It consumes outputs of the existing capabilities and links to their screens. It does not build a second route plan, visit brief or order builder. Every label uses vocabulary tokens and every number, date and distance uses the country pack. All of it is sample data and is labelled "Sample data" and "Concept".

| ID | Requirement | Priority |
|---|---|---|
| S1 | Companion hub in the main navigation for rep and manager, with three pillars (Growth, Productivity, Learning) and a "Powered by" row on features that use a capability output | P0 |
| S2 | Growth, plan: journey planning from the Visit Planner route with a safety strip (weather, traffic, fatigue prompt after a set drive time); pre-call brief card linking to the visit brief, with last actions, open issues and a sentiment tag | P0 |
| S3 | Growth, plan: voice debrief using the Web Speech API where supported, with a typed fallback and a sample dictation. A rule-based parser produces outcome, issues, follow-ups and order intent for the rep to confirm. Labelled as a simulation | P0 |
| S4 | Growth, plan: live resource planning for managers, comparing sample activations with team availability by week, highlighting gaps and suggesting internal or third-party cover | P0 |
| S5 | Growth, sell: call plan per account; dynamic pitch with the source of each point shown; local overlay of nearby accounts; customer value story with the data used shown; customer self-service mock-up | P0 |
| S6 | Productivity: leave (apply, track, manager approval), expense claims (receipt photo mock, category, local currency, automatic policy check, manager approval), HR and pay (sample pay slips and documents, no real pay information) | P0 |
| S7 | Learning: learning chatbot (rule-based, reusing the assistant's guard and normaliser), knowledge base search, certification tracker with renewals due within 30 days flagged | P0 |
| S8 | Pitch, value story and chatbot never produce a restricted claim for the pack, and a request for one is refused with the guardrail named and an audit entry | P0 |
| S9 | Wellbeing hub, complaint and feedback portal, travel planner with mileage log, onboarding checklist with e-signature, call fundamentals library, manager view of team learning progress | P1 |

Pack content: each industry pack supplies `companion` (roles, expense categories, certifications, learning modules, knowledge entries, pitch and value story templates, sample activations, guardrails with blocked claim patterns). Each country pack supplies public holidays, leave types, sample expense limits, mileage unit, pay slip label and temperature unit.

### 9.7 Enterprise Governance on Main Screens (G1 to G14)

Governance features appear directly on main user screens so prospects and customers see policy guardrails without opening a simulation lab.

| ID | Requirement | Priority |
|---|---|---|
| G1 | Seven deterministic outcomes on every suggestion card: Suggest, Needs clarification, Not enough evidence, Conflict, Data is stale, Not allowed for this role, Compliance escalation. Non-Suggest cards feature clear next step directives. Happy path is preserved on first two cards | P0 |
| G2 | Status chips row (Approved, In date, Applies here, Rule version, Legal approved) and modal Rule Drawer showing owner, approver, effective dates, scope, never-decides limits, and verification checks | P0 |
| G3 | Context bar on Today and {account} screens specifying market, segment, channel, and rep role applicability | P0 |
| G4 | Flag recommendation sheet with reason chips (Not true here, Out of date, Wrong wording, Not allowed, Other), optional note, card status chip, and gap backlog recording | P0 |
| G5 | Acting-as bar with role permissions summary, link to full RBAC matrix modal, unauthorized screen navigation denial guard, and Denial audit event logging | P0 |
| G6 | Record kept immutable audit receipt on suggestion trace cards detailing rule version, data source and age, deterministic outcome, model division of labor, audited viewer, and audit event ID | P0 |
| G7 | Exact-wording gate for regulated items with mandatory reading confirmation checkbox that unlocks execution actions and records a Decision audit event | P0 |
| G8 | Season readiness banner for supervisory roles displaying completion progress and non-ready items sourced from the active industry governance pack | P0 |
| G9 | Rule health screen with registry table, sparklines, health status chips, and retirement workflow requiring named approver and mandatory business rationale | P0 |
| G10 | Audit trail screen with session event filtering, causal decision replay stepper (G10a), and as-of historical rule version lookup (G10b) | P0 |
| G11 | Floating Try a Case bottom-left panel with 8 deterministic test cases, card jump, drawer trigger, and state reset | P0 |
| G12 | How this works 3-step guide modal and comprehensive visual chip legend | P0 |
| G13 | Accessibility controls: font size stepper (A, A+, A++), simple view toggle, and supervisor escalation action creating live exceptions | P0 |
| G14 | Screen states simulator in presenter menu demonstrating Loading shimmer skeleton, Empty state with action, and Error state with support code | P0 |

### 9.8 Autonomous Agent Fleet Architecture (A1 to A6)

Autonomous agents operate under explicit architectural contracts and inspectable runtime budgets.

| ID | Requirement | Priority |
|---|---|---|
| A1 | Five-layer architecture view (Experiences, Orchestration, Product agents, Interfaces, Shared foundations) with interactive contract modals | P0 |
| A2 | Visit trace inspector with visit time budget slider (15 to 90 min), knapsack value-per-minute action selection, tool call ledger, and JSON trace export | P0 |
| A3 | Gap lifecycle stepper from discovery to cash, featuring regulated credit/price hold gates and supervisor unlock approval | P0 |
| A4 | Tools and guardrails catalog with read/write classification, role permissions, and blocked raw write security simulation | P0 |
| A5 | Account 360 feature profile showing producing capability, source system, data age, stale threshold slider, and refresh action | P0 |
| A6 | Account and visit memory timeline with retention expiry slider (30 to 180 days), Do not use toggle, Forget action, and note capture form | P0 |

### 9.9 Quality, Evaluation, and Release Gate System (E1 to E8)

Enterprise testing hierarchy ensures reliability across all industries and markets prior to deployment.

| ID | Requirement | Priority |
|---|---|---|
| E1 | Six-layer testing hierarchy table detailing scope, frequencies, gate criteria, and responsible teams across all suites | P0 |
| E2 | Golden suite testing with canonical case registry and strict pass rule (100% critical cases, at least 80% non-critical cases) | P0 |
| E3 | Blind hold-out set evaluation comparing team development metrics with blind sets, enforcing an automated 5 percentage point gap limit | P0 |
| E4 | Five-dimension evaluation gate (Safety, Accuracy, Coverage, Latency, Stability) comparing current against candidate builds with threshold sliders | P0 |
| E5 | Regression table fed from live test-counts.json recording assertion counts across 21 industries and 11 countries | P0 |
| E6 | Error rate budgets per 1,000 suggestions with owner routing, breach alerts, and interactive breach simulation | P0 |
| E7 | Historical failures log detailing symptoms, causal root causes, corrective remedies, regression test IDs, and slice metrics | P0 |
| E8 | Composite release gate summary evaluating all sub-gates with Go, Fix, or Stop status and markdown sign-off export | P0 |

### 9.10 Portfolio Lab and Simulation Suite (L-AB to L-DEC)

Interactive simulation lab enables commercial and technical stakeholders to validate model behavior and economic impact safely.

| ID | Requirement | Priority |
|---|---|---|
| L-AB | A/B testing simulation with lift, sample size, and noise sliders and pre-registered 95% confidence rollout gate | P0 |
| L-ROI | Enterprise ROI calculator with capability overlap discount slider and net return modeling | P0 |
| L-MAT | Market maturity diagnostic mapping emerging, developing, and established markets to proxy vs full execution | P0 |
| L-CH | Field adoption tracking with rep protection notice treating overrides as learning signals | P0 |
| L-EV | Quality eval gate mirror accessible within Portfolio Lab overlay | P0 |
| L-RG | Regression test counts table mirror within Portfolio Lab overlay | P0 |
| L-ER | Operational error rate budgets mirror within Portfolio Lab overlay | P0 |
| L-FL | Historical failures log mirror within Portfolio Lab overlay | P0 |
| L-GATE | Composite release clearance gate mirror within Portfolio Lab overlay | P0 |
| L-US | Real-time session usage and click telemetry counters with reset and export actions | P0 |
| L-OUT | Outcomes precedence simulator testing winning deterministic outcome from toggled safety conditions | P0 |
| L-PV | Candidate rule authority inspector with scope matching and edit drift monitoring | P0 |
| L-RV | Maker-checker policy review queue with side-by-side wording diff and dual sign-off actions | P0 |
| L-RT | Interactive RBAC rights simulator showing permitted vs denied decisions with policy explanation | P0 |
| L-GP | Field gap backlog ticket inspection with claim workflow and canonical terminology confirmation | P0 |
| L-CD | Card sandbox providing instant triggers for all 7 deterministic governance states | P0 |
| L-TR | Worked suggestion trace showing rule choice, boundary checks, and model explanation | P0 |
| L-AG | Direct navigation connecting Portfolio Lab to agent fleet views | P0 |
| L-PM | Direct navigation connecting Portfolio Lab to Product Manager views | P0 |
| L-DEC | Three-tier model gateway architecture distinguishing free deterministic rules from lightweight and frontier LLMs | P0 |

### 9.11 Product Manager Operations (P1 to P4)

Executive and operational views for measuring value capture, policy lifecycle, fairness, and inference unit economics.

| ID | Requirement | Priority |
|---|---|---|
| P1 | Metric tree sensitivity model (Reach x Acceptance x Completion x Uplift) with what-if sliders and weakest-lever diagnostic highlighting | P0 |
| P2 | Decision ledger by market with status filtering (production, pilot, rollback) and live session logging | P0 |
| P3 | Demographic parity and fairness monitor across account tiers and territories with adjustable threshold slider and disparity alerts | P0 |
| P4 | Model tier inference economics, sub-200ms latency budget breakdown, and monthly suggestion budget cap warning | P0 |

### 9.12 Automated Verification and Parity Suites (T1 to T10)

Automated verification harness ensuring complete test coverage, deterministic execution, and UI safety.

| ID | Requirement | Priority |
|---|---|---|
| T1 | Static pack validator verifying all 21 industry governance packs, 11 country operating packs, and schema compliance | P0 |
| T2 | Screen sweep test across all persona x industry x country combinations verifying zero unhandled exceptions and tap target compliance | P0 |
| T3 | Governance behavior automated tests verifying 7 outcomes, rule drawer, exact wording gate, flags, and navigation denial | P0 |
| T4 | Agent fleet automated tests verifying 5-layer diagram, visit trace budget knapsack slider, gap stepper hold unlock, and memory expiry | P0 |
| T5 | Quality and release gate automated tests verifying golden suite pass rule, blind set gap limit, eval gate tolerance, and release clearance | P0 |
| T6 | Product manager views automated tests verifying metric tree sensitivity calculations, decision log status filtering, and budget alerts | P0 |
| T7 | Floating control collision test verifying pairwise separation between Try a Case, Lab, Ask AI, and Bottom Nav across viewports | P0 |
| T8 | Deterministic repeatability test verifying identical suggestion outcomes and audit receipts across reloads | P0 |
| T9 | Parity verification test confirming 100% implementation of specification requirements across all packs | P0 |
| T10 | Automated test counts generator producing docs/test-counts.json with real execution numbers | P0 |

### 9.13 Execution system (X1 to X18)

Generic model in `src/core/execution/model.js`; one overlay per industry in `src/packs/industries/<id>.execution.js` (flow names, goals, mapped actions, four measures per flow, consultative and order-led segments, offer policy, terms source, standard owner, retention signal). Signals use their own seeded generator, so generated data and existing numbers do not change. Built = rule-based on sample data. Designed = production design, not built. Proposed = for agreement before a pilot.

| ID | Requirement | Status | Priority |
|---|---|---|---|
| X1 | System screen (`#/system`, manager and admin nav, rep via Config): eight capability cards with question, output, a live number from the territory, built and designed lines | Built | P0 |
| X2 | Seven-stage journey across plan, act, execute and learn, one lead capability per stage, consultative and order-led variants named with the pack's segments | Built | P0 |
| X3 | Five process flows per industry (visibility, range, relationship, standard, agreed terms and offers), each in the pack's words, with four phases, capability roles, measures and a live example action from today's plan | Built | P0 |
| X4 | A day in the life for each visit type, built from today's sample route: the cycle, overnight preparation, first visit, midday re-plan, what learns | Built (illustrative) | P0 |
| X5 | Merged-plan panel on every visit brief: what each capability contributed and conflicts resolved (potential vs retention, actions vs time budget, order vs action, offer vs standard gap) | Built | P0 |
| X6 | Learning loop: structured reasons for overrides and "not done", each mapped to the capability it teaches, with session counts | Built | P0 |
| X7 | Foundation signals on Account 360: tier and cadence, retention risk with drivers, growth or decline drivers, offer decision (target, eligible, held back or not used) | Built | P0 |
| X8 | Market activation: four tiers, data readiness check, red-zone pause, alternative paths | Built | P0 |
| X9 | Scorecard: adoption, execution and value per capability, reported separately; value always "No result yet" until a pilot. Test design per capability with replay, shadow, A/B pilot and scale stages | Built (tests proposed) | P0 |
| X10 | Trust ladder per capability, new account cold start, seasonal playbook from the country's events, partner integration models, shared data foundation | Designed | P1 |

| X11 | Order-led rep persona: route of overdue order-led accounts, order with steppers, offer tiers and "raise to the next tier" once released, one or two actions that fit, send to the partner | Built | P0 |
| X12 | Manager Health: retention watch with "assign a retention visit" (lands on the rep's Today and brief), tier changes to approve (shown on Account 360), visits against plan by tier, new accounts from the field | Built | P0 |
| X13 | Key account lead: key accounts, blockers routed from the field, offer targeting chain, targeted and held-back accounts, include a held-back account with a logged reason, release to the field. Not shown where offers are off | Built | P0 |
| X14 | Partner persona (only where a partner takes the order): integration models A to D set order and invoice timing, data feeds whose loss lowers confidence shown on Account 360, orders received from both reps, route confirmation | Built | P0 |
| X15 | Sales ops capability switches with dependency check; Apply removes switched-off capabilities from every brief and from order-led orders, with a notice in the field. Seasonal event mode adds a notice and raises order-led quantities | Built | P0 |
| X16 | Executive overview: capabilities on or off, session adoption, value calculator whose improvement and adoption inputs start at zero (no supplied result), activation path, adoption checklist, risks | Built | P0 |
| X17 | New account capture: scored from similar accounts nearby, provisional tier, two starter actions, intro order, six lifecycle stages | Built (in-memory) | P1 |
| X18 | Flows in action: run a process flow on a real action from today's plan; the execute phase marks it done with evidence, visible to every role | Built | P1 |

Cross-role state lives in the same in-memory session as the rest of the demo and resets on reload. Every change is written to the audit trail with the person's name.

Guardrails: offers are off in pharma, medical devices, insurance, animal health and education; limited (eligible list only, people decide terms) in financial services, foodservice, industrial, apparel, energy, hygiene, logistics, last-mile delivery, packaging and beverages. The agreed-terms flow verifies, it never sets a price. Static tests enforce this.

## 10. AI behaviour and guardrails

- Every recommendation carries a reason, a value estimate, an effort estimate and a confidence level. Low confidence is said plainly.
- The rep can override any recommendation in one tap; overrides with reasons are feedback, never penalised.
- Agents start at a narrow authority level and earn wider scope on evidence; authority can be withdrawn.
- Prices, credit, contract terms, clinical or agronomic advice and regulated claims are never decided by an agent.
- The assistant follows the same limits: it never decides price, credit, clinical or agronomic questions, and it refuses them in plain language (section 9.5).
- The prototype uses rule-based scoring on generated data. It must say "sample data" on the setup screen and in the presenter menu. It must not claim real results.

## 11. Data generation (prototype)

- Seeded pseudo-random generator keyed by industry + country, so data is stable across reloads.
- Per pack and country: 1 rep territory with 24 to 30 accounts across the pack's segments, 6 to 8 accounts planned today, 8 to 12 offerings with local prices, 3 to 6 actions per planned account drawn from the action catalogue, a suggested order per account, 4 reps for the manager view, 3 agents.
- Account names are fictional and built from patterns (for example "Sunrise Family Clinic", "Krishna Hardware Traders", "Bairro Auto Peças") using the country's name pools. Never real brands, chains or companies.
- Money formatted by country (₹ lakh and crore for India, comma decimals for Germany and Brazil).

## 12. Non-functional requirements

| Area | Requirement |
|---|---|
| Delivery | Static web app, no backend; runs from GitHub Pages and from a single bundled HTML file for offline demos |
| Devices | Mobile-first (phone frame on desktop), works on tablet and desktop |
| Performance | Industry or country switch re-renders in under 1 second |
| Extensibility | Adding an industry or country = adding one pack file, no screen code changes |
| Quality | No console errors; every screen works in all 231 industry-country combinations |
| Confidentiality | No real company names, logos, data or internal terms from any employer |
| Accessibility | Readable contrast (accent fills at least 4.5:1 with white text; accent text lifted to 4.5:1 on dark surfaces), tap targets of at least 44 px |
| Theme | Light, dark or follow the system. Switch in the app bar, the profile sheet and the stage bar; remembered per browser |

## 13. Prototype acceptance criteria

1. Setup screen lists 21 industries, 11 countries and 7 personas; "Start demo" works for all combinations.
2. URL parameters open the right pack directly; Shift+D opens the presenter menu.
3. In every industry, all screen labels use that industry's words (no "store" in pharma, no "SKU" in financial services).
4. Switching country changes currency, number format, cities, names, addresses, distance unit and local events.
5. P0 requirements in section 9 all work; the visit brief approve, adjust and override flow updates counts on screen.
6. Agent controls show industry guardrails and the stop button works.
7. Automated check (headless browser) loads all 231 combinations and every P0 screen without errors.

## 14. Demo storyline (same arc in every industry)

1. Setup: pick the prospect's industry and country (or open their link).
2. Today: "Here is your rep's day, ranked by value, in your currency and your cities."
3. Overnight brief: agents prepared the first visit; approve one item, override one with a reason.
4. Action detail: the why, the talking points, the guardrail.
5. Order or proposal: suggested lines, one adjusted, approval rule shown.
6. Visit complete, then manager exception queue: the override arrives with its reason.
7. Agent controls: scope, owner, stop button.
8. How it is configured: their vocabulary, actions and KPIs. Close: "This is a configuration, not a custom build."

## 15. Roadmap

| Phase | Scope |
|---|---|
| Prototype v1 | This PRD's P0 scope: 10 industries, 8 countries (extended later to 14 and 11), rep, manager, agents, configuration screens |
| Prototype v1.1 | P1: route plan, Ask AI, coaching prompts, coverage, prospect branding |
| Pilot-ready MVP | Real data import (CSV), one CRM integration (for example Salesforce or Dynamics), basic models for potential and order suggestion, offline sync, measurement against control |
| Product | Pack editor, more CRM and ERP connectors, partner and customer self-service views, translated UI |

## 16. Risks and open questions

| Risk or question | Mitigation or next step |
|---|---|
| Prospects read sample numbers as real results | "Sample data" label on setup and presenter menu; no performance claims |
| One generic product feels shallow to a specialist industry | Deep vocabulary, guardrails and problems per pack; validate each pack with one practitioner |
| Regulated industries (pharma, financial services) need stricter flows | Guardrails shown in agent scope; regulated content stays human |
| IP and confidentiality relative to the owner's employer | Use only generic patterns and fictional data; owner to confirm employment-agreement position before external use |
| Product name | Check trademark availability for "AI Assistor" before external use |
| Open: which two industries to validate first with real prospects? | Owner decision |

## Appendix A. Retail execution concepts, generalised

| Retail execution term | Generic term in this product |
|---|---|
| Store | Account |
| Store manager | Contact |
| SKU | Offering |
| Modern trade / traditional trade | Segment |
| Perfect store score | Account execution score (pack-defined pillars) |
| Out-of-stock, void | Gap |
| Suggested order | Order or proposal suggestion |
| Planogram / display compliance | Standard compliance (pack-defined) |
| Beat / call cycle | Journey plan |
| Distributor | Partner |
