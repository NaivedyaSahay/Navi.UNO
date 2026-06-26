import React, { useEffect } from 'react';
import { useSocket } from './hooks/useSocket';
import useGameStore from './store/gameStore';
import Lobby from './components/Lobby/Lobby';
import RoomLobby from './components/Lobby/RoomLobby';
import GameBoard from './components/GameBoard/GameBoard';
import GameOver from './components/GameBoard/GameOver';

// ─── Error Boundary ────────────────────────────────────────────────────────────
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, info) {
    console.error('[ErrorBoundary] Caught error:', error, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#0a0a12',
          color: '#f0f0ff',
          gap: '16px',
          padding: '24px',
          fontFamily: 'Outfit, sans-serif',
          textAlign: 'center',
        }}>
          <span style={{ fontSize: '60px' }}>💥</span>
          <h2 style={{ fontSize: '24px', fontWeight: 700 }}>Something went wrong</h2>
          <p style={{ color: '#a0a0c0', fontSize: '14px', maxWidth: '400px' }}>
            {this.state.error?.message || 'An unexpected error occurred.'}
          </p>
          <button
            style={{
              marginTop: '16px',
              padding: '12px 28px',
              background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
              color: '#fff',
              border: 'none',
              borderRadius: '12px',
              fontSize: '15px',
              fontWeight: 600,
              cursor: 'pointer',
              fontFamily: 'Outfit, sans-serif',
            }}
            onClick={() => {
              this.setState({ hasError: false, error: null });
              useGameStore.getState().reset();
            }}
          >
            Return to Lobby
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ─── Toast Notification ────────────────────────────────────────────────────────
function Notification() {
  const notification = useGameStore(s => s.notification);
  if (!notification) return null;
  return (
    <div className={`notification-toast ${notification.type || 'info'}`}>
      {notification.text}
    </div>
  );
}

// ─── Main App ──────────────────────────────────────────────────────────────────
function AppInner() {
  const screen = useGameStore(s => s.screen);

  // Connect socket and register all event listeners once
  useSocket();

  return (
    <>
      {screen === 'lobby' && <Lobby />}
      {screen === 'room_lobby' && <RoomLobby />}
      {screen === 'game' && <GameBoard />}
      {screen === 'game_over' && <GameOver />}
      <Notification />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
