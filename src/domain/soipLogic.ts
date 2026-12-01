import type {
  ClickCollectReservation,
  ConfirmedWebOrder,
  InventoryMap,
  PosFilterBucket,
  Product,
  StoreLocation,
  WebFilterBucket,
  WebNavCategory,
} from './soipTypes';

export const RESERVATION_DURATION_SECONDS = 15 * 60; // 15:00 minutes

export function formatClp(amount: number): string {
  const formatted = new Intl.NumberFormat('es-CL', {
    maximumFractionDigits: 0,
  }).format(amount);
  return `$${formatted} CLP`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(clamped / 60);
  const seconds = clamped % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getLocationStock(
  inventory: InventoryMap,
  sku: string,
  locationId: string
): number {
  return Math.max(0, inventory[sku]?.[locationId] ?? 0);
}

export function getProductTotalStock(inventory: InventoryMap, sku: string): number {
  const byLocation = inventory[sku];
  if (!byLocation) return 0;
  return Object.values(byLocation).reduce((sum, qty) => sum + Math.max(0, qty), 0);
}

export function filterWebProducts(
  products: Product[],
  navCategory: WebNavCategory,
  filterBucket: WebFilterBucket
): Product[] {
  return products.filter((product) => {
    const matchesNav =
      navCategory === 'ALL' || product.navTags.includes(navCategory);
    const matchesBucket =
      filterBucket === 'VER TODO' || product.filterBuckets.includes(filterBucket);
    return matchesNav && matchesBucket;
  });
}

export function filterPosProducts(
  products: Product[],
  searchQuery: string,
  filterBucket: PosFilterBucket
): Product[] {
  const q = searchQuery.trim().toLowerCase();
  return products.filter((product) => {
    const matchesFilter =
      filterBucket === 'TODOS' || product.navTags.includes(filterBucket);
    const matchesQuery =
      q.length === 0 ||
      product.sku.toLowerCase().includes(q) ||
      product.name.toLowerCase().includes(q) ||
      product.categoryLabel.toLowerCase().includes(q);
    return matchesFilter && matchesQuery;
  });
}

export function sortLocationsForWeb(
  locations: StoreLocation[],
  useGeolocation: boolean
): StoreLocation[] {
  const copy = [...locations];
  if (useGeolocation) {
    return copy.sort((a, b) => a.distanceKmFromOriente - b.distanceKmFromOriente);
  }
  return copy.sort((a, b) => {
    if (Boolean(a.isPrimary) !== Boolean(b.isPrimary)) {
      return a.isPrimary ? -1 : 1;
    }
    return a.name.localeCompare(b.name, 'es');
  });
}

export function cloneInventory(inventory: InventoryMap): InventoryMap {
  const next: InventoryMap = {};
  for (const [sku, locs] of Object.entries(inventory)) {
    next[sku] = { ...locs };
  }
  return next;
}

export interface CreateReservationResult {
  ok: boolean;
  error?: string;
  inventory: InventoryMap;
  reservation: ClickCollectReservation | null;
}

export function createReservation(
  inventory: InventoryMap,
  sku: string,
  locationId: string,
  quantity: number,
  reservationId: string,
  createdAtLabel: string
): CreateReservationResult {
  if (quantity <= 0) {
    return {
      ok: false,
      error: 'La cantidad debe ser al menos 1 unidad.',
      inventory,
      reservation: null,
    };
  }

  const currentStock = getLocationStock(inventory, sku, locationId);
  if (currentStock < quantity) {
    return {
      ok: false,
      error: 'La sucursal seleccionada no cuenta con stock disponible para reservar.',
      inventory,
      reservation: null,
    };
  }

  const nextInventory = cloneInventory(inventory);
  nextInventory[sku][locationId] = currentStock - quantity;

  const reservation: ClickCollectReservation = {
    id: reservationId,
    sku,
    locationId,
    quantity,
    remainingSeconds: RESERVATION_DURATION_SECONDS,
    status: 'ACTIVE',
    createdAtLabel,
  };

  return {
    ok: true,
    inventory: nextInventory,
    reservation,
  };
}

export function expireReservation(
  inventory: InventoryMap,
  reservation: ClickCollectReservation | null
): { inventory: InventoryMap; reservation: ClickCollectReservation | null } {
  if (!reservation || reservation.status !== 'ACTIVE') {
    return { inventory, reservation };
  }

  const nextInventory = cloneInventory(inventory);
  const current = getLocationStock(nextInventory, reservation.sku, reservation.locationId);
  if (!nextInventory[reservation.sku]) {
    nextInventory[reservation.sku] = {};
  }
  nextInventory[reservation.sku][reservation.locationId] =
    current + reservation.quantity;

  return {
    inventory: nextInventory,
    reservation: {
      ...reservation,
      remainingSeconds: 0,
      status: 'EXPIRED',
    },
  };
}

export interface ConfirmReservationResult {
  ok: boolean;
  error?: string;
  reservation: ClickCollectReservation | null;
  order: ConfirmedWebOrder | null;
}

/**
 * Confirms payment for an ACTIVE Click & Collect reservation.
 * CRITICAL: Does NOT deduct inventory again because the unit(s) were already
 * deducted and held when the 15:00 reservation began.
 */
export function confirmReservationPayment(
  reservation: ClickCollectReservation | null,
  product: Product | undefined,
  location: StoreLocation | undefined,
  orderId: string,
  orderCode: string,
  createdAtLabel: string
): ConfirmReservationResult {
  if (!reservation || reservation.status !== 'ACTIVE') {
    return {
      ok: false,
      error: 'La reserva expiró o no está activa. Seleccione una sucursal con stock para generar una nueva reserva.',
      reservation,
      order: null,
    };
  }
  if (!product || !location) {
    return {
      ok: false,
      error: 'Producto o sucursal inválida.',
      reservation,
      order: null,
    };
  }

  const confirmedReservation: ClickCollectReservation = {
    ...reservation,
    status: 'CONFIRMED',
    orderCode,
  };

  const order: ConfirmedWebOrder = {
    id: orderId,
    orderCode,
    sku: product.sku,
    productName: product.name,
    quantity: reservation.quantity,
    locationId: location.id,
    locationName: location.name,
    modality: 'Retiro en sucursal <= 2h',
    createdAtLabel,
    latencySeconds: 0.4,
  };

  return {
    ok: true,
    reservation: confirmedReservation,
    order,
  };
}
