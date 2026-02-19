import { BAR_ITEM_CATALOG } from '@hack/shared';

import type { BarPurchaseResultPayload, PlayerVitalsPayload } from '../network/gameSocketTypes';
import { BAR_ITEMS, formatCash } from './appUtils';

interface BarShopOverlayProps {
  visible: boolean;
  socketState: 'connecting' | 'open' | 'closed';
  playerVitals: PlayerVitalsPayload | null;
  purchaseResult: BarPurchaseResultPayload | null;
  onPurchase: (itemId: (typeof BAR_ITEMS)[number]['itemId']) => void;
}

export function BarShopOverlay(props: BarShopOverlayProps) {
  if (!props.visible) {
    return null;
  }

  return (
    <section className="bar-shop-overlay">
      <p className="bar-shop-title">Back Bar</p>
      <p className="bar-shop-subtitle">Order from the bartender.</p>
      <div className="shop-grid">
        {BAR_ITEMS.map((item) => {
          const canAfford =
            props.playerVitals !== null && props.playerVitals.cashCents >= item.priceCents;
          return (
            <button
              key={item.itemId}
              className="btn secondary shop-button"
              type="button"
              onClick={() => props.onPurchase(item.itemId)}
              disabled={props.socketState !== 'open' || props.playerVitals === null || !canAfford}
            >
              <span>{item.displayName}</span>
              <strong>{formatCash(item.priceCents)}</strong>
            </button>
          );
        })}
      </div>
      {props.purchaseResult !== null ? (
        <p className={`status-note ${props.purchaseResult.ok ? 'tone-good' : 'tone-bad'}`}>
          {props.purchaseResult.ok
            ? `Purchased ${BAR_ITEM_CATALOG[props.purchaseResult.itemId].displayName}.`
            : `Purchase failed (${props.purchaseResult.reason.replace('_', ' ')}).`}
        </p>
      ) : null}
    </section>
  );
}
