// Four complete sample store presets showcasing every theme, illustration set,
// promo code rule (percent + flat-dollar with minimum order), tax rate, and stock edge case.
const _product = (id, art, name, cat, cond, brand, price, sale, best, added, desc, extra, badge) => ({
  'Product ID': id,
  'Name': name,
  'Category': cat,
  'Condition': cond,
  'Brand': brand,
  'Price': price,
  'Sale price': sale,
  'Best seller?': best ? 'Yes' : 'No',
  'Show on site?': 'Yes',
  'Date added': added,
  'Description': desc,
  'Extra details': extra || '',
  'Badge': badge || '',
  _art: art
});

const _stock = map => Object.entries(map).flatMap(([id, rows]) =>
  rows.map(([size, color, code, n]) => ({
    'SKU': [id, size, color].filter(Boolean).join('-').replace(/\s+/g, '').toUpperCase(),
    'Product ID': id,
    'Size': size,
    'Color': color,
    'Color code': code,
    'Available': n
  }))
);

const _cat = (name, i, text) => ({
  'Category': name,
  'Menu order': i + 1,
  'Show in menu?': 'Yes',
  'Show on home page?': 'Yes',
  'Description': text
});

const _baseSettings = {
  'Logo link': '',
  'Main color': '',
  'Accent color': '',
  'Background color': '',
  'Text color': '',
  'Button shape': '',
  'Banner photo link': '',
  'Instagram link': '',
  'Facebook link': '',
  'Accept Venmo?': 'Yes',
  'Accept cash at pickup?': 'Yes',
  'Accept card online?': 'No',
  'Card payment link': '',
  'Hold unpaid orders (days)': 3,
  'Best sellers heading': 'Best sellers'
};

const SAMPLE_STORES = {
  boutique: {
    label: 'Boutique Apparel',
    settings: {
      ..._baseSettings,
      'Store name': 'Gila Valley Boutique',
      'Tagline': 'Curated women’s apparel & accessories in downtown Safford',
      'Theme': 'Boutique',
      'Contact email': 'hello@gilavalleyboutique.example',
      'Contact phone': '(928) 555-0142',
      'Sales tax rate': 0.081,
      'Announcement bar': 'Local pickup in Safford · Use code WELCOME10 for 10% off or SAVE5 on orders $40+',
      'Banner heading': 'Curated pieces, ready for pickup',
      'Banner text': 'Hand-picked seasonal wardrobe staples and one-of-a-kind finds—browse live inventory and reserve in seconds.',
      'Banner button': 'Shop new arrivals',
      'Banner button goes to': '',
      'About text': 'Gila Valley Boutique curates quality everyday apparel, natural fabrics, and timeless accessories for shoppers across Safford, Thatcher, and Pima. Every piece is inspected by hand and listed with live stock counts.',
      'Return policy': 'Returns and exchanges accepted within 7 days of pickup in unworn condition with tags.',
      'Pickup address': '412 W Main St, Safford, AZ 85546',
      'Pickup hours': 'Thu–Sat, 10 AM – 5 PM',
      'Pickup instructions': 'Pull up on Main Street and give your order number at the front counter.',
      'Venmo name': '@gilavalley-boutique'
    },
    categories: [
      _cat('Tops', 0, 'Breathable cottons, tiered blouses, and effortless everyday layers.'),
      _cat('Dresses and skirts', 1, 'Flattering silhouettes for desert evenings and weekend outings.'),
      _cat('Sweaters and jackets', 2, 'Chunky knits and broken-in denim built to last.'),
      _cat('Shoes and bags', 3, 'Leather satchels, ankle boots, and statement carries.'),
      _cat('Bottoms', 4, 'Straight-leg denim and tailored fits.')
    ],
    products: [
      _product('p-001', 'blouse', 'Cotton V-Neck Tiered Blouse', 'Tops', 'Like new', 'Madewell', 24, null, 1, '2026-12-01', 'Lightweight 100% cotton with subtle flutter sleeves, mother-of-pearl buttons, and a relaxed tiered drape.', 'Fabric: 100% cotton; Care: Machine wash cold'),
      _product('p-002', 'dress', 'Botanical Print Midi Dress', 'Dresses and skirts', 'Good', 'Anthropologie', 38, 29.5, 1, '2026-12-18', 'Knee-length silhouette with a softly fitted waist and hidden side zip. One tiny hem repair, invisible when worn.', 'Fabric: Viscose blend; Length: 41 in'),
      _product('p-003', 'cardigan', 'Chunky Cable-Knit Cardigan', 'Sweaters and jackets', 'Like new', 'J.Crew', 34, null, 1, '2026-12-12', 'Open-front heavyweight knit with ribbed deep cuffs and generous pockets for crisp mornings.', 'Fabric: Wool cotton blend; Fit: Relaxed'),
      _product('p-004', 'jacket', 'Classic Indigo Denim Jacket', 'Sweaters and jackets', 'Good', 'Levi’s', 44, null, 1, '2026-12-20', 'Softly broken-in medium wash with brass shank buttons and natural fade along the seams.', 'Fabric: 100% cotton denim; Pockets: 4'),
      _product('p-005', 'jeans', 'High-Waist Straight Jeans', 'Bottoms', 'Good', 'Everlane', 32, 24.0, 1, '2026-12-05', 'Structured mid-weight denim with a clean straight leg and classic five-pocket styling.', 'Inseam: 30 in; Rise: 11 in'),
      _product('p-006', 'skirt', 'Sunburst Pleated Midi Skirt', 'Dresses and skirts', 'New with tags', 'Zara', 26, null, 0, '2026-12-21', 'Fluid knife pleats with a comfortable concealed elastic waistband.', 'Length: 31 in; Lined: Yes'),
      _product('p-007', 'bag', 'Saddle Leather Flap Satchel', 'Shoes and bags', 'Good', 'Fossil', 52, null, 1, '2026-12-15', 'Full-grain vegetable-tanned leather with solid brass clasp and rich natural patina.', 'Width: 12 in; Strap: Adjustable crossbody', 'One of a kind'),
      _product('p-008', 'boots', 'Stacked-Heel Leather Ankle Boots', 'Shoes and bags', 'Fair', 'Frye', 42, 29.0, 0, '2026-12-08', 'Resoled last season with fresh rubber heel caps. Soft creasing across the vamp.', 'Heel: 1.25 in; Sole: Vibram rubber')
    ],
    stock: _stock({
      'p-001': [['M', 'White', '#f1ece0', 4], ['L', 'White', '#f1ece0', 3], ['1X', 'White', '#f1ece0', 0], ['M', 'Olive', '#7f8650', 1], ['L', 'Olive', '#7f8650', 0], ['1X', 'Olive', '#7f8650', 2]],
      'p-002': [['L', 'Pine', '#24493f', 1], ['M', 'Pine', '#24493f', 2]],
      'p-003': [['L', 'Wine', '#8c2f39', 1], ['XL', 'Wine', '#8c2f39', 1], ['XL', 'Forest', '#1f4d3a', 0], ['2X', 'Forest', '#1f4d3a', 1], ['L', 'Navy', '#2c3f63', 2], ['2X', 'Navy', '#2c3f63', 1]],
      'p-004': [['M', 'Mid blue', '#54708f', 1], ['XL', 'Mid blue', '#54708f', 1]],
      'p-005': [['30', 'Indigo', '#34506f', 1], ['34', 'Indigo', '#34506f', 2], ['32', 'Black', '#2b2b2e', 1]],
      'p-006': [['S', 'Rust', '#b1552f', 0]],
      'p-007': [['', 'Tan', '#a3683a', 1]],
      'p-008': [['8', 'Brown', '#6e452c', 1]]
    }),
    discounts: [
      {'Code': 'WELCOME10', 'Kind': 'Percent', 'Value': 10, 'Minimum order': 0, 'Active?': 'Yes'},
      {'Code': 'SAVE5', 'Kind': 'Dollars', 'Value': 5, 'Minimum order': 40, 'Active?': 'Yes'}
    ]
  },

  coastal: {
    label: 'Coastal Dive Gear',
    settings: {
      ..._baseSettings,
      'Store name': 'Reef & Ridge Dive Co.',
      'Tagline': 'Serviced scuba gear, wetsuits & freedive essentials',
      'Theme': 'Coastal',
      'Contact email': 'crew@reefridge.example',
      'Contact phone': '(928) 555-0188',
      'Sales tax rate': 0.075,
      'Announcement bar': 'Every regulator bench-tested · Use code DIVE15 for 15% off orders $100+',
      'Banner heading': 'Dive-ready gear without retail markup',
      'Banner text': 'Inspected wetsuits, serviced regulators, fins, and computers ready for same-week local pickup.',
      'Banner button': 'Browse dive gear',
      'Banner button goes to': '',
      'About text': 'Reef & Ridge outfits weekend divers and open-water students with thoroughly tested new and pre-owned gear. Every pressure-bearing item is bench-checked prior to listing.',
      'Return policy': '14-day fit exchange on dry gear; regulators include a 30-day bench guarantee.',
      'Pickup address': '805 Marina Way, Suite B',
      'Pickup hours': 'Wed–Sun, 9 AM – 5 PM',
      'Pickup instructions': 'Ask for the gear counter inside the north bay entrance.',
      'Venmo name': '@reefridge-dive'
    },
    categories: [
      _cat('Exposure & Suits', 0, '3mm and 5mm neoprene suits inspected for seam integrity.'),
      _cat('Regulators & Air', 1, 'Serviced regulator sets, tanks, and buoyancy gear.'),
      _cat('Masks & Fins', 2, 'Low-volume silicone masks and travel-ready fins.'),
      _cat('Computers', 3, 'Wrist dive computers with fresh batteries.')
    ],
    products: [
      _product('d-001', 'wetsuit', '5mm Full-Length Neoprene Wetsuit', 'Exposure & Suits', 'Like new', 'Henderson', 165, null, 1, '2026-12-19', 'Super-stretch 5mm neoprene with reinforced kneepads and smooth-skin ankle seals.', 'Thickness: 5mm; Zipper: Back zip'),
      _product('d-002', 'regulator', 'Balanced Regulator & Gauge Set', 'Regulators & Air', 'Good', 'Aqualung', 295, 249, 1, '2026-12-17', 'Fresh annual service kit installed December 2026. Includes octopus and pressure/depth console.', 'Service: Bench tested; Mount: Yoke', 'Just serviced'),
      _product('d-003', 'mask', 'Low-Volume Tempered Dive Mask', 'Masks & Fins', 'New with tags', 'Cressi', 58, null, 1, '2026-12-20', 'Crystal silicone skirt with dual tempered glass lenses and quick-adjust side buckles.', 'Fit: Medium/Wide; Lens: Tempered'),
      _product('d-004', 'fins', 'Open-Heel Split Dive Fins', 'Masks & Fins', 'Like new', 'Scubapro', 88, 72, 1, '2026-12-14', 'Spring-strap open heel fins engineered for efficient flutter kicks and low leg fatigue.', 'Straps: Stainless spring'),
      _product('d-005', 'bcd', 'Back-Inflate Travel BCD', 'Regulators & Air', 'Good', 'Mares', 210, null, 1, '2026-12-11', 'Lightweight integrated-weight buoyancy compensator with 4 stainless D-rings.', 'Lift: 34 lb; Weight pockets: Included'),
      _product('d-006', 'tank', 'AL80 Aluminum Scuba Tank', 'Regulators & Air', 'Good', 'Catalina', 145, null, 0, '2026-12-09', 'Current visual inspection and hydro valid through 2029. Clean interior.', 'Hydro: 2029; Valve: Pro DIN/Yoke'),
      _product('d-007', 'computer', 'Nitrox Wrist Dive Computer', 'Computers', 'Like new', 'Shearwater', 260, null, 1, '2026-12-22', 'High-contrast backlit display supporting air and nitrox mixes up to 40% with fresh CR2450 cell.', 'Modes: Air, Nitrox, Gauge', 'Top pick')
    ],
    stock: _stock({
      'd-001': [['M', 'Slate Black', '#1e2a32', 2], ['L', 'Slate Black', '#1e2a32', 1], ['XL', 'Deep Navy', '#163547', 1]],
      'd-002': [['', 'Coral Accent', '#ff6b4a', 1]],
      'd-003': [['', 'Coral', '#ff6b4a', 3], ['', 'Ocean Teal', '#177e89', 2]],
      'd-004': [['S', 'Coral', '#ff6b4a', 1], ['M', 'Coral', '#ff6b4a', 2], ['L', 'Deep Blue', '#124e66', 2]],
      'd-005': [['M', 'Charcoal', '#263138', 1], ['L', 'Charcoal', '#263138', 1]],
      'd-006': [['', 'Hi-Vis Yellow', '#f2c230', 2], ['', 'Brushed Silver', '#a9b4bc', 0]],
      'd-007': [['', 'Midnight', '#1c2c38', 2]]
    }),
    discounts: [
      {'Code': 'DIVE15', 'Kind': 'Percent', 'Value': 15, 'Minimum order': 100, 'Active?': 'Yes'},
      {'Code': 'WELCOME10', 'Kind': 'Percent', 'Value': 10, 'Minimum order': 0, 'Active?': 'Yes'}
    ]
  },

  thrift: {
    label: 'Vintage & Thrift',
    settings: {
      ..._baseSettings,
      'Store name': 'Copper Canyon Vintage',
      'Tagline': 'Mid-century decor, vinyl audio & retro apparel',
      'Theme': 'Thrift',
      'Contact email': 'finds@coppercanyon.example',
      'Contact phone': '(928) 555-0163',
      'Sales tax rate': 0.081,
      'Announcement bar': 'Fresh estate finds every Thursday · Use TREASURE5 for $5 off any order',
      'Banner heading': 'One-of-a-kind desert vintage',
      'Banner text': 'Mid-century lamps, tested turntables, ceramic stoneware, and vintage denim—when it’s gone, it’s gone.',
      'Banner button': 'Dig the shelves',
      'Banner button goes to': '',
      'About text': 'Copper Canyon Vintage hunts estates and small towns across southeastern Arizona for honest mid-century homeware, working audio gear, and vintage clothing.',
      'Return policy': 'Vintage items are sold as described; electronics include a 48-hour test guarantee.',
      'Pickup address': '218 E Main St, Thatcher, AZ 85552',
      'Pickup hours': 'Thu–Sat, 11 AM – 6 PM',
      'Pickup instructions': 'Park behind the brick storefront; ring the bell for heavy home pieces.',
      'Venmo name': '@coppercanyon-vintage'
    },
    categories: [
      _cat('Lighting & Decor', 0, 'Mid-century brass lamps and hand-thrown pottery.'),
      _cat('Audio & Tech', 1, 'Cleaned and tested vintage turntables and radios.'),
      _cat('Kitchen & Ceramics', 2, 'Stoneware mugs and retro serving sets.'),
      _cat('Vintage Apparel', 3, 'True vintage tees, denim, and leather.')
    ],
    products: [
      _product('v-001', 'lamp', '1970s Brass & Shade Table Lamp', 'Lighting & Decor', 'Good', 'Stiffel', 64, null, 1, '2026-12-21', 'Weighted spun-brass base with warm pleated terracotta shade and fresh cloth-wrapped cord.', 'Height: 24 in; Bulb: Standard E26', 'One of a kind'),
      _product('v-002', 'player', 'Portable Suitcase Record Player', 'Audio & Tech', 'Good', 'Silvertone', 92, 78, 1, '2026-12-19', 'Tested 3-speed turntable with fresh stylus and warm built-in speaker. Case latches cleanly.', 'Speeds: 33/45/78 RPM; Tested: Yes'),
      _product('v-003', 'vase', 'Hand-Thrown Cobalt Ceramic Vase', 'Lighting & Decor', 'Like new', 'Studio Pottery', 36, null, 1, '2026-12-16', 'Heavy stoneware vessel with hand-incised wave band and satin cobalt glaze.', 'Height: 11 in; Signed on base'),
      _product('v-004', 'mugs', 'Retro Stoneware Mug Pair', 'Kitchen & Ceramics', 'Like new', 'Otagiri', 24, null, 1, '2026-12-15', 'Set of two chunky kiln-fired mugs in burnt sienna and mustard glaze. Zero chips.', 'Set of 2; Capacity: 12 oz each'),
      _product('v-005', 'tee', '1980s Sunset Graphic Pocket Tee', 'Vintage Apparel', 'Good', 'Screen Stars', 28, 22, 1, '2026-12-18', 'Paper-thin 50/50 cotton poly single-stitch tee with vibrant desert sunset graphic.', 'Tag: L (fits M/L); Era: Late 80s'),
      _product('v-006', 'jacket', 'Vintage Blanket-Lined Denim Jacket', 'Vintage Apparel', 'Fair', 'Lee', 58, null, 0, '2026-12-10', 'Authentic workwear fades and cozy wool-blend stripe lining. Honest cuff wear.', 'Chest: 44 in; Era: Early 90s')
    ],
    stock: _stock({
      'v-001': [['', 'Terracotta', '#d6402b', 1]],
      'v-002': [['', 'Seafoam', '#2d7d77', 1]],
      'v-003': [['', 'Cobalt', '#3f6db3', 1]],
      'v-004': [['', 'Rust & Gold', '#d6402b', 2]],
      'v-005': [['M', 'Cream', '#f4ead2', 1], ['L', 'Gold', '#e6a82e', 1]],
      'v-006': [['L', 'Faded Indigo', '#4d6a88', 1]]
    }),
    discounts: [
      {'Code': 'TREASURE5', 'Kind': 'Dollars', 'Value': 5, 'Minimum order': 20, 'Active?': 'Yes'},
      {'Code': 'WELCOME10', 'Kind': 'Percent', 'Value': 10, 'Minimum order': 0, 'Active?': 'Yes'}
    ]
  },

  minimal: {
    label: 'Minimal Studio',
    settings: {
      ..._baseSettings,
      'Store name': 'Studio North Goods',
      'Tagline': 'Small-batch objects, leather goods & monochrome wardrobe',
      'Theme': 'Minimal',
      'Contact email': 'studio@studionorth.example',
      'Contact phone': '(928) 555-0194',
      'Sales tax rate': 0.081,
      'Announcement bar': 'Studio pickup by appointment · Code STUDIO10 takes 10% off your first reservation',
      'Banner heading': 'Essential objects, made simply',
      'Banner text': 'Small-run ceramics, structured garments, and vegetable-tanned leather ready for local collection.',
      'Banner button': 'Explore collection',
      'Banner button goes to': '',
      'About text': 'Studio North focuses on quiet, durable essentials made in small runs. Reserve directly online and collect from our studio showroom without shipping waste.',
      'Return policy': 'Unopened or unworn pieces may be returned within 14 days for store credit or refund.',
      'Pickup address': '104 Central Ave, Suite 3',
      'Pickup hours': 'Tue–Fri, 12 PM – 5 PM',
      'Pickup instructions': 'Buzz Suite 3 at the glass courtyard door.',
      'Venmo name': '@studionorth-goods'
    },
    categories: [
      _cat('Garments', 0, 'Unfussy silhouettes in natural fibers.'),
      _cat('Leather & Carry', 1, 'Structured bags and everyday footwear.'),
      _cat('Home Objects', 2, 'Tactile lighting and ceramics.')
    ],
    products: [
      _product('m-001', 'blouse', 'Boxy Poplin Utility Shirt', 'Garments', 'New', 'Studio North', 68, null, 1, '2026-12-22', 'Crisp Japanese cotton poplin with architectural drape and matte tonal buttons.', 'Fabric: 100% organic cotton'),
      _product('m-002', 'bag', 'Structured Saddle Satchel', 'Leather & Carry', 'New', 'Studio North', 124, null, 1, '2026-12-20', 'Hand-finished bridle leather with minimal hardware and unlined suede interior.', 'Width: 12 in; Made in small batches'),
      _product('m-003', 'vase', 'Matte Stoneware Vessel', 'Home Objects', 'New', 'Studio North', 48, 39, 1, '2026-12-18', 'Wheel-thrown speckled stoneware finished in matte charcoal slip.', 'Height: 11 in; Waterproof interior'),
      _product('m-004', 'jeans', 'Raw Selvedge Straight Trouser', 'Garments', 'New', 'Studio North', 96, null, 1, '2026-12-15', '13 oz unsanforized denim cut with a clean mid-rise straight silhouette.', 'Inseam: 31 in; Weight: 13 oz'),
      _product('m-005', 'boots', 'Minimalist Chelsea Ankle Boot', 'Leather & Carry', 'New', 'Studio North', 138, null, 1, '2026-12-12', 'Blake-stitched smooth leather upper on a low-profile commando sole.', 'Leather: Full-grain calfskin'),
      _product('m-006', 'lamp', 'Architectural Shade Desk Lamp', 'Home Objects', 'New', 'Studio North', 84, null, 0, '2026-12-11', 'Brushed brass stem paired with a clean matte linen drum shade.', 'Height: 22 in; Inline dimmer')
    ],
    stock: _stock({
      'm-001': [['S', 'Chalk', '#efeee9', 2], ['M', 'Chalk', '#efeee9', 3], ['L', 'Graphite', '#2f3133', 2]],
      'm-002': [['', 'Obsidian', '#1e1f21', 2], ['', 'Saddle', '#7c5838', 1]],
      'm-003': [['', 'Charcoal', '#383a3d', 3], ['', 'Stone', '#bcb9b0', 2]],
      'm-004': [['30', 'Raw Indigo', '#27303d', 2], ['32', 'Raw Indigo', '#27303d', 2], ['34', 'Black', '#1b1c1e', 1]],
      'm-005': [['8', 'Black', '#1b1c1e', 1], ['9', 'Black', '#1b1c1e', 2], ['10', 'Espresso', '#4a3428', 1]],
      'm-006': [['', 'Bone', '#e5e2d8', 2]]
    }),
    discounts: [
      {'Code': 'STUDIO10', 'Kind': 'Percent', 'Value': 10, 'Minimum order': 0, 'Active?': 'Yes'},
      {'Code': 'WELCOME10', 'Kind': 'Percent', 'Value': 10, 'Minimum order': 0, 'Active?': 'Yes'}
    ]
  }
};

// Backwards-compatible default alias
SAMPLE_STORES.template = SAMPLE_STORES.boutique;

for (const s of Object.values(SAMPLE_STORES)) {
  if (!s.products) continue;
  for (const p of s.products) {
    const first = s.stock.find(k => k['Product ID'] === p['Product ID']);
    p._color = first ? first['Color code'] : '#333333';
  }
}
