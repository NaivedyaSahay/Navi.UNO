import { useEffect } from 'react';
import socket from '../socket';
import useGameStore from '../store/gameStore';

export function useSocket() {
  useEffect(() => {
    // Use getState() inside handlers — always gets the latest store methods
    // without the effect needing to re-run. Avoids stale closures with Zustand.
    const g = () => useGameStore.getState();

    if (!socket.connected) {
      socket.connect();
    }

    const onConnect = () => {
      console.log('[Socket] Connected:', socket.id);
    };

    const onConnectError = (err) => {
      console.error('[Socket] Connection error:', err.message);
      g().showNotification('Cannot connect to server. Is it running?', 'error');
    };

    const onDisconnect = (reason) => {
      console.log('[Socket] Disconnected:', reason);
      g().showNotification('Connection lost. Reconnecting…', 'error');
    };

    const onLobbyUpdate = (lobbyState) => {
      g().setLobbyState(lobbyState);
    };

    const onPlayerJoined = ({ playerName }) => {
      g().showNotification(`${playerName} joined the room`, 'info');
    };

    const onPlayerLeft = ({ playerName }) => {
      g().showNotification(`${playerName} left the room`, 'warning');
    };

    const onPlayerDisconnected = ({ playerName }) => {
      g().showNotification(`${playerName} disconnected`, 'warning');
    };

    const onGameStarted = () => {
      g().setScreen('game');
      g().showNotification('Game started! 🎴', 'success');
    };

    const onGameStateUpdate = ({ gameState }) => {
      g().setGameState(gameState);
    };

    const onInvalidMove = ({ reason }) => {
      g().showNotification(reason, 'error');
    };

    const onNewMessage = (msg) => {
      g().addMessage(msg);
    };

    const onUnoCalled = ({ playerName }) => {
      g().showNotification(`🎴 ${playerName} called UNO!`, 'uno', 4000);
    };

    const onUnoCaught = ({ catcherName, targetName }) => {
      g().showNotification(`😱 ${catcherName} caught ${targetName}! +2 penalty cards!`, 'warning', 4000);
    };

    const onWd4ChallengeResult = ({ message, guilty }) => {
      g().showNotification(message, guilty ? 'success' : 'warning', 6000);
    };

    const onGameOver = ({ winner }) => {
      g().setScreen('game_over');
      g().showNotification(
        winner?.reason === 'last_standing'
          ? `${winner.name} wins — last player standing!`
          : `🏆 ${winner?.name} wins!`,
        'success',
        5000
      );
    };

    const onRoomClosed = () => {
      g().showNotification('The room has been closed', 'error');
      g().reset();
    };

    socket.on('connect', onConnect);
    socket.on('connect_error', onConnectError);
    socket.on('disconnect', onDisconnect);
    socket.on('lobby_update', onLobbyUpdate);
    socket.on('player_joined', onPlayerJoined);
    socket.on('player_left', onPlayerLeft);
    socket.on('player_disconnected', onPlayerDisconnected);
    socket.on('game_started', onGameStarted);
    socket.on('game_state_update', onGameStateUpdate);
    socket.on('invalid_move', onInvalidMove);
    socket.on('new_message', onNewMessage);
    socket.on('uno_called', onUnoCalled);
    socket.on('uno_caught', onUnoCaught);
    socket.on('wd4_challenge_result', onWd4ChallengeResult);
    socket.on('game_over', onGameOver);
    socket.on('room_closed', onRoomClosed);

    return () => {
      socket.off('connect', onConnect);
      socket.off('connect_error', onConnectError);
      socket.off('disconnect', onDisconnect);
      socket.off('lobby_update', onLobbyUpdate);
      socket.off('player_joined', onPlayerJoined);
      socket.off('player_left', onPlayerLeft);
      socket.off('player_disconnected', onPlayerDisconnected);
      socket.off('game_started', onGameStarted);
      socket.off('game_state_update', onGameStateUpdate);
      socket.off('invalid_move', onInvalidMove);
      socket.off('new_message', onNewMessage);
      socket.off('uno_called', onUnoCalled);
      socket.off('uno_caught', onUnoCaught);
      socket.off('wd4_challenge_result', onWd4ChallengeResult);
      socket.off('game_over', onGameOver);
      socket.off('room_closed', onRoomClosed);
    };
  }, []); // empty deps — stable because we use getState() inside all handlers

  return socket;
}
