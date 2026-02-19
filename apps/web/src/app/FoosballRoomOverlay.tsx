import type {
  MatchEventPayload,
  RoomDirectoryPayload,
  RoomStatePayload,
} from '../network/gameSocketTypes';

interface FoosballRoomOverlayProps {
  visible: boolean;
  nickname: string;
  roomIdInput: string;
  roomState: RoomStatePayload | null;
  roomDirectory: RoomDirectoryPayload | null;
  activePlayerReady: boolean;
  allPlayersReady: boolean;
  hasDisconnectedPlayer: boolean;
  socketPlayerId: string | null;
  lastMatchEvent: MatchEventPayload | null;
  lastError: string | null;
  localMessage: string | null;
  compactInMatch: boolean;
  onNicknameChange: (value: string) => void;
  onNicknameBlur: () => void;
  onRoomIdChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onJoinDirectoryRoom: (roomId: string) => void;
  onToggleReady: () => void;
  onResetBall: () => void;
  onLeaveRoom: () => void;
}

export function FoosballRoomOverlay(props: FoosballRoomOverlayProps) {
  if (!props.visible) {
    return null;
  }

  const homePlayer = props.roomState?.players[0] ?? null;
  const awayPlayer = props.roomState?.players[1] ?? null;
  const overlayClassName = props.compactInMatch ? 'foosball-room-overlay compact' : 'foosball-room-overlay';

  if (props.compactInMatch) {
    return (
      <section className={overlayClassName}>
        <div className="compact-actions">
          <button className="btn secondary" type="button" onClick={props.onResetBall}>
            Reset Ball
          </button>
          <button className="btn ghost" type="button" onClick={props.onLeaveRoom}>
            Leave
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={overlayClassName}>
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

      <section className="room-card overlay-room-card">
        <p className="room-id">Open Rooms</p>
        {props.roomDirectory === null ? (
          <p className="status-note">Loading room list...</p>
        ) : props.roomDirectory.rooms.length === 0 ? (
          <p className="status-note">No open rooms right now.</p>
        ) : (
          <ul className="room-directory-list">
            {props.roomDirectory.rooms.map((room) => (
              <li key={room.roomId}>
                <div>
                  <strong>{room.roomId}</strong>
                  <span>
                    {room.players}/2 players, {room.spectators} spectators
                  </span>
                </div>
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => props.onJoinDirectoryRoom(room.roomId)}
                  disabled={!room.hasOpenSeat}
                >
                  Join
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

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
