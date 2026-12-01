import { useState } from 'react';
import { MapPin, Check, AlertTriangle, Clock, ShieldCheck } from 'lucide-react';
import type {
  ClickCollectReservation,
  ConfirmedWebOrder,
  InventoryMap,
  Product,
  StoreLocation,
} from '../domain/soipTypes';
import type { WebFilterBucket, WebNavCategory } from '../domain/soipTypes';
import {
  filterWebProducts,
  formatClp,
  formatCountdown,
  getLocationStock,
  getProductTotalStock,
  sortLocationsForWeb,
} from '../domain/soipLogic';

interface EcommerceViewProps {
  products: Product[];
  locations: StoreLocation[];
  inventory: InventoryMap;
  selectedSku: string;
  selectedLocationId: string;
  useGeolocation: boolean;
  reservation: ClickCollectReservation | null;
  lastConfirmedOrder: ConfirmedWebOrder | null;
  webMessage: { type: 'info' | 'error' | 'success'; text: string } | null;
  onSelectSkuAndReserve: (sku: string) => void;
  onSelectBranch: (locationId: string) => void;
  onToggleGeolocation: () => void;
  onStartReservation: () => void;
  onSimulateExpiration: () => void;
  onConfirmAndPay: () => void;
}

const TOP_NAV_LINKS: Array<{ id: WebNavCategory; label: string }> = [
  { id: 'ALL', label: 'COLECCIÓN 2026' },
  { id: 'MUJER', label: 'MUJER' },
  { id: 'HOMBRE', label: 'HOMBRE' },
  { id: 'URBANO', label: 'URBANO' },
  { id: 'ACCESORIOS', label: 'ACCESORIOS' },
];

const RECTANGULAR_FILTERS: WebFilterBucket[] = [
  'VER TODO',
  'URBANO MUJER',
  'URBANO HOMBRE',
  'ACCESORIOS MUJER',
  'ACCESORIOS HOMBRE',
];

export function EcommerceView({
  products,
  locations,
  inventory,
  selectedSku,
  selectedLocationId,
  useGeolocation,
  reservation,
  lastConfirmedOrder,
  webMessage,
  onSelectSkuAndReserve,
  onSelectBranch,
  onToggleGeolocation,
  onStartReservation,
  onSimulateExpiration,
  onConfirmAndPay,
}: EcommerceViewProps) {
  const [navCategory, setNavCategory] = useState<WebNavCategory>('ALL');
  const [filterBucket, setFilterBucket] = useState<WebFilterBucket>('VER TODO');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const visibleProducts = filterWebProducts(products, navCategory, filterBucket);
  const sortedLocations = sortLocationsForWeb(locations, useGeolocation);

  const activeProduct =
    products.find((p) => p.sku === selectedSku) ?? products[0];
  const activeLocation =
    locations.find((l) => l.id === selectedLocationId) ?? sortedLocations[0];
  const activeBranchStock = getLocationStock(
    inventory,
    activeProduct.sku,
    activeLocation.id
  );
  const activeTotalStock = getProductTotalStock(inventory, activeProduct.sku);

  const handleNavClick = (cat: WebNavCategory) => {
    setNavCategory(cat);
    if (cat === 'ALL') {
      setFilterBucket('VER TODO');
    } else {
      setFilterBucket('VER TODO');
    }
  };

  const handleFilterClick = (bucket: WebFilterBucket) => {
    setFilterBucket(bucket);
    setNavCategory('ALL');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">
      {/* Editorial Category Links + Single-Line Rectangular Filter Bar (HU-6 / RF-11) */}
      <div className="mb-8 border-b border-[#111111] pb-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#444444]">
              TIENDA WEB E-COMMERCE · COLECCIÓN 2026 · 35 SUCURSALES EN LÍNEA
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#111111] md:text-4xl">
              Catálogo Urbano Omnicanal
            </h1>
          </div>

          <nav
            aria-label="Categorías principales tienda web"
            className="flex flex-wrap items-center gap-6 text-xs font-semibold tracking-[0.1em]"
          >
            {TOP_NAV_LINKS.map((link) => {
              const isSelected = navCategory === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNavClick(link.id)}
                  className={`border-b-2 pb-1 uppercase transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#111111] ${
                    isSelected
                      ? 'border-[#CC0000] text-[#111111]'
                      : 'border-transparent text-[#555555] hover:border-[#111111] hover:text-[#111111]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Rectangular Filter Buttons in a single non-overlapping line */}
        <div
          role="group"
          aria-label="Filtros rectangulares de catálogo"
          className="mt-6 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1"
        >
          {RECTANGULAR_FILTERS.map((bucket) => {
            const active = filterBucket === bucket;
            return (
              <button
                key={bucket}
                type="button"
                onClick={() => handleFilterClick(bucket)}
                className={`border border-[#111111] px-4 py-2 text-xs font-semibold tracking-wider uppercase transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'bg-white text-[#111111] hover:bg-[#F4F4F4]'
                }`}
              >
                {bucket}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Catalog Grid (Left) + Click & Collect Panel (Right) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        {/* Product Grid */}
        <section aria-label="Listado de productos" className="lg:col-span-8">
          {visibleProducts.length === 0 ? (
            <div className="border border-[#111111] bg-[#F4F4F4] p-8 text-center">
              <p className="text-sm font-medium text-[#111111]">
                No hay prendas que coincidan con la combinación de filtros actual.
              </p>
              <button
                type="button"
                onClick={() => {
                  setNavCategory('ALL');
                  setFilterBucket('VER TODO');
                }}
                className="mt-4 border border-[#111111] bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#111111] hover:bg-[#111111] hover:text-white cursor-pointer"
              >
                VER TODO
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {visibleProducts.map((product) => {
                const totalStock = getProductTotalStock(inventory, product.sku);
                const isOutOfStock = totalStock === 0;
                const isSelected = selectedSku === product.sku;
                const isImageBroken = Boolean(brokenImages[product.sku]);

                return (
                  <article
                    key={product.sku}
                    className={`flex flex-col border border-[#111111] bg-white transition-transform duration-150 ${
                      isSelected ? 'ring-1 ring-[#111111]' : ''
                    }`}
                  >
                    {/* Editorial Product Image */}
                    <div className="relative aspect-[3/4] w-full overflow-hidden border-b border-[#111111] bg-[#F4F4F4]">
                      {!isImageBroken ? (
                        <img
                          src={product.imageUrl}
                          alt={`${product.name} — ${product.categoryLabel}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => ({
                              ...prev,
                              [product.sku]: true,
                            }))
                          }
                          className={`h-full w-full object-cover transition-opacity duration-200 ${
                            isOutOfStock ? 'opacity-65 grayscale' : 'opacity-100'
                          }`}
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                          <span className="font-mono text-xs font-semibold text-[#111111]">
                            {product.sku}
                          </span>
                          <span className="mt-2 font-display text-base font-semibold text-[#111111]">
                            {product.name}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Product Info */}
                    <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                      <div>
                        <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#555555]">
                          {product.sku} &middot; {product.categoryLabel} &middot;{' '}
                          {product.sizeLabel}
                        </p>
                        <h2 className="mt-1.5 font-display text-lg font-semibold leading-snug text-[#111111]">
                          {product.name}
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#444444]">
                          {product.description}
                        </p>
                      </div>

                      <div className="border-t border-[#111111]/20 pt-4">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-base font-semibold text-[#111111] tabular-nums">
                            {formatClp(product.priceClp)}
                          </span>
                        </div>

                        {/* Zero-Stock Control (HU-6 / RF-12 / PBI-03) */}
                        <div className="mt-2">
                          {isOutOfStock ? (
                            <p
                              role="status"
                              className="text-xs font-bold text-[#CC0000] tabular-nums"
                            >
                              Stock: 0 — Agotado en web y sucursales
                            </p>
                          ) : (
                            <p className="font-mono text-xs font-medium text-[#111111] tabular-nums">
                              Stock unificado disponible: {totalStock} un.
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isOutOfStock}
                          onClick={() => onSelectSkuAndReserve(product.sku)}
                          className={`mt-4 w-full border border-[#111111] px-4 py-3 text-xs font-semibold uppercase tracking-wider transition-colors duration-150 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                            isOutOfStock
                              ? 'cursor-not-allowed bg-[#F4F4F4] text-[#666666]'
                              : isSelected
                                ? 'cursor-pointer bg-[#111111] text-white'
                                : 'cursor-pointer bg-white text-[#111111] hover:bg-[#111111] hover:text-white'
                          }`}
                        >
                          {isOutOfStock
                            ? 'SIN STOCK'
                            : isSelected
                              ? 'SELECCIONADO PARA RETIRO'
                              : 'AGREGAR PARA RETIRO EN TIENDA'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Side Panel: Retiro en Tienda — Click & Collect (HU-2 / RF-3 / RF-4 / PBI-05) */}
        <aside
          aria-label="Panel Retiro en Tienda Click & Collect"
          className="border border-[#111111] bg-[#F4F4F4] p-6 lg:sticky lg:top-6 lg:col-span-4"
        >
          <div className="border-b border-[#111111] pb-4">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#CC0000]">
              HU-2 &middot; RF-3 / RF-4 &middot; PBI-05
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-[#111111]">
              Retiro en Tienda — Click &amp; Collect
            </h2>
          </div>

          {/* Selected Product Summary */}
          <div className="mt-4 border border-[#111111] bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] text-[#555555]">
                  {activeProduct.sku} &middot; {activeProduct.sizeLabel}
                </p>
                <p className="mt-0.5 font-display text-sm font-semibold text-[#111111]">
                  {activeProduct.name}
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-[#111111] tabular-nums whitespace-nowrap">
                {formatClp(activeProduct.priceClp)}
              </span>
            </div>
            <p className="mt-2 font-mono text-xs text-[#444444] tabular-nums">
              Stock global en red: {activeTotalStock} un.
            </p>
          </div>

          {/* Geolocation Button */}
          <div className="mt-4">
            <button
              type="button"
              onClick={onToggleGeolocation}
              className={`flex w-full items-center justify-center gap-2 border border-[#111111] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                useGeolocation
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#111111] hover:bg-[#111111] hover:text-white'
              }`}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>+ USAR MI GEOLOCALIZACIÓN</span>
            </button>
            {useGeolocation && (
              <p className="mt-2 font-mono text-[11px] font-medium text-[#111111]">
                Ubicación simulada: Santiago Oriente — Sucursales ordenadas por
                cercanía.
              </p>
            )}
          </div>

          {/* Manual Branch Selector */}
          <div className="mt-4">
            <label
              htmlFor="click-collect-branch"
              className="block font-mono text-xs font-semibold uppercase tracking-wider text-[#111111]"
            >
              Sucursal / Punto de Retiro (35 sedes)
            </label>
            <select
              id="click-collect-branch"
              value={selectedLocationId}
              onChange={(e) => onSelectBranch(e.target.value)}
              className="mt-1.5 w-full border border-[#111111] bg-white px-3 py-2.5 text-xs font-medium text-[#111111] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
            >
              {sortedLocations.map((loc) => {
                const branchQty = getLocationStock(
                  inventory,
                  activeProduct.sku,
                  loc.id
                );
                const distanceLabel = useGeolocation
                  ? ` (${loc.distanceKmFromOriente} km)`
                  : '';
                return (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                    {distanceLabel} — {branchQty} un.
                  </option>
                );
              })}
            </select>
            <p className="mt-1.5 font-mono text-xs text-[#111111] tabular-nums">
              Disponibilidad en {activeLocation.name}:{' '}
              <strong
                className={
                  activeBranchStock === 0 ? 'text-[#CC0000]' : 'text-[#111111]'
                }
              >
                {activeBranchStock} un.
              </strong>
            </p>
          </div>

          {/* Start / Hold Reservation Controls */}
          <div className="mt-5">
            {(!reservation || reservation.status !== 'ACTIVE') && (
              <button
                type="button"
                disabled={activeBranchStock === 0 || activeTotalStock === 0}
                onClick={onStartReservation}
                className={`w-full border border-[#111111] px-4 py-3 text-xs font-semibold uppercase tracking-wider transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] ${
                  activeBranchStock === 0 || activeTotalStock === 0
                    ? 'cursor-not-allowed bg-white text-[#777777]'
                    : 'cursor-pointer bg-[#111111] text-white hover:bg-[#333333]'
                }`}
              >
                {activeBranchStock === 0
                  ? 'SUCURSAL SIN STOCK PARA RESERVA'
                  : 'RESERVAR UNIDAD EN ESTA SUCURSAL (15:00 MIN)'}
              </button>
            )}
          </div>

          {/* Active Reservation Countdown Box */}
          {reservation && reservation.status === 'ACTIVE' && (
            <div className="mt-5 border border-[#111111] bg-white p-4">
              <div className="flex items-center justify-between border-b border-[#111111]/20 pb-3">
                <span className="flex items-center gap-1.5 font-mono text-xs font-semibold uppercase text-[#111111]">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  Reserva Temporal Activa
                </span>
                <span
                  data-testid="reservation-timer"
                  className="font-mono text-2xl font-bold text-[#CC0000] tabular-nums"
                >
                  {formatCountdown(reservation.remainingSeconds)}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#333333]">
                1 unidad de{' '}
                <strong className="font-mono">{reservation.sku}</strong> retenida
                temporalmente en{' '}
                <strong>
                  {locations.find((l) => l.id === reservation.locationId)?.name}
                </strong>
                . El stock ya fue descontado del inventario disponible mientras
                dura el temporizador.
              </p>

              <div className="mt-4 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onConfirmAndPay}
                  className="flex w-full items-center justify-center gap-2 border border-[#111111] bg-[#111111] px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#333333] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                >
                  <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Confirmar y Pagar (Simulación TLS 1.3)</span>
                </button>

                <button
                  type="button"
                  onClick={onSimulateExpiration}
                  className="w-full border border-[#111111] bg-[#F4F4F4] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#CC0000] hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
                >
                  Simular expiración de 15 min
                </button>
              </div>
            </div>
          )}

          {/* Expired Reservation State */}
          {reservation && reservation.status === 'EXPIRED' && (
            <div
              role="alert"
              className="mt-5 border border-[#CC0000] bg-white p-4 text-[#CC0000]"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="font-mono text-xs font-bold uppercase tabular-nums">
                  {formatCountdown(0)} &middot; RESERVA EXPIRADA — Stock liberado
                  automáticamente en la nube
                </span>
              </div>
              <p className="mt-2 text-xs text-[#111111]">
                La unidad reservada regresó al inventario unificado de la sucursal
                sin cargos efectuados.
              </p>
            </div>
          )}

          {/* Confirmed Click & Collect Receipt */}
          {lastConfirmedOrder && (
            <div
              role="status"
              data-testid="web-order-receipt"
              className="mt-5 border border-[#111111] bg-white p-4"
            >
              <div className="flex items-center gap-2 border-b border-[#111111]/20 pb-2">
                <Check className="h-4 w-4 text-[#111111]" aria-hidden="true" />
                <span className="font-mono text-xs font-bold uppercase text-[#111111]">
                  Pago Aprobado &middot; {lastConfirmedOrder.orderCode}
                </span>
              </div>
              <p className="mt-2.5 text-xs font-semibold text-[#111111]">
                Pedido confirmado y asignado en sucursal para retiro en máximo 2
                horas
              </p>
              <p className="mt-1.5 font-mono text-[11px] text-[#444444]">
                {lastConfirmedOrder.sku} &middot; {lastConfirmedOrder.locationName}{' '}
                &middot; Stock sincronizado en nube ({lastConfirmedOrder.latencySeconds}
                s &le; 2s).
              </p>
            </div>
          )}

          {webMessage && (
            <p
              role="status"
              className={`mt-4 border p-3 font-mono text-xs ${
                webMessage.type === 'error'
                  ? 'border-[#CC0000] bg-white text-[#CC0000]'
                  : 'border-[#111111] bg-white text-[#111111]'
              }`}
            >
              {webMessage.text}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
