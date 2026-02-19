import { VITAL_SEGMENTS_PER_BAR } from '@hack/shared';

import type { PlayerVitalsPayload } from '../network/gameSocketTypes';
import { formatCash, VITAL_LABELS } from './appUtils';

export function VitalsOverlay(props: { playerVitals: PlayerVitalsPayload | null }) {
  return (
    <div className="vitals-overlay">
      <section className="vitals-hud-card">
        <p className="vitals-title">Player Vitals</p>
        <p className="vitals-cash">
          Cash: {props.playerVitals === null ? '--' : formatCash(props.playerVitals.cashCents)}
        </p>
        <div className="vital-grid">
          {(['beer', 'caffeine', 'nicotine', 'water'] as const).map((vitalId) => {
            const value = props.playerVitals?.vitals[vitalId] ?? 0;
            return (
              <div key={vitalId} className="vital-row">
                <span>{VITAL_LABELS[vitalId]}</span>
                <div className="vital-segments">
                  {Array.from({ length: VITAL_SEGMENTS_PER_BAR }, (_, index) => (
                    <span
                      key={`${vitalId}-segment-${index}`}
                      className={`vital-segment tone-${vitalId} ${index < value ? 'filled' : ''}`}
                    />
                  ))}
                </div>
                <strong>
                  {value}/{VITAL_SEGMENTS_PER_BAR}
                </strong>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
