// Head office layer for electronics: chain names, units and allocation wording.
// All chain names are fictional.

export default {
  title: 'Sell-in planner',
  words: {
    chain: 'retail chain', chains: 'retail chains',
    front: 'display floor', back: 'stockroom',
    unit: 'unit', units: 'units',
    push: 'HQ allocation', pushes: 'HQ allocations',
  },
  chainSegments: ['chain'],
  chains: [
    { id: 'vl', name: 'Voltline Stores', short: 'Voltline' },
    { id: 'bb', name: 'Brightbay Electronics', short: 'Brightbay' },
    { id: 'ch', name: 'Circuit Hall', short: 'Circuit Hall' },
    { id: 'nx', name: 'Nexa Home', short: 'Nexa' },
  ],
  rate: { large: [4, 10], small: [1, 4] },
  launchQty: 8,
  maxWeeks: 6,
  returnShare: 0.25,
  cfrLabel: 'Unit fill rate miss',
};
