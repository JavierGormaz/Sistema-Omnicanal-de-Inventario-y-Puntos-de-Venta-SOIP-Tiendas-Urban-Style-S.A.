import { useEffect, useRef, useState } from 'react';
import type {
  ChannelId,
  ClickCollectReservation,
  ConfirmedWebOrder,
  InventoryMap,
} from './domain/soipTypes';
import {
  createInitialInventory,
  INITIAL_LOCATIONS,
  INITIAL_PRODUCTS,
} from './domain/soipSeed';
import {
  confirmReservationPayment,
  createReservation,
  expireReservation,
  getLocationStock,
  sortLocationsForWeb,
} from './domain/soipLogic';
import { GlobalHeader } from './components/GlobalHeader';
import { EcommerceView } from './components/EcommerceView';
import { PosView } from './components/PosView';
import { GlobalFooter } from './components/GlobalFooter';

function formatClockTime(): string {
  const now = new Date();
  return now.toLocaleTimeString('es-CL', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export default function App() {
  const [activeChannel, setActiveChannel] = useState<ChannelId>('ecommerce');
  const [inventory, setInventory] = useState<InventoryMap>(() =>
    createInitialInventory()
  );

  // Sync telemetry (<= 2s bidirectional indicator)
  const [lastSyncLatencyMs, setLastSyncLatencyMs] = useState<number>(400);
  const [lastSyncLabel, setLastSyncLabel] = useState<string>(() =>
    formatClockTime()
  );

  // Web E-commerce & Click & Collect State (HU-6 & HU-2)
  const [webSelectedSku, setWebSelectedSku] = useState<string>('SKU-URB-210');
  const [webSelectedLocationId, setWebSelectedLocationId] =
    useState<string>('mall-costanera');
  const [useGeolocation, setUseGeolocation] = useState<boolean>(false);
  const [reservation, setReservation] =
    useState<ClickCollectReservation | null>(null);
  const [lastConfirmedWebOrder, setLastConfirmedWebOrder] =
    useState<ConfirmedWebOrder | null>(null);
  const [webMessage, setWebMessage] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  // POS Inter-Branch Consultation State (HU-1)
  const [posSelectedSku, setPosSelectedSku] = useState<string>('SKU-URB-210');
  const [posSelectedLocationId, setPosSelectedLocationId] =
    useState<string>('bodega-central');
  const [posTouchCount, setPosTouchCount] = useState<number>(0);

  const sequenceRef = useRef<number>(1001);
  const nextOrderSeq = () => {
    const val = sequenceRef.current;
    sequenceRef.current += 1;
    return val;
  };

  const recordCloudSync = (latencyMs = 400) => {
    setLastSyncLatencyMs(latencyMs);
    setLastSyncLabel(formatClockTime());
  };

  // Live 15:00 reservation countdown timer
  useEffect(() => {
    if (!reservation || reservation.status !== 'ACTIVE') return;

    const intervalId = window.setInterval(() => {
      setReservation((prev) => {
        if (!prev || prev.status !== 'ACTIVE') return prev;
        if (prev.remainingSeconds <= 1) {
          setInventory((currInv) => {
            const expired = expireReservation(currInv, prev);
            return expired.inventory;
          });
          recordCloudSync(300);
          return {
            ...prev,
            remainingSeconds: 0,
            status: 'EXPIRED',
          };
        }
        return {
          ...prev,
          remainingSeconds: prev.remainingSeconds - 1,
        };
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [reservation?.id, reservation?.status]);

  // Helper: initiate or replace Click & Collect reservation cleanly
  const startOrReplaceReservation = (sku: string, locationId: string) => {
    let workingInventory = inventory;

    if (reservation && reservation.status === 'ACTIVE') {
      const released = expireReservation(workingInventory, reservation);
      workingInventory = released.inventory;
    }

    const stockAtBranch = getLocationStock(workingInventory, sku, locationId);
    if (stockAtBranch === 0) {
      setInventory(workingInventory);
      setReservation(null);
      setWebMessage({
        type: 'error',
        text: 'La sucursal seleccionada no tiene unidades disponibles. Elija otra sede con stock.',
      });
      return;
    }

    const created = createReservation(
      workingInventory,
      sku,
      locationId,
      1,
      `res-${Date.now()}`,
      formatClockTime()
    );

    if (!created.ok || !created.reservation) {
      setWebMessage({
        type: 'error',
        text: created.error ?? 'No se pudo iniciar la reserva temporal.',
      });
      return;
    }

    setInventory(created.inventory);
    setReservation(created.reservation);
    setLastConfirmedWebOrder(null);
    setWebMessage(null);
    recordCloudSync(400);
  };

  // Web Handlers
  const handleSelectSkuAndReserve = (sku: string) => {
    setWebSelectedSku(sku);
    setLastConfirmedWebOrder(null);

    let targetLocId = webSelectedLocationId;
    const currentBranchStock = getLocationStock(inventory, sku, targetLocId);
    if (currentBranchStock === 0) {
      const sorted = sortLocationsForWeb(INITIAL_LOCATIONS, useGeolocation);
      const firstWithStock = sorted.find(
        (loc) => getLocationStock(inventory, sku, loc.id) > 0
      );
      if (firstWithStock) {
        targetLocId = firstWithStock.id;
        setWebSelectedLocationId(targetLocId);
      }
    }

    startOrReplaceReservation(sku, targetLocId);
  };

  const handleSelectBranch = (locationId: string) => {
    setWebSelectedLocationId(locationId);
    const branchStock = getLocationStock(inventory, webSelectedSku, locationId);
    if (branchStock > 0) {
      startOrReplaceReservation(webSelectedSku, locationId);
    } else {
      if (reservation && reservation.status === 'ACTIVE') {
        const released = expireReservation(inventory, reservation);
        setInventory(released.inventory);
        setReservation(null);
        recordCloudSync(300);
      }
      setWebMessage({
        type: 'info',
        text: 'Sucursal seleccionada sin stock para este SKU. Seleccione otra sucursal con unidades disponibles.',
      });
    }
  };

  const handleToggleGeolocation = () => {
    const nextGeo = !useGeolocation;
    setUseGeolocation(nextGeo);
    if (nextGeo) {
      const sorted = sortLocationsForWeb(INITIAL_LOCATIONS, true);
      const nearestWithStock = sorted.find(
        (loc) => getLocationStock(inventory, webSelectedSku, loc.id) > 0
      );
      if (nearestWithStock) {
        setWebSelectedLocationId(nearestWithStock.id);
      }
    }
  };

  const handleSimulateExpiration = () => {
    if (!reservation || reservation.status !== 'ACTIVE') return;
    const expired = expireReservation(inventory, reservation);
    setInventory(expired.inventory);
    setReservation(expired.reservation);
    setWebMessage(null);
    recordCloudSync(300);
  };

  const handleConfirmAndPay = () => {
    const product = INITIAL_PRODUCTS.find((p) => p.sku === reservation?.sku);
    const location = INITIAL_LOCATIONS.find(
      (l) => l.id === reservation?.locationId
    );
    const seq = nextOrderSeq();
    const result = confirmReservationPayment(
      reservation,
      product,
      location,
      `ord-web-${seq}`,
      `ORD-WEB-${seq}`,
      formatClockTime()
    );

    if (!result.ok || !result.order) {
      setWebMessage({
        type: 'error',
        text: result.error ?? 'Error al confirmar el pago.',
      });
      return;
    }

    setReservation(result.reservation);
    setLastConfirmedWebOrder(result.order);
    setWebMessage(null);
    recordCloudSync(400);
  };

  // POS Read-Only Consultation Handlers
  const bumpPosTouch = () => {
    setPosTouchCount((prev) => prev + 1);
  };

  const handlePosSelectSku = (sku: string) => {
    setPosSelectedSku(sku);
    bumpPosTouch();
    recordCloudSync(400);
    const currentStock = getLocationStock(inventory, sku, posSelectedLocationId);
    if (currentStock === 0) {
      const availableLoc = INITIAL_LOCATIONS.find(
        (loc) => getLocationStock(inventory, sku, loc.id) > 0
      );
      if (availableLoc) {
        setPosSelectedLocationId(availableLoc.id);
      }
    }
  };

  const handlePosSelectBranch = (locationId: string) => {
    setPosSelectedLocationId(locationId);
    bumpPosTouch();
    recordCloudSync(400);
  };

  const handleResetPosFlow = () => {
    setPosTouchCount(0);
  };

  return (
    <div id="top" className="flex min-h-screen flex-col bg-white text-[#111111]">
      <GlobalHeader
        activeChannel={activeChannel}
        onSelectChannel={setActiveChannel}
        lastSyncLatencyMs={lastSyncLatencyMs}
        lastSyncLabel={lastSyncLabel}
      />

      <main className="flex-1">
        {activeChannel === 'ecommerce' && (
          <EcommerceView
            products={INITIAL_PRODUCTS}
            locations={INITIAL_LOCATIONS}
            inventory={inventory}
            selectedSku={webSelectedSku}
            selectedLocationId={webSelectedLocationId}
            useGeolocation={useGeolocation}
            reservation={reservation}
            lastConfirmedOrder={lastConfirmedWebOrder}
            webMessage={webMessage}
            onSelectSkuAndReserve={handleSelectSkuAndReserve}
            onSelectBranch={handleSelectBranch}
            onToggleGeolocation={handleToggleGeolocation}
            onStartReservation={() =>
              startOrReplaceReservation(webSelectedSku, webSelectedLocationId)
            }
            onSimulateExpiration={handleSimulateExpiration}
            onConfirmAndPay={handleConfirmAndPay}
          />
        )}

        {activeChannel === 'pos' && (
          <PosView
            products={INITIAL_PRODUCTS}
            locations={INITIAL_LOCATIONS}
            inventory={inventory}
            selectedSku={posSelectedSku}
            selectedLocationId={posSelectedLocationId}
            touchCount={posTouchCount}
            lastSyncLatencyMs={lastSyncLatencyMs}
            lastSyncLabel={lastSyncLabel}
            onSearchOrFilterTouch={bumpPosTouch}
            onSelectSku={handlePosSelectSku}
            onSelectBranch={handlePosSelectBranch}
            onResetPosFlow={handleResetPosFlow}
          />
        )}
      </main>

      <GlobalFooter />
    </div>
  );
}
