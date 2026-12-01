export type ChannelId = 'ecommerce' | 'pos';

export type WebNavCategory = 'ALL' | 'MUJER' | 'HOMBRE' | 'URBANO' | 'ACCESORIOS';

export type WebFilterBucket =
  | 'VER TODO'
  | 'URBANO MUJER'
  | 'URBANO HOMBRE'
  | 'ACCESORIOS MUJER'
  | 'ACCESORIOS HOMBRE';

export type PosFilterBucket = 'TODOS' | 'MUJER' | 'HOMBRE' | 'URBANO' | 'ACCESORIOS';

export interface StoreLocation {
  id: string;
  name: string;
  commune: string;
  region: string;
  type: 'TIENDA' | 'BODEGA';
  distanceKmFromOriente: number;
  isPrimary?: boolean;
  isLocalPos?: boolean;
}

export interface Product {
  sku: string;
  name: string;
  priceClp: number;
  categoryLabel: string;
  sizeLabel: string;
  navTags: Array<'MUJER' | 'HOMBRE' | 'URBANO' | 'ACCESORIOS'>;
  filterBuckets: Array<Exclude<WebFilterBucket, 'VER TODO'>>;
  imageUrl: string;
  description: string;
}

/**
 * Map of SKU -> locationId -> available unit count
 */
export type InventoryMap = Record<string, Record<string, number>>;

export type ReservationStatus = 'ACTIVE' | 'EXPIRED' | 'CONFIRMED';

export interface ClickCollectReservation {
  id: string;
  sku: string;
  locationId: string;
  quantity: number;
  remainingSeconds: number;
  status: ReservationStatus;
  createdAtLabel: string;
  orderCode?: string;
}

export interface ConfirmedWebOrder {
  id: string;
  orderCode: string;
  sku: string;
  productName: string;
  quantity: number;
  locationId: string;
  locationName: string;
  modality: 'Retiro en sucursal <= 2h';
  createdAtLabel: string;
  latencySeconds: number;
}
