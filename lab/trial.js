'use strict';
{
  const rows = [
    {
      "id": "B01",
      "decision": "OPTION",
      "units": 1200,
      "leds": 2,
      "evidence": "Please change to two LEDs for 1,200 units if the store test passes. We won't know until Friday.",
      "reply": "We’ll keep the two-LED version separate from the current order until you confirm Friday’s store test results."
    },
    {
      "id": "B02",
      "decision": "UNCHANGED",
      "units": null,
      "leds": null,
      "evidence": "LT-12 is staying with antique brass. The black finish was for a photography mock-up only.",
      "reply": "Thanks for confirming the antique brass finish for LT-12. We understand the black finish was only for the photography mock-up."
    },
    {
      "id": "B03",
      "decision": "REQUOTE",
      "units": 1200,
      "leds": null,
      "evidence": "Our new shelf date is firm. Please move warehouse arrival to September 27 for all 1,200 units.",
      "reply": "We’ll review pricing and check whether all 1,200 LT-12 lanterns can arrive at your warehouse by September 27."
    },
    {
      "id": "B04",
      "decision": "OPTION",
      "units": null,
      "leds": 2,
      "evidence": "Could you break out the upgrade cost per lantern for LT-12 with a pair of LEDs? Just pricing it out for next season.",
      "reply": "We’ll review the per-lantern cost of the two-LED upgrade separately for next season, keeping the current LT-12 quote unchanged."
    },
    {
      "id": "B05",
      "decision": "CLARIFY",
      "units": null,
      "leds": null,
      "evidence": "Our planner needs both 900 units and 1,200 units priced as alternatives. We can only request one costing today and haven't picked the quantity.",
      "reply": "The current LT-12 quote is based on 1,200 units. Which quantity should we use for today’s pricing review, 900 or 1,200 units?"
    },
    {
      "id": "B06",
      "decision": "REQUOTE",
      "units": 960,
      "leds": 1,
      "evidence": "Please reduce LT-12 to 960 units with one LED.",
      "reply": "We’ll review pricing and delivery timing for the revised quantity of 960 LT-12 lanterns with one LED each."
    },
    {
      "id": "B07",
      "decision": "OPTION",
      "units": 1800,
      "leds": 2,
      "evidence": "For comparison, please send a separate quote for LT-12 at 1,800 units with two LEDs. Leave the current PO untouched.",
      "reply": "We’ll evaluate the 1,800-unit, two-LED option separately for comparison and leave your current LT-12 purchase order unchanged."
    },
    {
      "id": "B08",
      "decision": "UNCHANGED",
      "units": 1200,
      "leds": null,
      "evidence": "The revised packaging idea is off the table. Our original spec stands for all 1,200 units.",
      "reply": "Thanks for confirming that the original packaging specifications still apply to all 1,200 LT-12 lanterns."
    },
    {
      "id": "B09",
      "decision": "REQUOTE",
      "units": null,
      "leds": null,
      "evidence": "For LT-12, switch the finish to satin nickel on the full run.",
      "reply": "We’ll review pricing and delivery timing for the switch to satin nickel across the full LT-12 order."
    },
    {
      "id": "B10",
      "decision": "UNCHANGED",
      "units": 1200,
      "leds": 1,
      "evidence": "Keep our existing order at 1,200 pieces with one LED.",
      "reply": "Thanks for confirming the existing order of 1,200 LT-12 lanterns with one LED each. We’ll check on the invoice copy for your records."
    },
    {
      "id": "B11",
      "decision": "OPTION",
      "units": 1200,
      "leds": null,
      "evidence": "Would a lighter carton change the unit price for 1,200 LT-12 lanterns? We're exploring the freight impact before making a call.",
      "reply": "We’ll review how a lighter carton could affect the unit price for 1,200 LT-12 lanterns and keep that option separate from your current quote."
    },
    {
      "id": "B12",
      "decision": "CLARIFY",
      "units": null,
      "leds": null,
      "evidence": "Our team marked September 30 on the LT-12 calendar. Nobody labeled it. Is that the port departure or the delivery appointment?",
      "reply": "Could you share the original booking or schedule that lists September 30 so we can verify whether it refers to port departure or warehouse delivery?"
    }
  ];
  if (typeof module === 'object' && module.exports) module.exports = rows;
  else globalThis.BatchTrial = rows;
}
