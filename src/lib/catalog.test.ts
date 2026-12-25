import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBagTotals,
  filterAndSortProducts,
  formatCAD,
  FREE_SHIPPING_THRESHOLD,
  getSubcategoriesForDepartment,
  SIZE_CHART,
  STANDARD_SHIPPING_FEE,
  STANDARD_SIZES,
  validateBespokeForm,
  validateCheckoutForm,
  validateCustomSizeRequest,
  validateHeroVideoUrl,
} from './catalog';
import { DEPARTMENTS, SEED_PRODUCTS } from './seedData';

test('catalog contains clothing departments only with S-XXXL + Custom sizes', () => {
  const deptIds = DEPARTMENTS.map((d) => d.id);
  assert.deepEqual(deptIds, ['lehengas', 'salwar-suits', 'palazzo-sets', 'anarkalis']);
  assert.ok(SEED_PRODUCTS.every((p) => p.sizes.join(',') === STANDARD_SIZES.join(',')));
  assert.equal(SIZE_CHART.length, 6);
  assert.equal(SIZE_CHART[0].size, 'S');
  assert.equal(SIZE_CHART[5].size, 'XXXL');
});

test('filterAndSortProducts filters by department and subcategory accurately', () => {
  const lehengas = filterAndSortProducts(SEED_PRODUCTS, { category: 'lehengas' });
  assert.equal(lehengas.length, 2);
  assert.ok(lehengas.every((p) => p.department === 'lehengas'));

  const bridalVelvet = filterAndSortProducts(SEED_PRODUCTS, {
    category: 'lehengas',
    subcategory: 'Velvet Bridal',
  });
  assert.equal(bridalVelvet.length, 1);
  assert.equal(bridalVelvet[0].subcategory, 'Velvet Bridal');
});

test('filterAndSortProducts searches across names, fabrics, and sorts by price', () => {
  const results = filterAndSortProducts(SEED_PRODUCTS, { search: 'banarasi' });
  assert.equal(results.length, 1);
  assert.equal(results[0].department, 'salwar-suits');

  const ascending = filterAndSortProducts(SEED_PRODUCTS, { sort: 'price_asc' });
  for (let i = 1; i < ascending.length; i++) {
    assert.ok(ascending[i].price >= ascending[i - 1].price);
  }

  const descending = filterAndSortProducts(SEED_PRODUCTS, { sort: 'price_desc' });
  for (let i = 1; i < descending.length; i++) {
    assert.ok(descending[i].price <= descending[i - 1].price);
  }
});

test('calculateBagTotals applies free shipping threshold accurately', () => {
  const empty = calculateBagTotals([]);
  assert.equal(empty.itemCount, 0);
  assert.equal(empty.shippingFee, 0);
  assert.equal(empty.total, 0);

  const below = calculateBagTotals([{ price: 10, quantity: 1 }]);
  assert.equal(below.subtotal, 10);
  assert.equal(below.shippingFee, STANDARD_SHIPPING_FEE);
  assert.equal(below.total, 10 + STANDARD_SHIPPING_FEE);

  const above = calculateBagTotals([{ price: FREE_SHIPPING_THRESHOLD, quantity: 1 }]);
  assert.equal(above.shippingFee, 0);
  assert.equal(above.total, FREE_SHIPPING_THRESHOLD);
});

test('formatCAD formats CAD with cents', () => {
  const formatted = formatCAD(84500);
  assert.ok(formatted.includes('84,500'));
  assert.ok(formatted.includes('CAD'));
});

test('getSubcategoriesForDepartment returns scoped or full list', () => {
  const palazzo = getSubcategoriesForDepartment(DEPARTMENTS, 'palazzo-sets');
  assert.deepEqual(palazzo, ['Embroidered Palazzo', 'Sharara Suits']);
  const all = getSubcategoriesForDepartment(DEPARTMENTS, 'all');
  assert.ok(all.includes('Velvet Bridal'));
  assert.ok(all.includes('Banarasi Silk'));
});

test('validateCheckoutForm rejects missing or malformed fields', () => {
  const invalid = validateCheckoutForm({
    fullName: 'A',
    email: 'invalid-email',
    phone: '123',
    address: 'Hi',
    city: '',
    postalCode: '12',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.address);
  assert.ok(invalid.errors.city);
  assert.ok(invalid.errors.postalCode);

  const valid = validateCheckoutForm({
    fullName: 'Meera Khan',
    email: 'meera@example.com',
    phone: '+91 98200 11223',
    address: '14 Heritage Court, Bandra West',
    city: 'Mumbai',
    postalCode: '400050',
    paymentMethod: 'COD',
  });
  assert.equal(valid.valid, true);
});

test('validateBespokeForm requires core consultation details', () => {
  const invalid = validateBespokeForm({
    fullName: '',
    email: 'bad',
    phone: '1234',
    garmentType: '',
    eventDate: '',
    notes: 'short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.notes);

  const valid = validateBespokeForm({
    fullName: 'Aisha Verma',
    email: 'aisha@example.com',
    phone: '9876543210',
    garmentType: 'Bridal Lehenga',
    fabricPreference: 'Silk Velvet',
    preferredPalette: 'Ivory Silk & Antique Bronze',
    measurements: { bust:'36.5', waist:'30', hip:'40', length:'' },
    notes: 'Looking for traditional zardozi arch motifs with a sheer double veil.',
  });
  assert.equal(valid.valid, true);
});

test('validateCustomSizeRequest validates above-XXXL requests cleanly', () => {
  const invalid = validateCustomSizeRequest({
    fullName: 'S',
    email: 'bad',
    phone: '123',
    sizeRequired: '',
    bust: '',
    waist: '',
    hip: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.sizeRequired);
  assert.ok(invalid.errors.bust);
  assert.ok(invalid.errors.waist);
  assert.ok(invalid.errors.hip);

  const valid = validateCustomSizeRequest({
    fullName: 'Sana Qureshi',
    email: 'sana@example.com',
    phone: '+91 98200 55443',
    sizeRequired: '5XL',
    bust: '48"',
    waist: '42"',
    hip: '52"',
    shoulder: '18"',
    length: '48"',
  });
  assert.equal(valid.valid, true);
});

test('validateHeroVideoUrl allows safe video URLs and uploaded media paths only', () => {
  assert.equal(validateHeroVideoUrl('').valid, true);
  assert.equal(validateHeroVideoUrl('/api/media/hero-12345.mp4').valid, true);
  assert.equal(
    validateHeroVideoUrl(
      '/assets/aistudio/Wedding_outfit_of_the_day__trending__trendingreels____fyp__reelkarofeelkaro__suit_349267bb.mp4',
    ).valid,
    true,
  );
  assert.equal(validateHeroVideoUrl('https://cdn.example.com/campaign.mp4').valid, true);
  assert.equal(validateHeroVideoUrl('javascript:alert(1)').valid, false);
  assert.equal(validateHeroVideoUrl('http://localhost:8080/video.mp4').valid, false);
  assert.equal(validateHeroVideoUrl('http://127.0.0.1/video.mp4').valid, false);
});

test('validateProductInput enforces required fields and allows stockCount 0 for out of stock', async () => {
  const { isProductInStock, validateProductImageUrl, validateProductInput } = await import('./catalog');
  assert.equal(isProductInStock({ stockCount: 0 }), false);
  assert.equal(isProductInStock({ stockCount: 3 }), true);

  assert.equal(validateProductImageUrl('/api/product-media/prod-abc123.jpg').valid, true);
  assert.equal(validateProductImageUrl('https://cdn.example.com/suit.webp').valid, true);
  assert.equal(validateProductImageUrl('javascript:alert(1)').valid, false);
  assert.equal(validateProductImageUrl('http://insecure.example.com/a.jpg').valid, false);

  const valid = validateProductInput({
    name: 'Saffron Wedding Suit',
    department: 'salwar-suits',
    subcategory: 'Festive Kurtas',
    price: 29500,
    stockCount: 0,
    fabric: 'Pure Organza & Silk',
    description: 'Hand-embroidered saffron wedding suit with organza dupatta.',
  });
  assert.equal(valid.valid, true);

  const invalid = validateProductInput({
    name: 'A',
    price: -10,
    stockCount: -1,
    fabric: '',
    description: 'short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.price);
  assert.ok(invalid.errors.stockCount);
});


test('Bespoke measurements require positive values in inches when supplied',()=>{
  for(const waist of ['','0','-2','35cm','999']){
    const result=validateBespokeForm({measurements:{bust:'36',waist,hip:'38',length:''}});
    assert.ok(result.errors.measurements);
  }
});

test('Bespoke accepts omitted, blank or free-text garment preferences',()=>{
  const brief={fullName:'Test Client',email:'client@example.com',phone:'2045550100',
    measurements:{bust:'35',waist:'30',hip:'39',length:''},notes:'Please suggest a suitable fabric.'};
  for(const preferences of [{},{garmentType:'',fabricPreference:'',preferredPalette:'',sizeRequired:''},
    {garmentType:'Flared kurta',fabricPreference:'Cotton voile',preferredPalette:'Pearl',sizeRequired:'Tall'}]){
    assert.equal(validateBespokeForm({...brief,...preferences}).valid,true);
  }
});
