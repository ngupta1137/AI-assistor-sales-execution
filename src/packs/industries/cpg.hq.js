// Head office layer for consumer goods: chain names, units and push-order wording.
// All chain names are fictional.

export default {
  title: 'Customer supply planner',
  words: {
    chain: 'retail chain', chains: 'retail chains',
    front: 'shelf', back: 'back room',
    unit: 'case', units: 'cases',
    push: 'NAS order', pushes: 'NAS orders',
  },
  chainSegments: ['super', 'conv'],
  chains: [
    { id: 'hf', name: 'Harborfield Foods', short: 'Harborfield' },
    { id: 'gw', name: 'Greenway Market', short: 'Greenway' },
    { id: 'nb', name: 'Northbay Grocers', short: 'Northbay' },
    { id: 'vp', name: 'ValuePoint Superstores', short: 'ValuePoint' },
  ],
  rate: { large: [6, 16], small: [2, 6] },
  launchQty: 14,
  maxWeeks: 5,
  returnShare: 0.4,
  cfrLabel: 'Case fill rate miss (CFR)',
};
