// Add-only demo fixtures. Keep SKUs stable so reruns never duplicate the catalogue.
export const demoCategories = [
  "Demo — Electronics", "Demo — Office Supplies", "Demo — Packaging", "Demo — Maintenance",
] as const;

export const demoItems = [
  { sku: "DEMO-USB-C-001", name: "Demo USB-C cable", description: "1-metre USB-C charging and data cable.", unitOfMeasure: "pieces", reorderLevel: "10", category: demoCategories[0] },
  { sku: "DEMO-HDMI-001", name: "Demo HDMI cable", description: "2-metre HDMI display cable.", unitOfMeasure: "pieces", reorderLevel: "5", category: demoCategories[0] },
  { sku: "DEMO-MOUSE-001", name: "Demo wireless mouse", description: "Wireless office mouse.", unitOfMeasure: "pieces", reorderLevel: "8", category: demoCategories[0] },
  { sku: "DEMO-PAPER-001", name: "Demo A4 paper", description: "A4 printer paper, 500 sheets per ream.", unitOfMeasure: "reams", reorderLevel: "20", category: demoCategories[1] },
  { sku: "DEMO-PEN-001", name: "Demo blue pen", description: "Blue ballpoint pen.", unitOfMeasure: "pieces", reorderLevel: "50", category: demoCategories[1] },
  { sku: "DEMO-NOTEBOOK-001", name: "Demo notebook", description: "Ruled A5 notebook.", unitOfMeasure: "pieces", reorderLevel: "15", category: demoCategories[1] },
  { sku: "DEMO-BOX-001", name: "Demo shipping box", description: "Medium corrugated shipping box.", unitOfMeasure: "pieces", reorderLevel: "25", category: demoCategories[2] },
  { sku: "DEMO-TAPE-001", name: "Demo packing tape", description: "Clear packing tape roll.", unitOfMeasure: "rolls", reorderLevel: "12", category: demoCategories[2] },
  { sku: "DEMO-WRAP-001", name: "Demo bubble wrap", description: "Protective bubble wrap measured in metres.", unitOfMeasure: "metres", reorderLevel: "7.5", category: demoCategories[2] },
  { sku: "DEMO-GLOVES-001", name: "Demo safety gloves", description: "Reusable warehouse handling gloves.", unitOfMeasure: "pairs", reorderLevel: "10", category: demoCategories[3] },
  { sku: "DEMO-CLEANER-001", name: "Demo floor cleaner", description: "Floor-cleaning liquid measured in litres.", unitOfMeasure: "litres", reorderLevel: "2.5", category: demoCategories[3] },
  { sku: "DEMO-CLOTH-001", name: "Demo cleaning cloth", description: "Reusable microfibre cleaning cloth.", unitOfMeasure: "pieces", reorderLevel: "0", category: demoCategories[3] },
] as const;
