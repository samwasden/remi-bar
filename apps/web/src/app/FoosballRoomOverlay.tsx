import type { MatchEventPayload, RoomStatePayload } from '../network/gameSocketTypes';

interface FoosballRoomOverlayProps {
  visible: boolean;
  nickname: string;
  roomIdInput: string;
  roomState: RoomStatePayload | null;
  activePlayerReady: boolean;
  allPlayersReady: boolean;
  hasDisconnectedPlayer: boolean;
  socketPlayerId: string | null;
  lastMatchEvent: MatchEventPayload | null;
  lastError: string | null;
  localMessage: string | null;
  onNicknameChange: (value: string) => void;
  onNicknameBlur: () => void;
  onRoomIdChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onToggleReady: () => void;
  onLeaveRoom: () => void;
}

export function FoosballRoomOverlay(props: FoosballRoomOverlayProps) {
  if (!props.visible) {
    return null;
  }

  const homePlayer = props.roomState?.players[0] ?? null;
  const awayPlayer = props.roomState?.players[1] ?? null;

  return (
    <section className="foosball-room-overlay">
      <p className="bar-shop-title">Foosball Lobby</p>

      <label className="field overlay-field">
        <span>Nickname</span>
        <input
          value={props.nickname}
          maxLength={24}
          onChange={(event) => props.onNicknameChange(event.target.value)}
          onBlur={props.onNicknameBlur}
          placeholder="Your player name"
        />
      </label>

      <div className="row">
        <button className="btn" type="button" onClick={props.onCreateRoom}>
          Create Room
        </button>
        <button className="btn secondary" type="button" onClick={props.onJoinRoom}>
          Join Room
        </button>
      </div>

      <label className="field overlay-field">
        <span>Room ID</span>
        <input
          value={props.roomIdInput}
          onChange={(event) => props.onRoomIdChange(event.target.value)}
          placeholder="123456"
        />
      </label>

      {props.roomState !== null ? (
        <section className="room-card overlay-room-card">
          <p className="room-id">Room: {props.roomState.roomId}</p>
          <p>Players: {props.roomState.players.length} / 2</p>
          <p>
            Seats: Home {homePlayer?.nickname ?? '--'} / Away {awayPlayer?.nickname ?? '--'}
          </p>

          <ul className="player-list">
            {props.roomState.players.map((player, index) => (
              <li key={player.playerId} className={player.connected ? '' : 'disconnected'}>
                <span>
                  {index === 0 ? 'Home' : index === 1 ? 'Away' : 'Seat'} | {player.nickname}
                  {player.playerId === props.socketPlayerId ? ' (You)' : ''}
                </span>
                <strong>{!player.connected ? 'Reconnecting' : player.ready ? 'Ready' : 'Connected'}</strong>
              </li>
            ))}
          </ul>

          <div className="row">
            <button className="btn" type="button" onClick={props.onToggleReady}>
              {props.activePlayerReady ? 'Unready' : 'Ready Up'}
            </button>
            <button className="btn ghost" type="button" onClick={props.onLeaveRoom}>
              Leave
            </button>
          </div>

          <p className="status-note">
            {props.hasDisconnectedPlayer
              ? 'A player disconnected. Slot is reserved during reconnect grace.'
              : props.allPlayersReady
              ? 'Both players are ready.'
              : 'Waiting for both players to ready up.'}
          </p>
        </section>
      ) : (
        <section className="room-card overlay-room-card empty">
          <p>No active room.</p>
          <p>Create a room or join with a room ID.</p>
        </section>
      )}

      {props.lastMatchEvent !== null ? (
        <p className="status-note">
          Last event: {props.lastMatchEvent.event} ({props.lastMatchEvent.homeScore}-
          {props.lastMatchEvent.awayScore})
        </p>
      ) : null}
      {props.lastError !== null ? <p className="error">{props.lastError}</p> : null}
      {props.localMessage !== null ? <p className="message">{props.localMessage}</p> : null}
    </section>
  );
}
