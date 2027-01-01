'use strict';
{
  const rows = [
    {
      "id": "B01",
      "decision": "CLARIFY",
      "units": 1200,
      "leds": 2,
      "clue": "if the store test passes",
      "note": "要求附帶條件，門市測試尚未完成。先確認是否通過，不能直接要求工廠改版。"
    },
    {
      "id": "B02",
      "decision": "UNCHANGED",
      "units": null,
      "leds": null,
      "clue": "staying with antique brass",
      "note": "黑色只用於拍照。買家保留古銅色，沒有提供件數或燈數。"
    },
    {
      "id": "B03",
      "decision": "REQUOTE",
      "units": 1200,
      "leds": null,
      "clue": "Please move warehouse arrival to September 27",
      "note": "到倉日已明確提前。要重查工廠排程與運輸，不能直接答應。"
    },
    {
      "id": "B04",
      "decision": "OPTION",
      "units": null,
      "leds": 2,
      "clue": "Just pricing it out for next season",
      "note": "下一季試價須與本季訂單分開。一對燈代表兩顆，沒有確認件數。"
    },
    {
      "id": "B05",
      "decision": "CLARIFY",
      "units": null,
      "leds": null,
      "clue": "haven't picked the quantity",
      "note": "一次只能送一個數量，兩個數字都未定案。先請買家選擇。"
    },
    {
      "id": "B06",
      "decision": "REQUOTE",
      "units": 960,
      "leds": 1,
      "clue": "Please reduce LT-12 to 960 units",
      "note": "買家明確下修件數。舊報價的數量條件需要重新確認。"
    },
    {
      "id": "B07",
      "decision": "OPTION",
      "units": 1800,
      "leds": 2,
      "clue": "please send a separate quote",
      "note": "這是另一組比價條件，原採購單不動。"
    },
    {
      "id": "B08",
      "decision": "UNCHANGED",
      "units": 1200,
      "leds": null,
      "clue": "Our original spec stands",
      "note": "撤回包裝提案，保留原規格。原信沒有重述燈數。"
    },
    {
      "id": "B09",
      "decision": "REQUOTE",
      "units": null,
      "leds": null,
      "clue": "switch the finish to satin nickel",
      "note": "表面處理變更影響報價。100 箱不能直接當成 100 件，也沒有燈數。"
    },
    {
      "id": "B10",
      "decision": "UNCHANGED",
      "units": 1200,
      "leds": 1,
      "clue": "Keep our existing order",
      "note": "索取發票副本不影響訂單，件數與燈數均已重述。"
    },
    {
      "id": "B11",
      "decision": "OPTION",
      "units": 1200,
      "leds": null,
      "clue": "exploring the freight impact before making a call",
      "note": "買家正在評估包材與運費，還沒有下達更換包材的指示。"
    },
    {
      "id": "B12",
      "decision": "CLARIFY",
      "units": null,
      "leds": null,
      "clue": "port departure or the delivery appointment",
      "note": "離港與到貨是不同節點，確認日期代表的事件後才能排程。"
    }
  ];
  if (typeof module === 'object' && module.exports) module.exports = rows;
  else globalThis.BatchKey = rows;
}
