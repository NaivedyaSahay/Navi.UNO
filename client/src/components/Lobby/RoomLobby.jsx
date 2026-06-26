import React from 'react';
import socket from '../../socket';
import useGameStore from '../../store/gameStore';
import './RoomLobby.css';

const AVATARS = ['🦊', '🐺', '🦁', '🐻', '🐼', '🦋', '🐸', '🦄'];

export default function RoomLobby() {
  const store = useGameStore();
  const { roomCode, lobbyState, playerId } = store;

  if (!lobbyState) return null;

  const isHost = lobbyState.hostId === playerId;
  const canStart = lobbyState.players.length >= 2;

  const handleStart = () => {
    socket.emit('start_game', { roomCode }, (res) => {
      if (!res.success) store.showNotification(res.error, 'error');
    });
  };

  const handleLeave = () => {
    socket.emit('leave_room', { roomCode });
    store.reset();
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(roomCode);
    store.showNotification('Room code copied! 📋', 'success');
  };

  return (
    <div className="room-lobby">
      <div className="room-lobby-bg" />

      <div className="room-lobby-container">
        {/* Header */}
        <div className="room-header glass-card">
          <div className="room-header-left">
            <div className="room-label">Room Code</div>
            <div className="room-code-display">
              {roomCode}
              <button className="copy-btn" onClick={handleCopyCode} title="Copy code">📋</button>
            </div>
          </div>
          <div className="room-header-center">
            <div className="room-logo">🎴 NAVI UNO</div>
            <div className="room-status">
              Waiting for players... ({lobbyState.players.length}/10)
            </div>
          </div>
          <div className="room-header-right">
            <button className="btn btn-secondary" onClick={handleLeave}>Leave</button>
          </div>
        </div>

        {/* Players Grid */}
        <div className="players-section">
          <div className="players-grid">
            {lobbyState.players.map((p, i) => (
              <div key={p.id} className={`player-card glass-card ${p.id === playerId ? 'is-me' : ''}`}
                style={{ '--index': i }}>
                <div className="player-avatar-wrap">
                  <div className="player-avatar">{AVATARS[(p.avatar - 1) % AVATARS.length]}</div>
                  {p.id === lobbyState.hostId && <div className="host-badge">👑</div>}
                  {p.id === playerId && <div className="you-badge">YOU</div>}
                </div>
                <div className="player-name">{p.name}</div>
                <div className={`player-status ${p.isConnected ? 'online' : 'offline'}`}>
                  {p.isConnected ? '● Online' : '○ Offline'}
                </div>
              </div>
            ))}
            {/* Empty slots */}
            {Array.from({ length: Math.max(0, 10 - lobbyState.players.length) }).map((_, i) => (
              <div key={`empty-${i}`} className="player-card empty glass-card">
                <div className="empty-slot">+</div>
                <div className="empty-label">Waiting...</div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="room-footer glass-card">
          <div className="room-info">
            {isHost
              ? canStart
                ? '✅ Ready to start! All players are here.'
                : `⏳ Need at least ${2 - lobbyState.players.length} more player(s) to start.`
              : '⏳ Waiting for the host to start the game...'}
          </div>
          {isHost && (
            <button
              className="btn btn-primary"
              onClick={handleStart}
              disabled={!canStart}
            >
              🚀 Start Game ({lobbyState.players.length} players)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
