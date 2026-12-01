import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialInventory,
  INITIAL_LOCATIONS,
  INITIAL_PRODUCTS,
} from './soipSeed';
import {
  confirmReservationPayment,
  createReservation,
  expireReservation,
  filterPosProducts,
  filterWebProducts,
  formatClp,
  formatCountdown,
  getLocationStock,
  getProductTotalStock,
  sortLocationsForWeb,
} from './soipLogic';

test('seed models 35 branches/warehouses and exact initial unified stock totals', () => {
  assert.equal(INITIAL_LOCATIONS.length, 35);
  const inv = createInitialInventory();

  assert.equal(getProductTotalStock(inv, 'SKU-URB-210'), 17);
  assert.equal(getLocationStock(inv, 'SKU-URB-210', 'mall-costanera'), 5);
  assert.equal(getLocationStock(inv, 'SKU-URB-210', 'bodega-central'), 9);
  assert.equal(getLocationStock(inv, 'SKU-URB-210', 'mall-parque-arauco'), 3);
  assert.equal(getLocationStock(inv, 'SKU-URB-210', 'mall-alto-las-condes'), 0);
  assert.equal(getLocationStock(inv, 'SKU-URB-210', 'mall-plaza-vespucio'), 0);

  assert.equal(getProductTotalStock(inv, 'SKU-URB-104'), 9);
  assert.equal(getProductTotalStock(inv, 'SKU-ACC-302'), 6);
  assert.equal(getProductTotalStock(inv, 'SKU-URB-412'), 0);
});

test('formatting helpers format CLP and MM:SS countdown cleanly', () => {
  assert.equal(formatClp(29990), '$29.990 CLP');
  assert.equal(formatCountdown(900), '15:00');
  assert.equal(formatCountdown(65), '01:05');
  assert.equal(formatCountdown(0), '00:00');
});

test('web and POS filters return expected products', () => {
  assert.equal(filterWebProducts(INITIAL_PRODUCTS, 'ALL', 'VER TODO').length, 4);
  assert.deepEqual(
    filterWebProducts(INITIAL_PRODUCTS, 'ALL', 'URBANO MUJER').map((p) => p.sku),
    ['SKU-URB-210']
  );
  assert.deepEqual(
    filterWebProducts(INITIAL_PRODUCTS, 'ALL', 'ACCESORIOS MUJER').map((p) => p.sku),
    ['SKU-ACC-302']
  );
  assert.deepEqual(
    filterWebProducts(INITIAL_PRODUCTS, 'ALL', 'ACCESORIOS HOMBRE').map((p) => p.sku),
    ['SKU-ACC-302']
  );
  assert.deepEqual(
    filterPosProducts(INITIAL_PRODUCTS, '412', 'TODOS').map((p) => p.sku),
    ['SKU-URB-412']
  );
});

test('geolocation sorts stores by proximity to Santiago Oriente', () => {
  const sorted = sortLocationsForWeb(INITIAL_LOCATIONS, true);
  assert.equal(sorted[0].id, 'mall-parque-arauco');
  assert.equal(sorted[1].id, 'open-kennedy');
  assert.equal(sorted[2].id, 'mall-costanera');
});

test('Click & Collect reservation holds stock, expires back to cloud, and confirms without double deduction', () => {
  const inv0 = createInitialInventory();

  // 1. Reserve 1 unit of SKU-URB-210 at Costanera (5 -> 4, total 17 -> 16)
  const res1 = createReservation(
    inv0,
    'SKU-URB-210',
    'mall-costanera',
    1,
    'res-1',
    '10:00:00'
  );
  assert.equal(res1.ok, true);
  assert.equal(getLocationStock(res1.inventory, 'SKU-URB-210', 'mall-costanera'), 4);
  assert.equal(getProductTotalStock(res1.inventory, 'SKU-URB-210'), 16);
  assert.equal(res1.reservation?.remainingSeconds, 900);

  // 2. Simulate 15-min expiration -> returns unit (4 -> 5, total 16 -> 17)
  const expired = expireReservation(res1.inventory, res1.reservation);
  assert.equal(expired.reservation?.status, 'EXPIRED');
  assert.equal(expired.reservation?.remainingSeconds, 0);
  assert.equal(getLocationStock(expired.inventory, 'SKU-URB-210', 'mall-costanera'), 5);
  assert.equal(getProductTotalStock(expired.inventory, 'SKU-URB-210'), 17);

  // 3. Reserve again and confirm payment -> NO double deduction
  const res2 = createReservation(
    expired.inventory,
    'SKU-URB-210',
    'mall-costanera',
    1,
    'res-2',
    '10:02:00'
  );
  assert.equal(getLocationStock(res2.inventory, 'SKU-URB-210', 'mall-costanera'), 4);

  const product = INITIAL_PRODUCTS.find((p) => p.sku === 'SKU-URB-210');
  const location = INITIAL_LOCATIONS.find((l) => l.id === 'mall-costanera');
  const confirmed = confirmReservationPayment(
    res2.reservation,
    product,
    location,
    'ord-1',
    'ORD-WEB-1001',
    '10:02:30'
  );

  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.reservation?.status, 'CONFIRMED');
  assert.equal(confirmed.order?.modality, 'Retiro en sucursal <= 2h');
  // Stock remains 4 (not 3)
  assert.equal(getLocationStock(res2.inventory, 'SKU-URB-210', 'mall-costanera'), 4);
  assert.equal(getProductTotalStock(res2.inventory, 'SKU-URB-210'), 16);
});

test('POS inter-branch stock lookup reads unified inventory without deducting stock', () => {
  const inv0 = createInitialInventory();
  const res = createReservation(
    inv0,
    'SKU-URB-210',
    'mall-costanera',
    1,
    'res-pos-check',
    '10:00:00'
  );

  assert.equal(getLocationStock(res.inventory, 'SKU-URB-210', 'mall-costanera'), 4);
  assert.equal(getLocationStock(res.inventory, 'SKU-URB-210', 'bodega-central'), 9);
  assert.equal(getLocationStock(res.inventory, 'SKU-URB-210', 'mall-plaza-vespucio'), 0);
});
