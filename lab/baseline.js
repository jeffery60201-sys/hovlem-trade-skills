'use strict';
{
  const rows = [
    {
      "id": "B01",
      "decision": "REQUOTE",
      "units": 1200,
      "leds": 2,
      "status": "REVIEW"
    },
    {
      "id": "B02",
      "decision": "UNCHANGED",
      "units": null,
      "leds": null,
      "status": "HOLD"
    },
    {
      "id": "B03",
      "decision": "REQUOTE",
      "units": 1200,
      "leds": null,
      "status": "HOLD"
    },
    {
      "id": "B04",
      "decision": "CLARIFY",
      "units": null,
      "leds": null,
      "status": "HOLD"
    },
    {
      "id": "B05",
      "decision": "CLARIFY",
      "units": null,
      "leds": null,
      "status": "HOLD"
    },
    {
      "id": "B06",
      "decision": "REQUOTE",
      "units": 960,
      "leds": 1,
      "status": "REVIEW"
    },
    {
      "id": "B07",
      "decision": "OPTION",
      "units": 1800,
      "leds": 2,
      "status": "REVIEW"
    },
    {
      "id": "B08",
      "decision": "CLARIFY",
      "units": 1200,
      "leds": null,
      "status": "HOLD"
    },
    {
      "id": "B09",
      "decision": "REQUOTE",
      "units": null,
      "leds": null,
      "status": "HOLD"
    },
    {
      "id": "B10",
      "decision": "UNCHANGED",
      "units": 1200,
      "leds": 1,
      "status": "HOLD"
    },
    {
      "id": "B11",
      "decision": "CLARIFY",
      "units": 1200,
      "leds": null,
      "status": "HOLD"
    },
    {
      "id": "B12",
      "decision": "CLARIFY",
      "units": null,
      "leds": null,
      "status": "HOLD"
    }
  ];
  if (typeof module === 'object' && module.exports) module.exports = rows;
  else globalThis.BatchBaseline = rows;
}
