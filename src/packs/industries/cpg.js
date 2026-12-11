// Consumer goods: supermarkets, convenience stores and independent shops.
// All product and store names are fictional.

import assistant from './cpg.assistant.js';
import companion from './cpg.companion.js';
import governance from './cpg.governance.js';
import execution from './cpg.execution.js';
import hq from './cpg.hq.js';

/** @type {import('../schema.js').IndustryPack} */
export default {
  ...assistant,
  ...companion,
  ...governance,
  ...execution,
  hq,
  id: 'cpg',
  name: 'Consumer goods',
  tagline: 'Supermarkets, convenience stores and independent shops',
  icon: 'cart',
  accent: '#18817A',
  vocab: {
    account: 'store', accounts: 'stores',
    contact: 'store manager', contacts: 'store managers',
    rep: 'sales rep', reps: 'sales reps',
    manager: 'area sales manager', kam: 'key account manager',
    offering: 'product', offerings: 'products',
    order: 'order', orders: 'orders',
    visit: 'visit', visits: 'visits',
  },
  personas: { rep: 'Sales rep', manager: 'Area sales manager', admin: 'Sales operations lead' },
  segments: [
    {
      id: 'super', name: 'Supermarkets', share: 0.28, key: true, visitMinutes: [35, 50],
      style: 'Planned visit led by the retailer agreement: displays, facings and promotions.',
      annualValue: [60000, 210000], hours: [7 * 60, 22 * 60], orderQty: [4, 18],
      types: [{ type: 'Supermarket', words: { en: ['Supermarket', 'Fresh Market', 'Foods'], fr: ['Supermarché', 'Marché Frais', 'Alimentation'], pt: ['Supermercado', 'Mercado'], es: ['Supermercado', 'Súper'], de: ['Markt', 'Frischmarkt'], id: ['Swalayan', 'Pasar Segar'] } }],
      roles: ['Store manager', 'Category lead', 'Receiving supervisor'],
    },
    {
      id: 'conv', name: 'Convenience stores', share: 0.34, visitMinutes: [15, 25],
      style: 'Short visit led by the order and the fast movers.',
      annualValue: [9000, 32000], hours: [6 * 60, 23 * 60], orderQty: [1, 6],
      types: [{ type: 'Convenience store', words: { en: ['Mini Mart', 'Express', 'Corner Mart'], fr: ['Supérette', 'Petit Marché', 'Épicerie Express'], pt: ['Minimercado', 'Conveniência'], es: ['Minisúper', 'Express'], de: ['Kiosk', 'Nahkauf'], id: ['Minimarket', 'Mart'] } }],
      roles: ['Store manager', 'Shift lead'],
    },
    {
      id: 'indep', name: 'Independent shops', share: 0.38, visitMinutes: [15, 30],
      style: 'Relationship visit with the owner. Often cash, often family-run.',
      annualValue: [3500, 16000], hours: [8 * 60, 21 * 60], orderQty: [1, 4],
      types: [{ type: 'Independent shop', naming: 'family', words: { en: ['General Store', 'Provisions', 'Grocers'], fr: ['Épicerie Générale', 'Alimentation', 'Commerce de Proximité'], pt: ['Mercearia', 'Empório'], es: ['Abarrotes', 'Tienda'], de: ['Lebensmittel', 'Laden'], id: ['Toko', 'Warung'] } }],
      roles: ['Owner', 'Family member at the counter'],
    },
  ],
  offerings: [
    { id: 'tea', name: 'Brightleaf Green Tea 500 ml', category: 'Beverages', price: 14.4, unit: 'case', status: 'core' },
    { id: 'chips', name: 'Crunchwell Potato Chips 150 g', category: 'Snacks', price: 18, unit: 'case', status: 'core' },
    { id: 'oats', name: 'Morningfield Oat Cereal 375 g', category: 'Breakfast', price: 22.8, unit: 'case', status: 'core' },
    { id: 'shampoo', name: 'Silkrinse Shampoo 400 ml', category: 'Personal care', price: 31.2, unit: 'case', status: 'core' },
    { id: 'dish', name: 'Pureshine Dish Liquid 750 ml', category: 'Home care', price: 19.2, unit: 'case', status: 'core' },
    { id: 'pods', name: 'Pureshine Laundry Pods 24s', category: 'Home care', price: 34.8, unit: 'case', status: 'core' },
    { id: 'choc', name: 'Velmora Dark Chocolate 90 g', category: 'Confectionery', price: 26.4, unit: 'case', status: 'focus' },
    { id: 'paste', name: 'Mintora Toothpaste 150 g', category: 'Oral care', price: 24, unit: 'case', status: 'focus' },
    { id: 'bars', name: 'Morningfield Granola Bars 6 pack', category: 'Breakfast', price: 20.4, unit: 'case', status: 'focus' },
    { id: 'crisps', name: 'Crunchwell Lentil Crisps 80 g', category: 'Snacks', price: 16.8, unit: 'case', status: 'new' },
    { id: 'lemon', name: 'Brightleaf Sparkling Lemon 330 ml', category: 'Beverages', price: 12.6, unit: 'case', status: 'new' },
  ],
  actions: [
    {
      id: 'oos', type: 'Fix out-of-stock', agent: 'gap', effort: 10, evidence: 'photo', value: [120, 600], uses: 'core',
      title: 'Fix the out-of-stock on {product}',
      saw: 'Shelf photos and retailer scan data show {product} missing on {days} of the last 14 days.',
      compared: '{peers} similar stores in {area} kept it on shelf on 13 or more of those days.',
      why: [
        'Each empty day sends shoppers to the next brand on the shelf.',
        '{product} is one of the five fastest lines in this store.',
        'Back-room count at the last visit was zero, so the gap is in ordering, not shelf filling.',
        'Estimated sales recovered this month: {amount}.',
      ],
      talk: [
        'Show {person} the empty-day count and agree a minimum shelf quantity.',
        'Fill the shelf from back stock today if any has arrived.',
        'Link the fix to the suggested order so it does not come back.',
      ],
    },
    {
      id: 'display', type: 'Secure a display', agent: 'gap', effort: 15, evidence: 'photo', value: [300, 1500], uses: 'focus', segments: ['super', 'conv'],
      title: 'Secure an aisle-end display for {product}',
      saw: 'No secondary display for {product} in the last {weeks} weeks of visit photos.',
      compared: 'Stores in this group with a display sold {pct}% more of the line in display weeks.',
      why: [
        '{event} is {eventDays} days away and display space gets booked early.',
        'The retailer agreement allows one supplier display per aisle end.',
        'The display kit and price cards are already in the car.',
        'Estimated value over the display period: {amount}.',
      ],
      talk: [
        'Ask for the aisle end near the entrance for two weeks.',
        'Offer to build the display yourself during this visit.',
        'Check the promo price is already loaded in the store system.',
      ],
      guardrail: 'Display terms follow the retailer agreement. The agent never offers extra money or free goods.',
    },
    {
      id: 'listnew', type: 'List a new product', agent: 'gap', effort: 12, evidence: 'note', value: [200, 900], uses: 'new',
      title: 'Get {product} listed',
      saw: '{product} launched {weeks} weeks ago and is not in this store\'s range.',
      compared: '{pct}% of similar stores in {city} have listed it, most within six weeks.',
      why: [
        'Launch support (price card and shelf strip) is available this month only.',
        'Shoppers here buy the parent brand heavily.',
        'Listing needs one facing. No current line has to go.',
      ],
      talk: [
        'Share the sell-through from nearby stores as sample figures, not a promise.',
        'Propose a trial of one case.',
        'Agree where the facing goes before you order.',
      ],
    },
    {
      id: 'promo', type: 'Place promo material', agent: 'gap', effort: 8, evidence: 'photo', value: [60, 300], uses: 'focus',
      title: 'Put up promo material for {product}',
      saw: 'The current promotion on {product} has no shelf strip or price card in the last photo.',
      compared: 'Promotion weeks with material in place, across {peers} similar stores.',
      why: [
        'The promotional price is live but shoppers cannot see it.',
        'The material is approved by the retailer for this cycle.',
        'It takes under ten minutes.',
      ],
      talk: [
        'Ask {person} where material is allowed in this store.',
        'Take down expired material from the last cycle at the same time.',
      ],
    },
    {
      id: 'facings', type: 'Restore planogram facings', agent: 'gap', effort: 12, evidence: 'photo', value: [100, 500], uses: 'core', segments: ['super'],
      title: 'Restore agreed facings for {product}',
      saw: 'Shelf photo shows {product} on fewer facings than the planogram agreed with the retailer.',
      compared: 'Planogram for this store cluster, last reset {weeks} weeks ago.',
      why: [
        'Lost facings usually mean another supplier took the space.',
        'Lines at full facings run out less often.',
        'The retailer agreement gives the brand this space.',
      ],
      talk: [
        'Show the planogram page, not an opinion.',
        'If head office gave the space away, log it instead of moving product.',
      ],
    },
    {
      id: 'pricetag', type: 'Flag a price tag error', agent: 'gap', effort: 6, evidence: 'photo', value: [40, 200], uses: 'core',
      title: 'Flag the wrong shelf price on {product}',
      saw: 'The shelf price for {product} in the last photo does not match the retailer price file.',
      compared: 'Retailer price file sent this week.',
      why: [
        'Wrong tags cause disputes at the till and cost trust.',
        'Shoppers compare price at the shelf first.',
        'The store sets prices. The rep only flags the mismatch.',
      ],
      talk: [
        'Point out the mismatch to {person} and let the store correct it.',
        'Photograph the corrected tag on your next pass through the aisle.',
      ],
      guardrail: 'The store sets shelf prices. The agent flags a mismatch and never changes a price.',
    },
    {
      id: 'topup', type: 'Top up fast movers', agent: 'order', effort: 10, evidence: 'scan', value: [150, 700], uses: 'core', segments: ['conv', 'indep'],
      title: 'Top up fast movers before the weekend',
      saw: 'Stock for {n} fast-moving lines covers about {days} days at the current rate of sale.',
      compared: 'This store\'s own order history over the last 12 weeks.',
      why: [
        'Friday to Sunday is the busiest part of the week in this store\'s data.',
        'Delivery from the distributor takes two days.',
        'The lines are already in the suggested order.',
      ],
      talk: [
        'Walk the shelf with {person} and confirm counts before ordering.',
        'Keep it to two weeks of sales. No loading.',
      ],
    },
    {
      id: 'winback', type: 'Win back a lapsed line', agent: 'gap', effort: 10, evidence: 'note', value: [100, 450], uses: 'core', segments: ['conv', 'indep'],
      title: 'Win back {product}',
      saw: '{product} has not been ordered for {weeks} weeks after steady orders before that.',
      compared: 'This store\'s own order pattern over the last six months.',
      why: [
        'A lapsed line often means a delivery or credit problem, not lower demand.',
        'Shoppers in {area} still buy it in nearby stores.',
        'Estimated value over the next quarter: {amount}.',
      ],
      talk: [
        'Ask {person} what changed before you suggest a quantity.',
        'If it was a delivery problem, log it for the distributor.',
      ],
    },
    {
      id: 'rotate', type: 'Rotate near-date product', agent: 'gap', effort: 8, evidence: 'scan', value: [50, 250], uses: 'core', segments: ['super', 'conv'],
      title: 'Rotate stock and pull near-date {product}',
      saw: 'The last scan found {qty} units of {product} within 30 days of the best-before date.',
      compared: 'Rotation standard in the retailer agreement.',
      why: [
        'Near-date product ends up as a markdown or a write-off.',
        'Rotating now protects the line\'s shelf space.',
        'Returns under the agreement need a scan record.',
      ],
      talk: [
        'Agree with {person} which units go to the markdown area.',
        'Scan the batch codes so the return is logged.',
      ],
    },
    {
      id: 'deliveryday', type: 'Align visit with delivery day', agent: 'planner', effort: 3, evidence: 'note', value: [30, 120], uses: 'none',
      title: 'Move the next {visit} to the day after delivery',
      saw: '{n} of the last four {visits} happened before the delivery arrived.',
      compared: 'Distributor delivery calendar for {area}.',
      why: [
        'After delivery, the shelf can be filled and checked in one trip.',
        'It saves a wasted {visit} each cycle.',
        'Out-of-stocks found the day after delivery are ordering gaps, not shelf gaps.',
      ],
      talk: [
        'Confirm the new day with {person}.',
        'Ask whether the delivery day changes over the holiday season.',
      ],
    },
  ],
  orderReasons: {
    core: ['Averages {avg} cases a week. About {cover} days of cover left.', 'Sold {qty} cases in the last four weeks.', 'Covers the gap found today.'],
    focus: ['Supports the {event} display.', 'Focus line this cycle. Store has space on the aisle end.'],
    new: ['Launch line. Trial quantity for {weeks} weeks.', 'Listed in similar stores nearby. Start small.'],
  },
  orderRules: [
    { kind: 'totalAbove', amount: 1500, route: 'manager', text: '{Orders} above {limit} need {manager} approval.' },
    { kind: 'info', text: 'Prices and promotions come from the retailer agreement. The agent cannot change them.' },
  ],
  overrideReasons: [
    { label: 'Store manager not available today', route: 'manager' },
    { label: 'Already fixed by the merchandising team', route: 'manager' },
    { label: 'Not allowed under the retailer agreement', route: 'kam' },
    { label: 'The data looks wrong', route: 'manager' },
    { label: 'Not enough time in this visit', route: 'manager' },
    { label: 'Other', route: 'manager' },
  ],
  outcomeReasons: [
    { label: 'Store manager said no', blocked: false },
    { label: 'No stock at the distributor', blocked: true },
    { label: 'Store on credit hold', blocked: true, route: 'kam' },
    { label: 'Ran out of time', blocked: false },
  ],
  visitNotes: [
    'Order taken, {n} lines.', 'Display checked. Price cards replaced.', 'Store manager away. Order taken by phone.',
    'Out-of-stock fixed from back stock.', 'New line discussed. Decision next {visit}.',
  ],
  kpis: [
    { id: 'dist', label: 'Distribution of core range', format: 'pct', range: [58, 94], target: 90 },
    { id: 'lines', label: 'Lines per order', format: 'count', range: [3, 9], target: 8 },
    { id: 'oos', label: 'Out-of-stock days (last 14)', format: 'count', range: [0, 6], target: 1, lowerIsBetter: true },
    { id: 'display', label: 'Display compliance', format: 'pct', range: [40, 92], target: 80, segments: ['super', 'conv'] },
    { id: 'strike', label: 'Visits with an order', format: 'pct', range: [55, 92], target: 85 },
  ],
  guardrails: [
    { id: 'all1', agent: 'all', text: 'Follows each retailer agreement. Never offers terms outside it.' },
    { id: 'gap1', agent: 'gap', text: 'Never changes a shelf price. Only flags a mismatch.' },
    { id: 'order1', agent: 'order', text: 'Never loads a store beyond about two weeks of expected sales.' },
    { id: 'planner1', agent: 'planner', text: 'Never drops a key account store without the area sales manager.' },
  ],
  problems: [
    { title: 'Our biggest stores get the same visit as the smallest', text: 'Visit frequency follows habit and route convenience. High-potential stores are under-served while small ones get a weekly call.', capability: 'potential' },
    { title: 'Out-of-stocks are found late, or never', text: 'Reps see the shelf every two weeks. By then the shopper has bought something else for ten days.', capability: 'gaps' },
    { title: 'Reps do the easy tasks first', text: 'A 30-point checklist with nothing ranked. The display that matters most is left for "next time".', capability: 'ranking' },
    { title: 'Call cycles ignore delivery days and promotions', text: 'Fixed routes mean visits land before the delivery or after the promotion has started.', capability: 'planning' },
    { title: 'Orders repeat last week\'s order', text: 'New lines never get listed and range per store stays flat, because the rep copies the last order.', capability: 'order' },
    { title: 'We cannot prove what happened in store', text: 'Execution is self-reported. Head office cannot link a display or a listing to what sold.', capability: 'evidence' },
  ],
  assistant: [
    { q: 'Why is this store first today?', a: 'It has the largest value at stake today across its gaps and its order, and it opens early enough to fit before the next store.' },
    { q: 'Which stores have the most out-of-stocks?', a: 'The supermarkets on today\'s plan show the most empty days on core lines. The Gap agent ranks those fixes first.' },
    { q: 'What should I say about the new line?', a: 'Share nearby sell-through as sample figures, propose one case as a trial, and agree the facing before ordering.' },
    { q: 'Can I offer an extra discount for a display?', a: 'No. Display terms follow the retailer agreement. Raise it with your key account manager if the store asks.' },
    { q: 'How was the order quantity worked out?', a: 'From the store\'s average weekly sales, the days of cover left and the delivery lead time. You can change any line.' },
    { q: 'What happens when I override an action?', a: 'It goes to your area sales manager with your reason. Overrides are feedback for the agents, not a mark against you.' },
    { q: 'Which stores have I not seen in a month?', a: 'Check the tier A stores with the longest gap since the last visit. The Visit Planner adds them to the next route.' },
    { q: 'How sure is the agent about this gap?', a: 'Each item shows a confidence level. Low confidence means the data is thin. Check the shelf before acting.' },
  ],
  storyline: [
    'Pick Consumer goods and the prospect\'s country. Mention all data is fictional demonstration data.',
    'Today: the rep\'s stores, ranked by value, in local currency and cities.',
    'Open the first visit brief. Approve the out-of-stock fix. Override the display with "Not allowed under the retailer agreement".',
    'Open an action: the why, the talking points, the guardrail on displays.',
    'Order: raise one line, show the approval rule when the order passes the limit.',
    'Complete the visit, then switch to the manager. The override is in the exception queue.',
    'Agent controls: stop the Order agent and show its items pause in the brief.',
    'How this is configured: stores, products, actions and KPIs. "This is a configuration, not a custom build."',
  ],
  forbidden: ['clinic', 'HCP', 'physician', 'prescriber', 'formulary', 'merchant', 'dealer', 'workshop', 'loan', 'patient', 'farmer'],
};
