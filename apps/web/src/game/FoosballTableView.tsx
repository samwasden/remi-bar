import type { ServerMessage } from '@hack/protocol';

type Team = 'home' | 'away';
type SnapshotPayload = Extract<ServerMessage, { type: 'snapshot' }>['payload'];
type MatchEventPayload = Extract<ServerMessage, { type: 'match_event' }>['payload'];

const TABLE_HALF_WIDTH = 0.72;
const TABLE_HALF_LENGTH = 1.2;
const BALL_RADIUS = 0.035;

const ROD_FIGURE_OFFSETS: Record<string, number[]> = {
  home_goalie: [0],
  home_defense: [-0.25, 0.25],
  home_midfield: [-0.38, 0, 0.38],
  home_striker: [-0.34, 0, 0.34],
  away_goalie: [0],
  away_defense: [-0.25, 0.25],
  away_midfield: [-0.38, 0, 0.38],
  away_striker: [-0.34, 0, 0.34],
};

interface FoosballTableViewProps {
  snapshot: SnapshotPayload | null;
  localTeam: Team | null;
  selectedRodId: string | null;
  lastSentSeq: number;
  lastAckedSeq: number;
  lastMatchEvent: MatchEventPayload | null;
  phaseRemainingMs: number | null;
}

function toPercentX(x: number): number {
  return ((x + TABLE_HALF_WIDTH) / (TABLE_HALF_WIDTH * 2)) * 100;
}

function toPercentY(z: number): number {
  return ((z + TABLE_HALF_LENGTH) / (TABLE_HALF_LENGTH * 2)) * 100;
}

function eventLabel(event: MatchEventPayload | null): string {
  if (event === null) {
    return 'No match event yet.';
  }

  if (event.event === 'goal') {
    return `Goal scored (${event.homeScore}-${event.awayScore})`;
  }

  if (event.event === 'reset') {
    return 'Kickoff reset';
  }

  return `Match finished (${event.homeScore}-${event.awayScore})`;
}

export function FoosballTableView(props: FoosballTableViewProps) {
  if (props.snapshot === null) {
    return (
      <section className="foosball-sim-card">
        <p className="foosball-title">Foosball Sim</p>
        <p className="foosball-empty">Waiting for first authoritative snapshot.</p>
      </section>
    );
  }

  return (
    <section className="foosball-sim-card">
      <div className="foosball-header">
        <p className="foosball-title">Foosball Sim</p>
        <p className="foosball-meta">
          Tick: {props.snapshot.serverTick} | Phase: {props.snapshot.phase}
          {props.phaseRemainingMs === null ? '' : ` | Timer: ${(props.phaseRemainingMs / 1000).toFixed(1)}s`}
        </p>
      </div>

      <div className="foosball-table">
        <div className="foosball-center-line" />
        <div className="foosball-goal home" />
        <div className="foosball-goal away" />

        {props.snapshot.rods.map((rod) => (
          <div key={rod.rodId}>
            <div
              className={`foosball-rod ${rod.team} ${props.selectedRodId === rod.rodId ? 'active' : ''}`}
              style={{ top: `${toPercentY(rod.z)}%` }}
            />
            {ROD_FIGURE_OFFSETS[rod.rodId]?.map((offset) => {
              const figureX = rod.slide + offset;
              return (
                <div
                  key={`${rod.rodId}-${offset}`}
                  className={`foosball-figure ${rod.team} ${
                    props.selectedRodId === rod.rodId ? 'active' : ''
                  }`}
                  style={{
                    left: `${toPercentX(figureX)}%`,
                    top: `${toPercentY(rod.z)}%`,
                  }}
                />
              );
            })}
          </div>
        ))}

        <div
          className="foosball-ball"
          style={{
            left: `${toPercentX(props.snapshot.ball.x)}%`,
            top: `${toPercentY(props.snapshot.ball.z)}%`,
            width: `${(BALL_RADIUS / TABLE_HALF_WIDTH) * 100}%`,
            height: `${(BALL_RADIUS / TABLE_HALF_LENGTH) * 100}%`,
          }}
        />
      </div>

      <div className="foosball-stats">
        <p>
          Score: {props.snapshot.homeScore} - {props.snapshot.awayScore}
        </p>
        <p>Team: {props.localTeam ?? 'spectator'}</p>
        <p>Selected Rod: {props.selectedRodId ?? 'none'}</p>
        <p>
          Input Seq: sent {props.lastSentSeq} / ack {props.lastAckedSeq}
        </p>
        <p className="foosball-event">{eventLabel(props.lastMatchEvent)}</p>
      </div>
    </section>
  );
}
