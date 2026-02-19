import type { NetworkSimulationConfig, SnapshotPayload } from '../network/gameSocketTypes';
import type { PingQuality, Position2D, Team } from './appTypes';
import { formatPhaseTimer, phaseLabel } from './appUtils';

interface HudOverlayProps {
  socketState: 'connecting' | 'open' | 'closed';
  currentPingQuality: PingQuality;
  latencyMs: number | null;
  didReconnect: boolean;
  networkSimulation: NetworkSimulationConfig;
  playerPosition: Position2D;
  hudSnapshot: SnapshotPayload | null;
  phaseRemainingMs: number | null;
  localTeam: Team | null;
  lastAckedSeq: number;
  lastSentSeq: number;
}

export function HudOverlay(props: HudOverlayProps) {
  return (
    <div className="hud-overlay">
      <div className="hud-chip">
        <span>Connection</span>
        <strong>{props.socketState}</strong>
      </div>
      <div className={`hud-chip tone-${props.currentPingQuality.tone}`}>
        <span>Ping</span>
        <strong>
          {props.latencyMs === null
            ? '--'
            : `${props.latencyMs}ms (${props.currentPingQuality.label})`}
        </strong>
      </div>
      <div className={`hud-chip ${props.didReconnect ? 'tone-good' : ''}`}>
        <span>Session</span>
        <strong>{props.didReconnect ? 'reconnected' : 'fresh'}</strong>
      </div>
      {props.networkSimulation.enabled ? (
        <div className="hud-chip tone-warn">
          <span>Net Sim</span>
          <strong>
            {props.networkSimulation.latencyMs}ms
            {props.networkSimulation.jitterMs > 0 ? ` ±${props.networkSimulation.jitterMs}` : ''}
            {props.networkSimulation.dropRate > 0
              ? `, ${Math.round(props.networkSimulation.dropRate * 100)}% drop`
              : ''}
          </strong>
        </div>
      ) : null}
      <div className="hud-chip">
        <span>Position</span>
        <strong>{`${props.playerPosition.x.toFixed(1)}, ${props.playerPosition.z.toFixed(1)}`}</strong>
      </div>
      {props.hudSnapshot !== null ? (
        <div className="hud-chip">
          <span>Score</span>
          <strong>
            {props.hudSnapshot.homeScore} - {props.hudSnapshot.awayScore}
          </strong>
        </div>
      ) : null}
      {props.hudSnapshot !== null ? (
        <div className="hud-chip">
          <span>Phase</span>
          <strong>{phaseLabel(props.hudSnapshot.phase)}</strong>
        </div>
      ) : null}
      {props.phaseRemainingMs !== null ? (
        <div className="hud-chip tone-warn">
          <span>Timer</span>
          <strong>{formatPhaseTimer(props.phaseRemainingMs)}</strong>
        </div>
      ) : null}
      {props.localTeam !== null ? (
        <div className="hud-chip">
          <span>Ack</span>
          <strong>
            {props.lastAckedSeq}/{props.lastSentSeq}
          </strong>
        </div>
      ) : null}
    </div>
  );
}
