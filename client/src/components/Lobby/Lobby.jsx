import React, { useState } from 'react';
import socket from '../../socket';
import useGameStore from '../../store/gameStore';
import './Lobby.css';

const AVATARS = ['🦊', '🐺', '🦁', '🐻', '🐼', '🦋', '🐸', '🦄'];

export default function Lobby() {
  const [mode, setMode] = useState('home'); // 'home' | 'create' | 'join'
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const store = useGameStore();

  const handleCreate = () => {
    if (!playerName.trim()) return setError('Please enter your name');
    setLoading(true);
    setError('');
    socket.emit('create_room', { playerName: playerName.trim(), avatar: selectedAvatar + 1 }, (res) => {
      setLoading(false);
      if (!res.success) return setError(res.error);
      store.setPlayer(res.playerId, playerName.trim(), selectedAvatar + 1);
      store.setRoomCode(res.roomCode);
      store.setScreen('room_lobby');
    });
  };

  const handleJoin = () => {
    if (!playerName.trim()) return setError('Please enter your name');
    if (!roomCode.trim() || roomCode.trim().length !== 6) return setError('Enter a valid 6-character room code');
    setLoading(true);
    setError('');
    socket.emit('join_room', {
      playerName: playerName.trim(),
      roomCode: roomCode.toUpperCase().trim(),
      avatar: selectedAvatar + 1,
    }, (res) => {
      setLoading(false);
      if (!res.success) return setError(res.error);
      store.setPlayer(res.playerId, playerName.trim(), selectedAvatar + 1);
      store.setRoomCode(res.roomCode);
      store.setScreen('room_lobby');
    });
  };

  return (
    <div className="lobby-page">
      {/* Animated background */}
      <div className="lobby-bg">
        <div className="lobby-bg-gradient" />
        {[...Array(20)].map((_, i) => (
          <div key={i} className="floating-card" style={{
            '--delay': `${Math.random() * 8}s`,
            '--duration': `${6 + Math.random() * 6}s`,
            '--x': `${Math.random() * 100}vw`,
            '--rotation': `${Math.random() * 360}deg`,
            '--size': `${40 + Math.random() * 40}px`,
          }} />
        ))}
      </div>

      <div className="lobby-center">
        {/* Logo */}
        <div className="lobby-logo">
          <div className="logo-icon">🎴</div>
          <h1 className="logo-title">NAVI <span>UNO</span></h1>
          <p className="logo-subtitle">The Ultimate Online Multiplayer Experience</p>
        </div>

        {/* Card Container */}
        <div className="lobby-card glass-card">
          {mode === 'home' && (
            <div className="home-buttons">
              <button className="btn btn-primary w-full" onClick={() => setMode('create')}>
                <span>✦</span> Create Room
              </button>
              <button className="btn btn-secondary w-full" onClick={() => setMode('join')}>
                <span>→</span> Join Room
              </button>
            </div>
          )}

          {(mode === 'create' || mode === 'join') && (
            <div className="form-section">
              <button className="back-btn" onClick={() => { setMode('home'); setError(''); }}>
                ← Back
              </button>
              <h2 className="form-title">
                {mode === 'create' ? '✦ Create a Room' : '→ Join a Room'}
              </h2>

              {/* Avatar Selection */}
              <div className="avatar-section">
                <label className="form-label">Choose Your Avatar</label>
                <div className="avatar-grid">
                  {AVATARS.map((emoji, i) => (
                    <button
                      key={i}
                      className={`avatar-btn ${selectedAvatar === i ? 'selected' : ''}`}
                      onClick={() => setSelectedAvatar(i)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Name Input */}
              <div className="form-group">
                <label className="form-label">Your Name</label>
                <input
                  className="input"
                  placeholder="Enter your name..."
                  value={playerName}
                  onChange={e => setPlayerName(e.target.value)}
                  maxLength={20}
                  onKeyDown={e => e.key === 'Enter' && (mode === 'create' ? handleCreate() : handleJoin())}
                />
              </div>

              {/* Room Code (join only) */}
              {mode === 'join' && (
                <div className="form-group">
                  <label className="form-label">Room Code</label>
                  <input
                    className="input room-code-input"
                    placeholder="XXXXXX"
                    value={roomCode}
                    onChange={e => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
                    maxLength={6}
                    onKeyDown={e => e.key === 'Enter' && handleJoin()}
                  />
                </div>
              )}

              {error && <div className="form-error">{error}</div>}

              <button
                className="btn btn-primary w-full"
                onClick={mode === 'create' ? handleCreate : handleJoin}
                disabled={loading}
              >
                {loading ? <span className="loading-spinner" /> : (mode === 'create' ? 'Create Room' : 'Join Room')}
              </button>
            </div>
          )}
        </div>

        <p className="lobby-footer">Up to 10 players • Real-time multiplayer • Full UNO rules</p>
      </div>
    </div>
  );
}
