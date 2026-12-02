// Execution system overlay for this pack: process flows, visit archetypes, offer policy.
// Generic phase text lives in src/core/execution/model.js. Fictional content only.

/** @type {{execution: import('../schema.js').ExecutionContent}} */
export default {
  execution: {
    // Rep front door: objections for "Not yet", deal stages, fictional rivals, what to bring.
    rep: {
      "notYet": [
        "Budget is closed",
        "Price too high",
        "{Contact} busy",
        "Uses a similar part",
        "Wants to wait"
      ],
      "stages": [
        "Not pitched",
        "Pitched",
        "Trial running",
        "Agreed",
        "In use",
        "Reordered"
      ],
      "space": false,
      "spaceWord": "",
      "rivals": [
        "Ironvale",
        "Mechtron"
      ],
      "ownLabel": "Other suppliers",
      "priceCompare": true,
      "resale": false,
      "bring": "Pack the kit",
      "every": [
        "Phone charged",
        "Spec sheets"
      ],
      "rightToWin": [
        "service",
        "support",
        "proof",
        "velocity"
      ]
    },
    roles: { salesman: 'Route sales rep', exec: 'Commercial director' },
    partner: null,
    consultative: ["plants"],
    orderLed: ["fab", "contractors"],
    termsSource: "The contract price list",
    standardOwner: "The technical desk and the maker datasheets",
    retentionSignal: "Contract items are being bought elsewhere",
    offers: {
      mode: "limited",
      program: "the approved contract renewal terms",
      decider: "The pricing desk"
    },
    fulfillment: {
      physical: true,
      source: "branch warehouse",
      sourceShort: "Branch",
      partnerOrg: "branch",
      cutoff: "Same-day cutoff",
      slot: "Next delivery",
      runner: "Branch van",
      load: ["Est. shipment", "3 cartons"],
      beat: "branch van run",
      plan: "Site plan and contract terms",
      planShort: "Site plan",
      milestones: ["Restock bins installed", "Toolbox talk held", "Contract item review"],
      fund: null,
      flowIn: "Supplied",
      flowOut: "Issued from crib",
      outSource: "Crib data",
      dock: "Goods-in",
      asset: ["Vending machine", "Fill level", "85% (sample)"]
    },
    briefFrame: {
      objectives: ["Contract compliance", "Restock bins", "Safety and ratings"],
      coord: [
        ["Vending technician", "Bin refill Tue"],
        ["{Rep} (you)", "In the visit"],
        ["Branch van", "Next drop 14:00"]
      ]
    },
    flows: {
      visibility: {
        name: "New items and toolbox talks",
        goal: "Teams on site know what is new and how to use it safely",
        actions: ["newitem", "talk"],
        kpis: ["New items shown", "Toolbox talks run", "Trial-to-order conversion", "Actual versus expected lift"]
      },
      range: {
        name: "Contract range and restock bins",
        goal: "Contract items are on the bin, not bought elsewhere",
        actions: ["bins", "crib", "shutdown", "obsolete"],
        kpis: ["Contract items bought", "Restock bins in place", "Crib stock-outs", "Lines per order"]
      },
      relationship: {
        name: "Site relationship",
        goal: "Right site, right shift, the next job planned",
        actions: ["shift", "quote"],
        kpis: ["Visit plan compliance", "Quotes answered within a day", "At-risk sites retained", "Order conversion"]
      },
      standard: {
        name: "Rating and calibration",
        goal: "The right rating for the job and calibrations on time",
        actions: ["rating", "calibration"],
        kpis: ["Calibrations flagged on time", "Rating questions sent to the technical desk", "Gaps closed", "Days to correction"]
      },
      price: {
        name: "Contract price verification",
        goal: "Orders follow the contract price list",
        actions: ["quote"],
        kpis: ["Quotes from the pricing desk", "Price gaps escalated", "Days to correction", "Repeat gaps"]
      }
    }
  },
};
