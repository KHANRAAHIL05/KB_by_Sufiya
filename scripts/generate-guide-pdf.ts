import PDFDocument from 'pdfkit';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve(process.cwd(), 'public', 'guides');
const OUT_FILE = path.join(OUT_DIR, 'KB-by-Sufiya-Store-Management-Guide.pdf');

const COLORS = {
  alabaster: '#FAF7F2',
  linen: '#F2ECE3',
  sand: '#E8DFD2',
  espresso: '#2E221B',
  taupe: '#6A5A4E',
  muted: '#847366',
  bronze: '#8B5A2B',
  white: '#FFFFFF',
  danger: '#9B2C2C',
};

function drawPageBg(doc: PDFKit.PDFDocument) {
  doc.save();
  doc.rect(0, 0, doc.page.width, doc.page.height).fill(COLORS.alabaster);
  doc.restore();
}

function drawFooter(doc: PDFKit.PDFDocument, pageNum: number, totalPages: number) {
  const y = doc.page.height - 42;
  doc.save();
  doc.moveTo(48, y - 10).lineTo(doc.page.width - 48, y - 10).lineWidth(0.6).strokeColor(COLORS.sand).stroke();
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORS.muted)
    .text('KB by Sufiya  ·  Store Owner Handbook', 48, y, { lineBreak: false });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORS.muted)
    .text(`Page ${pageNum} of ${totalPages}`, doc.page.width - 148, y, {
      width: 100,
      align: 'right',
      lineBreak: false,
    });
  doc.restore();
}

function drawSectionHeading(doc: PDFKit.PDFDocument, eyebrow: string, title: string, y: number): number {
  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(COLORS.bronze)
    .text(eyebrow.toUpperCase(), 48, y, { characterSpacing: 1.6 });
  doc
    .font('Times-Roman')
    .fontSize(26)
    .fillColor(COLORS.espresso)
    .text(title, 48, y + 14);
  const lineY = y + 48;
  doc.moveTo(48, lineY).lineTo(doc.page.width - 48, lineY).lineWidth(0.8).strokeColor(COLORS.bronze).stroke();
  return lineY + 18;
}

function drawStepCard(
  doc: PDFKit.PDFDocument,
  stepNum: string,
  heading: string,
  body: string,
  y: number,
  height = 68,
): number {
  const cardW = doc.page.width - 96;
  doc.save();
  doc.rect(48, y, cardW, height).fillAndStroke(COLORS.white, COLORS.sand);
  doc.rect(48, y, 4, height).fill(COLORS.bronze);
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor(COLORS.bronze)
    .text(`STEP ${stepNum}`, 64, y + 12);
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(COLORS.espresso)
    .text(heading, 114, y + 11, { width: cardW - 80 });
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor(COLORS.taupe)
    .text(body, 64, y + 30, { width: cardW - 30, lineGap: 3 });
  doc.restore();
  return y + height + 10;
}

function drawBulletList(doc: PDFKit.PDFDocument, items: string[], y: number): number {
  let currY = y;
  const width = doc.page.width - 114;
  for (const item of items) {
    doc.circle(56, currY + 5, 2.2).fill(COLORS.bronze);
    doc
      .font('Helvetica')
      .fontSize(9.6)
      .fillColor(COLORS.taupe)
      .text(item, 66, currY, { width, lineGap: 2.5 });
    currY += doc.heightOfString(item, { width, lineGap: 2.5 }) + 7;
  }
  return currY;
}

function drawCallout(doc: PDFKit.PDFDocument, title: string, body: string, y: number, height = 64): number {
  const w = doc.page.width - 96;
  doc.save();
  doc.rect(48, y, w, height).fillAndStroke(COLORS.linen, COLORS.sand);
  doc.font('Helvetica-Bold').fontSize(9.5).fillColor(COLORS.espresso).text(title, 62, y + 12, { width: w - 28 });
  doc.font('Helvetica').fontSize(9.2).fillColor(COLORS.taupe).text(body, 62, y + 27, { width: w - 28, lineGap: 2.5 });
  doc.restore();
  return y + height + 14;
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const doc = new PDFDocument({
  size: 'A4',
  margin: 48,
  info: {
    Title: 'KB by Sufiya — Store Management Guide',
    Author: 'KB by Sufiya Atelier',
    Subject: 'How to add, edit, delete products, manage stock, upload images and hero videos',
  },
});

const stream = fs.createWriteStream(OUT_FILE);
doc.pipe(stream);

const TOTAL_PAGES = 5;

// ================= PAGE 1: COVER =================
drawPageBg(doc);
doc.rect(0, 0, doc.page.width, 180).fill(COLORS.espresso);
doc
  .font('Helvetica-Bold')
  .fontSize(9)
  .fillColor('#E8C99D')
  .text('STORE OWNER HANDBOOK  ·  EDITION 1.0', 48, 54, { characterSpacing: 2 });
doc
  .font('Times-Roman')
  .fontSize(40)
  .fillColor(COLORS.alabaster)
  .text('KB by Sufiya', 48, 76);
doc
  .font('Times-Italic')
  .fontSize(15)
  .fillColor('#E8DFD2')
  .text('Complete Guide to Updating Videos, Images, Products & Stock', 48, 126);

let y = 216;
doc.font('Times-Roman').fontSize(20).fillColor(COLORS.espresso).text('What This Guide Covers', 48, y);
y += 32;

const toc = [
  ['01', 'Hero Background Video & Images', 'Upload MP4/WebM/MOV clips, paste HTTPS links, adjust contrast veil, or switch to a still image.'],
  ['02', 'Adding New Products & Photos', 'Create new ethnic wear pieces, upload JPG/PNG/WebP photos, set S–XXXL pricing, and assign categories.'],
  ['03', 'Editing, Deleting & Out of Stock', 'Update prices or descriptions, mark sold-out items Out of Stock in one click, or permanently delete items.'],
  ['04', 'Bespoke & Above-XXXL Requests', 'Review customer custom-size requests (4XL, 5XL, 6XL+) with full bust, waist, and hip measurements.'],
  ['05', 'Quick Technical Reference', 'Key color palette, file size limits, data backup paths, and backend API routes.'],
];

for (const [num, title, desc] of toc) {
  doc.save();
  doc.rect(48, y, doc.page.width - 96, 56).fillAndStroke(COLORS.white, COLORS.sand);
  doc.font('Times-Roman').fontSize(20).fillColor(COLORS.bronze).text(num, 64, y + 16);
  doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.espresso).text(title, 104, y + 13);
  doc.font('Helvetica').fontSize(9.2).fillColor(COLORS.taupe).text(desc, 104, y + 30, { width: 376 });
  doc.restore();
  y += 66;
}

y += 12;
doc.font('Helvetica-Bold').fontSize(8.5).fillColor(COLORS.bronze).text('ACTIVE BRAND COLOR PALETTE (ZERO GREEN)', 48, y, { characterSpacing: 1.4 });
y += 18;
const swatches = [
  ['Silk Alabaster', '#FAF7F2'],
  ['Champagne Linen', '#F2ECE3'],
  ['Deep Espresso', '#2E221B'],
  ['Antique Bronze', '#8B5A2B'],
  ['Warm Taupe', '#6A5A4E'],
];
let sx = 48;
for (const [label, hex] of swatches) {
  doc.save();
  doc.rect(sx, y, 88, 34).fillAndStroke(hex, COLORS.sand);
  doc.font('Helvetica-Bold').fontSize(8).fillColor(COLORS.espresso).text(label, sx, y + 40, { width: 88 });
  doc.font('Helvetica').fontSize(7.5).fillColor(COLORS.muted).text(hex, sx, y + 51, { width: 88 });
  doc.restore();
  sx += 101;
}

drawFooter(doc, 1, TOTAL_PAGES);

// ================= PAGE 2: HERO VIDEO & IMAGES =================
doc.addPage();
drawPageBg(doc);
y = drawSectionHeading(doc, 'Section 01', 'Hero Background Video & Images', 48);

doc
  .font('Helvetica')
  .fontSize(10)
  .fillColor(COLORS.taupe)
  .text(
    'Your homepage hero plays your vertical wedding suit campaign video automatically (muted, looping, and mobile-ready). On desktop, it sits inside a light Silk Alabaster canvas with zero green shade. You can replace the video or switch back to a still image anytime — no coding required.',
    48,
    y,
    { width: doc.page.width - 96, lineGap: 3 },
  );
y += 62;

y = drawStepCard(
  doc,
  '1',
  'Open the Hero Video Editor',
  'Click the "Hero Video" button in the top navigation bar on desktop, OR click the "Change Video" button sitting at the bottom-right corner of the hero video on desktop or mobile.',
  y,
);
y = drawStepCard(
  doc,
  '2',
  'Upload a New Video File (Recommended)',
  'Inside "Upload Video File", click "Choose Video" and select an MP4, WebM, or MOV clip from your computer or phone (up to 45 MB). It uploads directly to your server, saves automatically, and activates immediately.',
  y,
  74,
);
y = drawStepCard(
  doc,
  '3',
  'Or Paste a Public HTTPS Video URL',
  'If your video is hosted on a CDN or cloud storage with a direct .mp4 / .webm / .mov HTTPS link, paste it into the URL box and click "Save Backdrop". Note: Instagram/TikTok/YouTube page links do not autoplay — download the MP4 first and upload it.',
  y,
  78,
);
y = drawStepCard(
  doc,
  '4',
  'Switch Back to a Still Editorial Image (or Edit Text)',
  'Click the "Editorial Still" tab or "Use Editorial Image" at the bottom-left to pause video mode. In the same window you can edit the Eyebrow Line, Headline, Subtitle, and Overlay Contrast Veil slider (keep it low, 10%–20%, for bright videos).',
  y,
  78,
);

y += 8;
y = drawCallout(
  doc,
  'Best Practices for Hero Videos',
  '• Format: MP4 (H.264) gives fastest loading across Safari, Chrome, and iPhone.\n• Length: 6–15 seconds loops smoothly and keeps page loads snappy.\n• Audio: Background hero videos are always muted so browsers allow autoplay.\n• Framing: Vertical 9:16 reels look seamless in both the desktop split-canvas and full-screen mobile hero.',
  y,
  92,
);

y = drawCallout(
  doc,
  'To Remove / Delete a Custom Video',
  'Open Hero Video → click "Use Editorial Image" to stop displaying the video immediately. To delete the uploaded file from the server disk as well, remove the old file inside the data/uploads/ folder.',
  y,
  66,
);

drawFooter(doc, 2, TOTAL_PAGES);

// ================= PAGE 3: PRODUCTS & IMAGES =================
doc.addPage();
drawPageBg(doc);
y = drawSectionHeading(doc, 'Section 02', 'Adding & Editing Products + Photos', 48);

doc
  .font('Helvetica')
  .fontSize(10)
  .fillColor(COLORS.taupe)
  .text(
    'Everything in your catalog — Bridal Lehengas, Salwar Suits, Palazzo Sets, and Anarkali Gowns — is managed live inside the built-in Store Manager. Every product you add automatically includes standard sizes S–XXXL, the interactive measurement chart, Custom tailoring, and above-XXXL requests.',
    48,
    y,
    { width: doc.page.width - 96, lineGap: 3 },
  );
y += 60;

y = drawStepCard(
  doc,
  '1',
  'Open "Manage Store"',
  'Click the "Manage" button in the top navigation bar (desktop), "Manage Products & Stock" under the hero headline, or "Manage Store (Add / Edit / Stock)" inside the website footer.',
  y,
);
y = drawStepCard(
  doc,
  '2',
  'Add a New Product',
  'Click "+ Add Product". Fill in Product Name, Category (Bridal Lehengas, Salwar Suits, Palazzo Sets, or Anarkali Gowns), Subcategory, Occasion, Price (INR), Stock Count, Fabric, Colorway, and a short Description.',
  y,
  74,
);
y = drawStepCard(
  doc,
  '3',
  'Add or Change a Product Photo',
  'Inside the Product Image box, click "Upload Photo" to pick a JPG, PNG, or WebP photo (max 10 MB) from your device — OR paste a direct HTTPS image URL. Portrait 3:4 photos look sharpest in the gallery grid.',
  y,
  72,
);
y = drawStepCard(
  doc,
  '4',
  'Edit an Existing Product',
  'On the "All Products" list, click "Edit" next to any item. Update the name, price, photo, category, fabric, or stock count, then click "Save Changes". The storefront updates right away.',
  y,
);
y = drawStepCard(
  doc,
  '5',
  'Delete a Product Permanently',
  'Click "Delete" next to the product → click the red "Confirm" button to verify. Deleting removes the item from your catalog and automatically cleans it out of customer bags and wishlists.',
  y,
);

y += 8;
drawCallout(
  doc,
  'Tip: Want to Add Product Videos Later?',
  'Keep short product clips (5–10 sec MP4) under 15 MB. You can feature any seasonal outfit reel in the Hero Video banner immediately, or send the video to your developer to embed inside the product detail gallery.',
  y,
  66,
);

drawFooter(doc, 3, TOTAL_PAGES);

// ================= PAGE 4: OUT OF STOCK & BESPOKE =================
doc.addPage();
drawPageBg(doc);
y = drawSectionHeading(doc, 'Section 03', 'Out of Stock, Inventory & Size Requests', 48);

doc
  .font('Helvetica-Bold')
  .fontSize(12)
  .fillColor(COLORS.espresso)
  .text('Marking a Product Out of Stock (or Back In Stock)', 48, y);
y += 22;

y = drawStepCard(
  doc,
  '1',
  'One-Click Out of Stock Toggle',
  'Open Manage Store → find the product → click "Mark Out of Stock". Its stock count instantly drops to 0. To bring it back later, click "Mark In Stock" (restores 5 pcs), or click "Edit" to enter an exact quantity.',
  y,
  72,
);

y = drawCallout(
  doc,
  'What Customers See When an Item Is Out of Stock',
  '• The gallery photo gently softens with a refined "Out of Stock" strip along the bottom edge.\n• The hover "Quick Add" button is hidden so shoppers cannot accidentally add it to their bag.\n• Inside the product modal, "Add to Bag" is disabled and displays "Currently Out of Stock".\n• Customers can still click "Need larger than XXXL? Send a size request with measurements" to request a custom restock or made-to-order piece.\n• The backend server also blocks direct cart API requests when stockCount is 0.',
  y,
  106,
);

y += 8;
doc
  .font('Helvetica-Bold')
  .fontSize(12)
  .fillColor(COLORS.espresso)
  .text('Standard Sizing (S–XXXL) & Above-XXXL Requests', 48, y);
y += 20;

y = drawBulletList(
  doc,
  [
    'All clothing items automatically offer sizes S, M, L, XL, XXL, XXXL, and Custom.',
    'Shoppers can open the Measurement Chart (in inches: Bust, Waist, Hip, Shoulder, Length, Sleeve) right inside every product window.',
    'Clicking a row in the chart selects that size; choosing "Custom" opens tailored measurement inputs.',
    'For sizes above XXXL (4XL, 5XL, 6XL, or bespoke proportions), shoppers submit their required size, Bust, Waist, Hip, Shoulder, Sleeve, Length, and contact info. Requests save to the Bespoke panel with a tracking ID (AT-XXXX).',
  ],
  y,
);

y += 12;
doc
  .font('Helvetica-Bold')
  .fontSize(12)
  .fillColor(COLORS.espresso)
  .text('How to Swap Images Manually (If Hosting Files Yourself)', 48, y);
y += 20;

y = drawBulletList(
  doc,
  [
    'Existing static images live inside:  src/assets/images/',
    'Uploaded storefront media & default hero video live inside:  public/assets/aistudio/  and  data/uploads/',
    'After replacing any file in src/assets/images/, rebuild the app so the updated images are bundled.',
    'Using the in-app "Manage" and "Hero Video" buttons requires NO rebuild and takes effect immediately.',
  ],
  y,
);

drawFooter(doc, 4, TOTAL_PAGES);

// ================= PAGE 5: TECHNICAL REFERENCE =================
doc.addPage();
drawPageBg(doc);
y = drawSectionHeading(doc, 'Section 04', 'Quick Reference & Developer Notes', 48);

doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.espresso).text('Built-In Backend Endpoints', 48, y);
y += 18;

const rows: Array<[string, string, string]> = [
  ['GET / PUT', '/api/hero-media', 'Read or update hero video URL, mode, copy, and overlay veil.'],
  ['POST', '/api/hero-media/upload', 'Upload raw MP4, WebM, or MOV video file (max 45 MB).'],
  ['GET', '/api/products', 'List & filter clothing catalog (category, price, occasion, search).'],
  ['POST', '/api/products', 'Add a new product (auto-assigns S–XXXL & Custom sizes).'],
  ['PUT', '/api/products/:id', 'Edit product details, image, price, or stockCount (0 = OOS).'],
  ['DELETE', '/api/products/:id', 'Delete a product and clean it from bags/wishlists.'],
  ['POST', '/api/products/upload-image', 'Upload JPG, PNG, or WebP product image (max 10 MB).'],
  ['GET / POST', '/api/inquiries', 'View or submit Bespoke & above-XXXL custom size requests.'],
  ['GET', '/api/guide-pdf', 'Download this Store Management Guide PDF.'],
];

const colX = [48, 128, 304];
const colW = [80, 176, 243];
doc.rect(48, y, doc.page.width - 96, 24).fill(COLORS.espresso);
doc.font('Helvetica-Bold').fontSize(8.5).fillColor(COLORS.alabaster);
doc.text('METHOD', colX[0] + 8, y + 7, { width: colW[0] });
doc.text('ENDPOINT', colX[1] + 4, y + 7, { width: colW[1] });
doc.text('PURPOSE', colX[2] + 4, y + 7, { width: colW[2] });
y += 24;

rows.forEach(([method, endpoint, purpose], idx) => {
  const rowBg = idx % 2 === 0 ? COLORS.white : COLORS.linen;
  doc.rect(48, y, doc.page.width - 96, 26).fillAndStroke(rowBg, COLORS.sand);
  doc.font('Helvetica-Bold').fontSize(8).fillColor(COLORS.bronze).text(method, colX[0] + 8, y + 8, { width: colW[0] });
  doc.font('Courier').fontSize(7.8).fillColor(COLORS.espresso).text(endpoint, colX[1] + 4, y + 8, { width: colW[1] });
  doc.font('Helvetica').fontSize(8).fillColor(COLORS.taupe).text(purpose, colX[2] + 4, y + 8, { width: colW[2] - 8 });
  y += 26;
});

y += 22;
doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.espresso).text('Where Your Store Data Lives', 48, y);
y += 18;
y = drawBulletList(
  doc,
  [
    'data/store.json — Stores all products, stock counts, hero video settings, orders, wishlists, and custom size requests.',
    'data/uploads/ — Stores videos and product photos uploaded through the website buttons.',
    'public/guides/KB-by-Sufiya-Store-Management-Guide.pdf — This downloadable handbook.',
    'Back up the data/ folder regularly before major hosting migrations or bulk edits.',
  ],
  y,
);

y += 14;
doc.font('Helvetica-Bold').fontSize(11).fillColor(COLORS.espresso).text('Security & Upload Safeguards', 48, y);
y += 18;
y = drawBulletList(
  doc,
  [
    'Video uploads allow only MP4, WebM, and MOV up to 45 MB.',
    'Image uploads allow only JPG, PNG, and WebP up to 10 MB.',
    'Unsafe URL schemes (javascript:, data:) and private localhost links are rejected automatically.',
    'All uploaded filenames are randomized and strictly locked inside data/uploads/.',
    'Before publishing publicly, place the Manage Store & upload actions behind an owner login password.',
  ],
  y,
);

y += 20;
doc.rect(48, y, doc.page.width - 96, 60).fillAndStroke(COLORS.espresso, COLORS.espresso);
doc.font('Times-Italic').fontSize(15).fillColor(COLORS.alabaster).text('KB by Sufiya — Crafted with care, tailored for every silhouette.', 64, y + 20, { width: doc.page.width - 128, align: 'center' });

drawFooter(doc, 5, TOTAL_PAGES);

doc.end();

stream.on('finish', () => {
  const stats = fs.statSync(OUT_FILE);
  console.log(`Generated ${OUT_FILE} (${stats.size} bytes)`);
});
