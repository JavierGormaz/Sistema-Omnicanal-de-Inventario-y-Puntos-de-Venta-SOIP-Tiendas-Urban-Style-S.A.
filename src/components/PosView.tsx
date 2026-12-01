import { useState } from 'react';
import { Search, RotateCcw, CheckCircle2 } from 'lucide-react';
import type {
  InventoryMap,
  PosFilterBucket,
  Product,
  StoreLocation,
} from '../domain/soipTypes';
import { LOCAL_POS_LOCATION_ID } from '../domain/soipSeed';
import {
  filterPosProducts,
  formatClp,
  getLocationStock,
  getProductTotalStock,
} from '../domain/soipLogic';

interface PosViewProps {
  products: Product[];
  locations: StoreLocation[];
  inventory: InventoryMap;
  selectedSku: string;
  selectedLocationId: string;
  touchCount: number;
  lastSyncLatencyMs: number;
  lastSyncLabel: string;
  onSearchOrFilterTouch: () => void;
  onSelectSku: (sku: string) => void;
  onSelectBranch: (locationId: string) => void;
  onResetPosFlow: () => void;
}

const POS_FILTERS: PosFilterBucket[] = [
  'TODOS',
  'MUJER',
  'HOMBRE',
  'URBANO',
  'ACCESORIOS',
];

export function PosView({
  products,
  locations,
  inventory,
  selectedSku,
  selectedLocationId,
  touchCount,
  lastSyncLatencyMs,
  lastSyncLabel,
  onSearchOrFilterTouch,
  onSelectSku,
  onSelectBranch,
  onResetPosFlow,
}: PosViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [posFilter, setPosFilter] = useState<PosFilterBucket>('TODOS');
  const [showAll35Branches, setShowAll35Branches] = useState(false);

  const filteredProducts = filterPosProducts(products, searchQuery, posFilter);
  const activeProduct =
    products.find((p) => p.sku === selectedSku) ?? products[0];

  const localPosStock = getLocationStock(
    inventory,
    activeProduct.sku,
    LOCAL_POS_LOCATION_ID
  );

  const otherLocations = locations.filter(
    (loc) => loc.id !== LOCAL_POS_LOCATION_ID
  );

  const displayedLocations = showAll35Branches
    ? otherLocations
    : otherLocations.filter(
        (loc) =>
          loc.isPrimary ||
          getLocationStock(inventory, activeProduct.sku, loc.id) > 0
      );

  const consultedLocation =
    locations.find((l) => l.id === selectedLocationId) ?? locations[0];
  const consultedStock = getLocationStock(
    inventory,
    activeProduct.sku,
    consultedLocation.id
  );
  const latencySeconds = (lastSyncLatencyMs / 1000).toFixed(1);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">
      {/* Live POS Header Metrics (HU-1 & RNF-08) */}
      <div className="mb-8 border border-[#111111] bg-[#F4F4F4] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CC0000]">
              HU-1 &middot; RF-1 &middot; TERMINAL PUNTO DE VENTA
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#111111] md:text-3xl">
              Caja POS — Consulta Inter-Sucursal (HU-1)
            </h1>
          </div>

          <div className="flex flex-wrap items-stretch gap-3 lg:flex-nowrap lg:shrink-0">
            {/* Touch Counter RNF-08 */}
            <div className="border border-[#111111] bg-white px-4 py-2 whitespace-nowrap shrink-0">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#555555]">
                Contador de Toques (RNF-08)
              </p>
              <p
                data-testid="pos-touch-counter"
                className={`font-mono text-base font-bold tabular-nums ${
                  touchCount <= 4 ? 'text-[#111111]' : 'text-[#CC0000]'
                }`}
              >
                {touchCount} de 4 máx.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPosFilter('TODOS');
                onResetPosFlow();
              }}
              className="flex items-center gap-2 border border-[#111111] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#111111] hover:text-white cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reiniciar flujo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Inter-Branch Query (Left) + Read-Only Consulted Branch Detail (Right) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* RF-1: Inter-Branch Query */}
        <section
          aria-label="Consulta inter-sucursal de stock"
          className="flex flex-col gap-6 lg:col-span-7"
        >
          {/* Search & Filters */}
          <div className="border border-[#111111] bg-white p-5">
            <div className="flex flex-col gap-4">
              <div>
                <label
                  htmlFor="pos-sku-search"
                  className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#111111]"
                >
                  Buscar producto por SKU o nombre
                </label>
                <div className="relative mt-1.5 flex items-center">
                  <Search
                    className="pointer-events-none absolute left-3 h-4 w-4 text-[#555555]"
                    aria-hidden="true"
                  />
                  <input
                    id="pos-sku-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      if (searchQuery === '' && e.target.value.length > 0) {
                        onSearchOrFilterTouch();
                      }
                      setSearchQuery(e.target.value);
                    }}
                    placeholder="Ej: SKU-URB-210, Polerón Cropped..."
                    className="w-full border border-[#111111] bg-white py-2.5 pr-4 pl-10 text-sm text-[#111111] placeholder:text-[#777777] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                  />
                </div>
              </div>

              <div
                role="group"
                aria-label="Filtros POS"
                className="flex flex-wrap items-center gap-2"
              >
                {POS_FILTERS.map((filter) => {
                  const active = posFilter === filter;
                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => {
                        setPosFilter(filter);
                        onSearchOrFilterTouch();
                      }}
                      className={`border border-[#111111] px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#111111] text-white'
                          : 'bg-white text-[#111111] hover:bg-[#F4F4F4]'
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>

              {/* SKU Selection Grid */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {filteredProducts.map((product) => {
                  const total = getProductTotalStock(inventory, product.sku);
                  const active = product.sku === activeProduct.sku;
                  return (
                    <button
                      key={product.sku}
                      type="button"
                      onClick={() => onSelectSku(product.sku)}
                      className={`flex flex-col items-start border border-[#111111] p-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#111111] text-white'
                          : 'bg-[#F4F4F4] text-[#111111] hover:bg-white'
                      }`}
                    >
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-neutral-300' : 'text-[#555555]'
                        }`}
                      >
                        {product.sku} &middot; Global: {total} un.
                      </span>
                      <span className="mt-1 text-xs font-semibold leading-snug">
                        {product.name}
                      </span>
                      <span className="mt-1 font-mono text-xs tabular-nums">
                        {formatClp(product.priceClp)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Local POS Store Stock Status (Mall Plaza Vespucio) */}
          <div
            role="status"
            className={`border p-4 ${
              localPosStock === 0
                ? 'border-[#CC0000] bg-white'
                : 'border-[#111111] bg-[#F4F4F4]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#555555]">
                  Stock en Tienda POS Local &middot; {activeProduct.sku}
                </p>
                <p
                  className={`mt-0.5 text-sm font-bold tabular-nums ${
                    localPosStock === 0 ? 'text-[#CC0000]' : 'text-[#111111]'
                  }`}
                >
                  {localPosStock === 0
                    ? 'Mall Plaza Vespucio (0 unidades - Sin stock local)'
                    : `Mall Plaza Vespucio (${localPosStock} unidades disponibles en tienda local)`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectBranch(LOCAL_POS_LOCATION_ID)}
                className={`border border-[#111111] px-3.5 py-2 text-xs font-semibold uppercase tracking-wider cursor-pointer ${
                  selectedLocationId === LOCAL_POS_LOCATION_ID
                    ? 'bg-[#111111] text-white'
                    : 'bg-white text-[#111111] hover:bg-[#111111] hover:text-white'
                }`}
              >
                {selectedLocationId === LOCAL_POS_LOCATION_ID
                  ? 'CONSULTADA'
                  : 'CONSULTAR LOCAL'}
              </button>
            </div>
          </div>

          {/* Inter-Branch & Warehouse Stock Table */}
          <div className="border border-[#111111] bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111111] bg-[#F4F4F4] px-4 py-3">
              <div>
                <h2 className="font-display text-sm font-bold uppercase tracking-wider text-[#111111]">
                  Disponibilidad en Tiempo Real — Otras Sucursales y Bodegas
                </h2>
                <p className="font-mono text-[11px] text-[#555555] tabular-nums">
                  Mostrando {displayedLocations.length} de {otherLocations.length}{' '}
                  sedes remotas (Red total: 35 sedes)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAll35Branches((prev) => !prev)}
                className="border border-[#111111] bg-white px-3 py-1.5 font-mono text-[11px] font-semibold uppercase text-[#111111] hover:bg-[#111111] hover:text-white cursor-pointer whitespace-nowrap"
              >
                {showAll35Branches
                  ? 'Ver principales / con stock'
                  : 'Ver las 35 sucursales'}
              </button>
            </div>

            <div className="max-h-[420px] overflow-y-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 border-b border-[#111111] bg-white font-mono text-[11px] uppercase text-[#555555]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Sucursal / Bodega</th>
                    <th className="px-3 py-3 font-semibold">Tipo</th>
                    <th className="px-3 py-3 text-right font-semibold">Stock</th>
                    <th className="px-4 py-3 text-right font-semibold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#111111]/15">
                  {displayedLocations.map((loc) => {
                    const qty = getLocationStock(
                      inventory,
                      activeProduct.sku,
                      loc.id
                    );
                    const isConsulted = selectedLocationId === loc.id;

                    return (
                      <tr
                        key={loc.id}
                        className={
                          isConsulted
                            ? 'bg-[#F4F4F4]'
                            : 'bg-white hover:bg-[#F4F4F4]/60'
                        }
                      >
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#111111]">
                            {loc.name}
                          </p>
                          <p className="font-mono text-[11px] text-[#555555]">
                            {loc.commune}, {loc.region}
                          </p>
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-[#444444]">
                          {loc.type}
                        </td>
                        <td
                          className={`px-3 py-3 text-right font-mono text-xs font-bold tabular-nums ${
                            qty === 0 ? 'text-[#CC0000]' : 'text-[#111111]'
                          }`}
                        >
                          {qty} un.
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onSelectBranch(loc.id)}
                            aria-label={`Seleccionar ${loc.name}`}
                            className={`border border-[#111111] px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                              isConsulted
                                ? 'bg-[#111111] text-white'
                                : 'bg-white text-[#111111] hover:bg-[#111111] hover:text-white'
                            }`}
                          >
                            {isConsulted ? 'CONSULTADA' : 'SELECCIONAR'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Read-Only Consulted Branch Detail (HU-1 / RNF-08) */}
        <aside
          aria-label="Detalle de Sucursal Consultada"
          className="border border-[#111111] bg-[#F4F4F4] p-6 lg:sticky lg:top-6 lg:col-span-5"
        >
          <div className="border-b border-[#111111] pb-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CC0000]">
              HU-1 &middot; RF-1 &middot; CONSULTA DE SOLO LECTURA
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#111111]">
              Detalle de Sucursal Consultada
            </h2>
          </div>

          {/* Product Summary */}
          <div className="mt-4 border border-[#111111] bg-white p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#555555]">
              PRENDA CONSULTADA
            </p>
            <p className="mt-0.5 font-display text-sm font-bold text-[#111111]">
              {activeProduct.sku} &mdash; {activeProduct.name}
            </p>
            <p className="mt-1 font-mono text-xs text-[#444444] tabular-nums">
              {activeProduct.categoryLabel} &middot; {activeProduct.sizeLabel} &middot;{' '}
              {formatClp(activeProduct.priceClp)}
            </p>
          </div>

          {/* Consulted Store Stock Box */}
          <div className="mt-4 border border-[#111111] bg-white p-4">
            <div className="flex items-start justify-between gap-3 border-b border-[#111111]/20 pb-3">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#555555]">
                  SUCURSAL / SEDE SELECCIONADA ({consultedLocation.type})
                </p>
                <p className="mt-1 font-display text-base font-bold text-[#111111]">
                  {consultedLocation.name}
                </p>
                <p className="mt-0.5 font-mono text-xs text-[#555555]">
                  {consultedLocation.commune}, {consultedLocation.region}
                </p>
              </div>
              <span
                data-testid="consulted-branch-stock"
                className={`border border-[#111111] px-3 py-1.5 font-mono text-sm font-bold tabular-nums whitespace-nowrap ${
                  consultedStock === 0
                    ? 'bg-white text-[#CC0000]'
                    : 'bg-[#111111] text-white'
                }`}
              >
                {consultedStock} un.
              </span>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#111111]"
                aria-hidden="true"
              />
              <p className="font-mono text-xs font-semibold text-[#111111] tabular-nums">
                Stock disponible verificado en &le; 2s ({latencySeconds}s &middot;{' '}
                {lastSyncLabel})
              </p>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#444444]">
              {consultedStock > 0
                ? `Existen ${consultedStock} unidades disponibles en tiempo real en ${consultedLocation.name}. Consulta informativa de solo lectura: no descuenta inventario desde Caja POS.`
                : `${consultedLocation.name} no registra unidades disponibles para ${activeProduct.sku} en la nube centralizada.`}
            </p>
          </div>

          {/* RNF-08 Counter Readout */}
          <div
            role="status"
            data-testid="pos-rnf08-summary"
            className="mt-4 border border-[#111111] bg-white p-4"
          >
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#555555]">
              MÉTRICA DE USABILIDAD POS
            </p>
            <p
              className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                touchCount <= 4 ? 'text-[#111111]' : 'text-[#CC0000]'
              }`}
            >
              Consulta completada en {touchCount} de 4 toques máx. (RNF-08)
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
