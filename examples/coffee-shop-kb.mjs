/**
 * Fictional Knowledge Base: "Roast & Bloom Specialty Coffee — Store Operations KB"
 * 100% synthetic sample dataset with 1 resident policy group and 10 on-demand topic groups.
 */

export const COFFEE_SHOP_KB = [
  {
    id: 'store-guardrails',
    title: 'Brand Voice, Allergen Safety & Refund Floor',
    summary: 'Always-on service tone, cross-contamination warnings, and front-desk refund authority.',
    tags: ['resident', 'policy', 'brand', 'allergen', 'safety'],
    resident: true,
    priority: 100,
    content: [
      '1. Service Voice: Keep responses warm, concise, and practical; address baristas as teammates.',
      '2. Allergen Hard Rule: All shared steam wands and grinders sit in an environment handling tree nuts, oat milk, and dairy. Whenever a customer mentions severe allergies, always disclose cross-contact risk and offer freshly sanitized dedicated tools before confirming the order.',
      '3. Immediate Remake Authority: Any barista may remake a drink on the spot or issue a store voucher up to $15 without shift-lead approval. Cash or card refunds above $25 require shift-lead PIN entry on the POS.'
    ].join('\n')
  },
  {
    id: 'espresso-calibration',
    title: 'Espresso Dial-In & Grinder Calibration',
    summary: 'Morning dose/yield targets, brew time windows, and sour/bitter channeling fixes.',
    tags: ['espresso', 'grinder', 'dial-in', 'extraction', 'shot', 'channeling'],
    priority: 90,
    content: [
      'House Blend Baseline Recipe (20g VST precision basket):',
      '- Dry Dose: 19.8g to 20.2g; Beverage Yield: 40g liquid out (1:2.0 brew ratio).',
      '- Target Extraction Time: 26 to 31 seconds from pump engagement; Group temperature: 93.0 C at 9 bar.',
      'Diagnostic & Adjustment Matrix:',
      '- Sour, thin, fast shot (<23s): Grind finer by 1 micro-notch; inspect WDT distribution for edge channeling; verify puck tamp is level.',
      '- Bitter, astringent, slow shot (>35s): Grind coarser by 1 micro-notch; confirm dose did not exceed 20.4g causing shower-screen compression.',
      '- Uneven blonding or spraying on bottomless portafilter: Purge 1.5g after burr adjustments so stale retention clears before testing the next pull.',
      '- Humidity Shift Protocol: Re-check dial-in at 07:00 open and 13:00 afternoon handoff whenever ambient bar humidity shifts above 65%.'
    ].join('\n')
  },
  {
    id: 'pour-over-recipes',
    title: 'Hand-Brew V60 & Chemex Recipes',
    summary: 'Single-origin filter water temperatures, bloom timings, and three-stage pour cadence.',
    tags: ['v60', 'chemex', 'pour-over', 'filter', 'bloom', 'water'],
    priority: 75,
    content: [
      'Single-Cup Hario V60 Standard (Light-Medium Washed Single Origin):',
      '- Dose & Water: 15g medium-fine coffee to 250g remineralized water (1:16.6 ratio) at 94 C (80 ppm total hardness).',
      '- Step 1 Bloom (0:00-0:45): Pour 45g water in concentric spirals; gentle 3-second swirl to wet all dry pockets.',
      '- Step 2 First Pulse (0:45-1:25): Pour slowly up to 150g total weight keeping slurry bed shallow.',
      '- Step 3 Final Pulse (1:25-2:05): Pour to 250g total weight; perform one light drawdown swirl at 2:10.',
      '- Target Drawdown Finish: 2:35 to 2:55. Flat coffee bed indicates even extraction.',
      'Two-Cup Chemex Batch (30g to 500g water at 93 C):',
      '- Grind two steps coarser than V60; bloom with 75g water for 45 seconds, then pulse in 150g increments; finish drawdown by 4:15.'
    ].join('\n')
  },
  {
    id: 'milk-steaming-plant-based',
    title: 'Milk Texturing & Plant-Based Alternatives',
    summary: 'Target steaming temperatures, microfoam timing, and dedicated pitcher rules for oat/almond milk.',
    tags: ['milk', 'oat', 'almond', 'steaming', 'latte', 'microfoam', 'pitcher'],
    priority: 80,
    content: [
      'Dairy Whole Milk Protocol:',
      '- Purge steam wand for 1 second before submerging tip slightly off-center.',
      '- Stretch phase (gentle paper-tearing hiss) until pitcher hits hand-warm (~37 C), then sink tip to create a steady vortex.',
      '- Shut off steam at 58 C so residual heat settles around 61-63 C. Never exceed 68 C (scalds lactose sugars).',
      'Plant-Based Milk Handling:',
      '- Oat Barista Blend: Aerate 20% shorter than dairy and stop steaming at 56 C to keep silky sheen without splitting.',
      '- Almond & Soy Milk: Keep cold in under-counter drawer below 4 C; shake carton vigorously before pouring; steam to 55 C max.',
      '- Pitcher Color Coding: Silver = dairy only; Blue collar = oat milk; Green collar = almond/soy. Sanitize wand with dedicated damp cloth immediately after each steam.'
    ].join('\n')
  },
  {
    id: 'allergen-dietary-matrix',
    title: 'Allergen Matrix, Gluten-Free & Decaf Handling',
    summary: 'Pastry storage isolation, nut-free prep tray workflow, and Swiss Water decaf extraction.',
    tags: ['allergen', 'gluten-free', 'nut', 'decaf', 'dietary', 'pastry'],
    priority: 85,
    content: [
      'Dietary & Cross-Contact Controls:',
      '- Gluten-Free Baked Goods: Always stored on top glass shelf in sealed individual parchment sleeves; handle exclusively with yellow tongs.',
      '- Nut-Free Prep Station: Almond croissants and pistachio syrups share display vicinity; for severe nut allergies, prepare drink on the back stainless prep table using sealed sanitized blender jar or blue/silver clean pitcher.',
      '- Sugar-Free & Vegan Offerings: Vanilla bean syrup and dark chocolate sauce (70% cacao) are vegan; caramel drizzle contains butterfat and dairy.',
      'Swiss Water Decaf Calibration:',
      '- Decaf beans degrade faster and resist flow less than regular espresso; dose 20.5g into the dedicated right-hand hopper and grind 1.5 steps finer than house blend.',
      '- Purge 1 shot if decaf hopper has sat unused for over 90 minutes during slow afternoon service.'
    ].join('\n')
  },
  {
    id: 'pos-refund-sop',
    title: 'POS Troubleshooting, Offline Mode & Refunds',
    summary: 'Register reboot steps, card reader reconnect, void vs refund rules, and receipt recovery.',
    tags: ['pos', 'refund', 'payment', 'card-reader', 'offline', 'register', 'receipt'],
    priority: 85,
    content: [
      'Card Terminal Disconnection Recovery:',
      '- Check Bluetooth status badge in top-right of POS screen; if amber, hold terminal side power button for 4 seconds and select "Pair Terminal B".',
      '- If Wi-Fi drops completely, switch register tablet to LTE backup hotspot ("RB-Store-Backup") and keep taking tap/chip transactions in queued offline mode (limit $75 per ticket).',
      'Void vs Refund Workflow:',
      '- Same-shift mistake before batch close (before 21:30): Use "Void Transaction" so the customer authorization drops cleanly within 24 hours.',
      '- Prior-day order or partial item return: Use "Issue Refund -> Select Line Item -> Reason Code". Refunds over $25 prompt for shift-lead 4-digit override.',
      '- Missing Receipt Lookup: Search by last 4 card digits + approximate time window in Orders -> History.'
    ].join('\n')
  },
  {
    id: 'equipment-daily-cleaning',
    title: 'Daily Espresso Backflush & Grinder Maintenance',
    summary: 'Closing chemical backflush cycle, steam tip soaking, and weekly burr brush inspection.',
    tags: ['cleaning', 'backflush', 'maintenance', 'closing', 'sanitizer', 'burrs'],
    priority: 65,
    content: [
      'End-of-Day Espresso Machine Protocol (20:30 Closing Window):',
      '- Insert blind basket with 3g espresso cleaner powder; run 5 cycles of 10 seconds pump-on / 5 seconds rest per group head.',
      '- Rinse blind basket thoroughly and run 5 clear-water backflush cycles; wipe dispersion screens with clean nylon brush.',
      '- Unscrew steam tips only on Wednesdays and Sundays for 15-minute warm soak in milk-protein cleaner; rinse with hot water and re-seat hand-tight.',
      '- Empty drip tray, flush drain box with 1 liter hot water to prevent coffee-oil buildup.',
      'Grinder Care: Empty hoppers nightly into airtight UV canisters; dry-brush chute and doser chamber (never introduce water to steel burrs).'
    ].join('\n')
  },
  {
    id: 'opening-closing-checklist',
    title: 'Shift Opening & Closing Checklists',
    summary: '06:30 morning power-up order, till float verification, and nightly lockup audit.',
    tags: ['opening', 'closing', 'checklist', 'shift', 'till', 'security'],
    priority: 60,
    content: [
      'Morning Open (06:30 - 07:00):',
      '- Turn on water filtration bypass check gauge (must read 45-55 psi); verify espresso boiler pressure stabilizes at 1.2 bar.',
      '- Count Register 1 and Register 2 cash drawers; starting float must equal exactly $200.00 in mixed bills and rolled coins.',
      '- Brew 1 batch of drip coffee and log TDS taste check before unlocking front patio door at 07:00.',
      'Nightly Lockup (21:00 - 21:30):',
      '- Close POS batch settlement and verify paper summary slip matches physical cash drop envelope.',
      '- Turn pastry case lighting off, verify under-counter fridges read 2-4 C, lock rear delivery bolt, and arm keypad alarm within 45 seconds of exit.'
    ].join('\n')
  },
  {
    id: 'seasonal-menu-autumn',
    title: 'Autumn Seasonal Drinks & Syrup Specs',
    summary: 'Maple Cinnamon Cortado, Spiced Pumpkin Cold Foam, and Cold Brew Tonic build specs.',
    tags: ['seasonal', 'autumn', 'menu', 'syrup', 'cold-brew', 'maple', 'pumpkin'],
    priority: 55,
    content: [
      'Autumn Limited-Time Beverage Builds:',
      '- Maple Cinnamon Cortado (130ml glass): 10g pure amber maple syrup + double ristretto (32g) + textured milk at 58 C; finish with a single dust of Ceylon cinnamon.',
      '- Spiced Pumpkin Cold Foam Cold Brew (16oz): 220g house cold brew concentrate diluted 1:1 over ice + 15g vanilla syrup; top with 60ml cold foam whipped with 15g real pumpkin puree base.',
      '- Yuzu Espresso Tonic (12oz): 120g chilled tonic water over clear ice + 15g yuzu marmalade base; gently float a cooled double espresso shot over the back of a bar spoon.',
      '- Batch Syrup Shelf Life: House-cooked maple and pumpkin syrups stay valid 7 days refrigerated; mark prep date and discard time on blue tape.'
    ].join('\n')
  },
  {
    id: 'bean-inventory-roast-log',
    title: 'Roast Rest Windows & FIFO Bean Inventory',
    summary: 'Degassing timelines by roast profile, tasting cards, and weekly par stock ordering.',
    tags: ['beans', 'roast', 'inventory', 'fifo', 'degassing', 'origin'],
    priority: 50,
    content: [
      'Degassing & Peak Flavor Windows:',
      '- House Espresso Blend (Medium): Rest 7 days post-roast before loading hoppers; peak window days 8 through 24.',
      '- Washed Ethiopian & Kenyan Single Origins (Light): Rest 10 days minimum; peak window days 11 through 32.',
      '- Natural Anaerobic Micro-Lots: Rest 14 days to stabilize heavy CO2 outgassing.',
      'Inventory Rotation (FIFO):',
      '- Always pull oldest roast-date bags from left side of dry rack; scan QR lot sticker into inventory sheet whenever opening a 2kg valve bag.',
      '- Par Trigger: Submit wholesale roast reorder every Tuesday at 11:00 if house blend stock drops below 18kg.'
    ].join('\n')
  },
  {
    id: 'loyalty-app-troubleshooting',
    title: 'Loyalty App QR & Promo Code Issues',
    summary: 'Handling stale QR tokens, missing stamp credits, and double-discount conflicts.',
    tags: ['loyalty', 'app', 'qr', 'coupon', 'promo', 'rewards', 'points'],
    priority: 70,
    content: [
      'QR Scanner & Member Lookup Fixes:',
      '- Dynamic member QR codes expire every 120 seconds. If scanner beeps "Expired Token", ask guest to pull down on app home screen to refresh.',
      '- If camera lens glare blocks scan, lower phone brightness slightly or manually type the 8-character member code beneath the barcode into POS -> Loyalty Lookup.',
      'Promo & Points Disputes:',
      '- Birthday free-drink vouchers apply to any size beverage up to $7.50 excluding bottled retail items and cannot stack with Happy Hour 20% off.',
      '- If network latency prevented stamps from posting immediately, print itemized receipt with transaction ID and instruct guest to tap "Claim Missing Visit" in-app (or send receipt photo to support).'
    ].join('\n')
  }
];
