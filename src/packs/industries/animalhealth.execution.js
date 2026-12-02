// Execution system overlay for this pack: process flows, visit archetypes, offer policy.
// Generic phase text lives in src/core/execution/model.js. Fictional content only.

/** @type {{execution: import('../schema.js').ExecutionContent}} */
export default {
  execution: {
    // Rep front door: objections for "Not yet", deal stages, fictional rivals, what to bring.
    rep: {
      "notYet": [
        "Protocol is set for now",
        "Access or cost concern",
        "{Contact} busy",
        "Uses a similar product",
        "Wants to wait"
      ],
      "stages": [
        "Not discussed",
        "Discussed",
        "Info requested",
        "Agreed",
        "In stock",
        "Reordered"
      ],
      "space": false,
      "spaceWord": "",
      "rivals": [
        "Vetmark",
        "Pastoria"
      ],
      "ownLabel": "Other suppliers",
      "priceCompare": false,
      "resale": false,
      "bring": "Pack the bag",
      "every": [
        "Phone charged",
        "Approved product leaflets"
      ],
      "rightToWin": [
        "service",
        "support",
        "proof",
        "compliance"
      ]
    },
    roles: { salesman: 'Pet retail rep', exec: 'Commercial director', partner: 'Wholesaler manager' },
    partner: "wholesaler",
    consultative: ["farms", "clinics"],
    orderLed: ["petretail"],
    termsSource: "The approved price list",
    standardOwner: "Veterinary technical services and the product label",
    retentionSignal: "Fewer protocol orders this season",
    offers: {
      mode: "off",
      note: "Not used in animal health. Prescription products go only through vets, and no incentives are targeted."
    },
    fulfillment: {
      physical: true,
      source: "wholesaler warehouse",
      sourceShort: "Wholesaler",
      partnerOrg: "wholesaler",
      cutoff: "Wholesaler cutoff",
      slot: "Next delivery",
      runner: "Cold chain courier",
      load: ["Est. shipment", "2 cool boxes"],
      beat: "wholesaler run",
      plan: "Practice plan and protocols",
      planShort: "Practice plan",
      milestones: ["Protocol review held", "Seasonal stock plan agreed", "Cold chain check passed"],
      fund: null,
      flowIn: "Supplied",
      flowOut: "Dispensed",
      outSource: "Practice records",
      dock: "Practice store room",
      asset: ["Vaccine fridge", "Temperature log", "In range"]
    },
    briefFrame: {
      objectives: ["Protocol adoption", "Seasonal stock", "Cold chain and label"],
      coord: [
        ["Vet technical advisor", "Herd review Wed"],
        ["{Rep} (you)", "In the visit"],
        ["Cold chain courier", "Next drop Tue"]
      ],
      constraints: [
        ["Prescription", "Authorized"],
        ["Wholesaler stock", "Allocated"],
        ["Credit", "Available"],
        ["Cold chain", "Within range"]
      ],
      constraintNote: "Suggestions are checked against prescription authorization, wholesaler stock, credit and the cold chain."
    },
    flows: {
      visibility: {
        name: "Label literature and protocols",
        goal: "Practitioners have the current label literature",
        actions: ["labelhandover", "dewormgap"],
        kpis: ["Label literature handed over", "Protocols reviewed", "Biological protocol compliance", "Practices reached"]
      },
      range: {
        name: "Herd and clinic replenishment",
        goal: "The right products are in stock for the season",
        actions: ["precalvingorder", "rxdelivery", "shelfmerch"],
        kpis: ["Monthly clinic dispense volume", "Prescription authorization currency", "Lines per order", "Seasonal plans agreed"]
      },
      relationship: {
        name: "Practice relationship",
        goal: "Right practice, between surgical blocks or feeding routines",
        actions: ["clinicsched"],
        kpis: ["Visit plan compliance", "At-risk practices retained", "Consultations held", "Order conversion"]
      },
      standard: {
        name: "Cold chain and hygiene",
        goal: "Biologicals stay cold and protocols are followed",
        actions: ["coldchain", "milkinghygiene"],
        kpis: ["Cold chain compliance rate", "Bulk milk quality index", "Gaps closed", "Days to correction"]
      },
      price: {
        name: "Price list verification",
        goal: "Orders follow the approved price list",
        actions: ["rxdelivery"],
        kpis: ["Price gaps escalated", "Days to correction", "Repeat gaps", "Authorisations current"]
      }
    }
  },
};
