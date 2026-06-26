import React from 'react';
import socket from '../../socket';
import useGameStore from '../../store/gameStore';
import './GameOver.css';

const AVATARS = ['🦊', '🐺', '🦁', '🐻', '🐼', '🦋', '🐸', '🦄'];

export default function GameOver() {
  const store = useGameStore();
  const { gameState, playerId, roomCode, lobbyState } = store;

  const winner = gameState?.winner;
  const isWinner = winner?.id === playerId;
  const players = gameState?.players || [];

  // Sort players by cumulative score descending
  const sortedPlayers = [...players].sort((a, b) => {
    const scoreA = gameState?.scores?.[a.id] || 0;
    const scoreB = gameState?.scores?.[b.id] || 0;
    return scoreB - scoreA;
  });

  const handlePlayAgain = () => {
    socket.emit('play_again', { roomCode }, (res) => {
      if (res?.success) {
        store.setScreen('room_lobby');
        store.setGameState(null);
      } else {
        store.showNotification(res?.error || 'Cannot restart', 'error');
      }
    });
  };

  const handleLeave = () => {
    socket.emit('leave_room', { roomCode });
    store.reset();
  };

  const isHost = lobbyState?.hostId === playerId;
  const hasOverallWinner = !!gameState?.overallWinner;

  return (
    <div className="game-over-page">
      <div className="game-over-bg" />
      <div className="confetti-container">
        {(isWinner || (hasOverallWinner && gameState?.overallWinner?.id === playerId)) && 
          [...Array(40)].map((_, i) => (
            <div key={i} className="confetti-piece" style={{
              '--delay': `${Math.random() * 2}s`,
              '--x': `${Math.random() * 100}vw`,
              '--color': ['#f59e0b', '#8b5cf6', '#3b82f6', '#22c55e', '#ef4444'][Math.floor(Math.random() * 5)],
            }} />
          ))
        }
      </div>

      <div className="game-over-container">
        {/* Result Banner */}
        <div className={`result-banner ${isWinner ? 'winner' : 'loser'} glass-card`}>
          <div className="result-emoji">
            {hasOverallWinner 
              ? (gameState.overallWinner.id === playerId ? '👑' : '🏆') 
              : (isWinner ? '🏆' : '😔')}
          </div>
          <h1 className="result-title">
            {hasOverallWinner
              ? (gameState.overallWinner.id === playerId ? 'Champion!' : `${gameState.overallWinner.name} Wins Game!`)
              : (isWinner ? 'Round Won!' : `${winner?.name} Won Round!`)}
          </h1>
          <p className="result-subtitle">
            {winner?.reason === 'last_standing'
              ? 'Last player standing!'
              : isWinner 
                ? `You played the last card and won +${winner?.roundPoints || 0} points this round!` 
                : `${winner?.name} won +${winner?.roundPoints || 0} points this round!`}
          </p>
        </div>

        {/* Overall Game Champion Banner */}
        {hasOverallWinner && (
          <div className="overall-winner-banner glass-card">
            <span className="emoji">👑</span>
            <div className="content">
              <h3>Overall Game Winner</h3>
              <p>
                {gameState.overallWinner.id === playerId 
                  ? `Incredible! You reached ${gameState.overallWinner.score} points and won the overall match!` 
                  : `${gameState.overallWinner.name} reached ${gameState.overallWinner.score} points and won the overall match!`}
              </p>
            </div>
          </div>
        )}

        {/* Scoreboard */}
        <div className="scoreboard glass-card">
          <h2 className="scoreboard-title">Match Leaderboard</h2>
          <div className="scoreboard-list">
            {sortedPlayers.map((p, i) => (
              <div key={p.id} className={`score-row ${p.id === winner?.id ? 'winner-row' : ''} ${p.id === playerId ? 'my-row' : ''}`}>
                <div className="score-rank">
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                </div>
                <div className="score-avatar">{AVATARS[(p.avatar - 1) % AVATARS.length]}</div>
                <div className="score-name">
                  {p.name}
                  {p.id === playerId && <span className="you-tag">YOU</span>}
                </div>
                <div className="score-cards">
                  <span className="card-count-text">{p.cardCount} cards left</span>
                  <span className="score-text">
                    {p.id === winner?.id && winner?.roundPoints > 0 && (
                      <span className="round-points-added">+{winner.roundPoints} </span>
                    )}
                    🏆 {gameState?.scores?.[p.id] || 0} pts
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="game-over-actions">
          {isHost && (
            <button className="btn btn-primary" onClick={handlePlayAgain}>
              {hasOverallWinner ? '🔄 Start New Game' : '➡️ Next Round'}
            </button>
          )}
          {!isHost && (
            <p className="waiting-host">
              {hasOverallWinner 
                ? 'Waiting for the host to start a new game...' 
                : 'Waiting for the host to start the next round...'}
            </p>
          )}
          <button className="btn btn-secondary" onClick={handleLeave}>
            Leave Room
          </button>
        </div>
      </div>
    </div>
  );
}
