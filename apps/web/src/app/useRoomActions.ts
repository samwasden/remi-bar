import { FOOSBALL_GAME_ID, type GameId } from '@hack/shared';
import { useCallback } from 'react';

import type { RoomStatePayload } from '../network/gameSocketTypes';
import type { BarItemId } from './appUtils';

interface RoomActionsSocket {
  sendHello: (nickname: string) => void;
  createRoom: (gameId?: GameId) => void;
  joinRoom: (roomId: string, nickname: string) => void;
  leaveRoom: (roomId: string) => void;
  setReady: (roomId: string, ready: boolean) => void;
  resetBall: (roomId: string) => void;
  sendBarPurchase: (payload: { itemId: BarItemId }) => void;
}

interface UseRoomActionsOptions {
  nickname: string;
  setNickname: (value: string) => void;
  roomIdInput: string;
  setRoomIdInput: (value: string) => void;
  roomState: RoomStatePayload | null;
  activePlayerReady: boolean;
  inFoosballRoom: boolean;
  socket: RoomActionsSocket;
  setLocalMessage: (value: string | null) => void;
}

export function useRoomActions(options: UseRoomActionsOptions) {
  const handleNicknameBlur = useCallback(() => {
    const trimmed = options.nickname.trim();
    if (trimmed.length === 0) {
      options.setLocalMessage('Nickname cannot be empty.');
      return;
    }

    if (trimmed !== options.nickname) {
      options.setNickname(trimmed);
    }

    options.socket.sendHello(trimmed);
    options.setLocalMessage(null);
  }, [options]);

  const handleCreateRoom = useCallback(
    (gameId: GameId) => {
      options.socket.createRoom(gameId);
      options.setLocalMessage(`${gameId === FOOSBALL_GAME_ID ? 'Foosball' : 'Pool'} room created.`);
    },
    [options],
  );

  const handleJoinRoom = useCallback(() => {
    const trimmedRoomId = options.roomIdInput.trim();
    const trimmedNickname = options.nickname.trim();

    if (trimmedRoomId.length === 0) {
      options.setLocalMessage('Room ID is required to join.');
      return;
    }
    if (trimmedNickname.length === 0) {
      options.setLocalMessage('Nickname cannot be empty.');
      return;
    }

    options.socket.joinRoom(trimmedRoomId, trimmedNickname);
    options.setLocalMessage(null);
  }, [options]);

  const handleJoinDirectoryRoom = useCallback(
    (roomId: string) => {
      const trimmedNickname = options.nickname.trim();
      if (trimmedNickname.length === 0) {
        options.setLocalMessage('Nickname cannot be empty.');
        return;
      }

      options.setRoomIdInput(roomId);
      options.socket.joinRoom(roomId, trimmedNickname);
      options.setLocalMessage(null);
    },
    [options],
  );

  const handleLeaveRoom = useCallback(() => {
    if (options.roomState === null) {
      return;
    }
    options.socket.leaveRoom(options.roomState.roomId);
    options.setLocalMessage('You left the room.');
  }, [options]);

  const handleToggleReady = useCallback(() => {
    if (options.roomState === null) {
      return;
    }
    options.socket.setReady(options.roomState.roomId, !options.activePlayerReady);
  }, [options]);

  const handleResetBall = useCallback(() => {
    if (!options.inFoosballRoom || options.roomState === null) {
      return;
    }
    options.socket.resetBall(options.roomState.roomId);
  }, [options]);

  const handleBarPurchase = useCallback(
    (itemId: BarItemId) => {
      options.socket.sendBarPurchase({ itemId });
    },
    [options],
  );

  return {
    handleNicknameBlur,
    handleCreateRoom,
    handleJoinRoom,
    handleJoinDirectoryRoom,
    handleLeaveRoom,
    handleToggleReady,
    handleResetBall,
    handleBarPurchase,
  };
}
