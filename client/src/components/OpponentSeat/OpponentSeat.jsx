import React from 'react';
import Card from '../Card/Card';
import './OpponentSeat.css';

const AVATARS = ['🦊', '🐺', '🦁', '🐻', '🐼', '🦋', '🐸', '🦄'];
const COLOR_DOTS = { red: '#ef4444', green: '#22c55e', blue: '#3b82f6', yellow: '#eab308', wild: '#8b5cf6' };

export default function OpponentSeat({ player, isCurrentTurn, activeColor }) {
  if (!player) return null;

  const avatar = AVATARS[(player.avatar - 1) % AVATARS.length];
  const cardCount = player.cardCount || 0;

  // Show up to 7 card backs fanned out
  const visibleCards = Math.min(cardCount, 7);

  return (
    <div className={`opponent-seat ${isCurrentTurn ? 'active-turn' : ''} ${!player.isConnected ? 'disconnected' : ''}`}>
      {/* Turn indicator beam */}
      {isCurrentTurn && <div className="turn-beam" />}

      {/* Fanned card backs */}
      <div className="opponent-cards">
        {Array.from({ length: visibleCards }).map((_, i) => (
          <div
            key={i}
            className="opponent-card-slot"
            style={{
              '--i': i,
              '--n': visibleCards,
              '--angle': `${(i - (visibleCards - 1) / 2) * (360 / Math.max(visibleCards * 3, 1))}deg`,
              transform: `rotate(${(i - (visibleCards - 1) / 2) * 8}deg) translateX(${(i - (visibleCards - 1) / 2) * 4}px)`,
            }}
          >
            <Card isBack small />
          </div>
        ))}
        {cardCount === 0 && (
          <div className="no-cards-indicator">✓</div>
        )}
      </div>

      {/* Avatar + Info */}
      <div className="opponent-info">
        <div className="opponent-avatar-wrap">
          <div className={`opponent-avatar ${isCurrentTurn ? 'glow' : ''}`}>{avatar}</div>
          {isCurrentTurn && (
            <div className="turn-arrow">▼</div>
          )}
          {player.calledUno && player.cardCount === 1 && (
            <div className="uno-badge">UNO!</div>
          )}
        </div>

        <div className="opponent-name">{player.name}</div>

        <div className="opponent-stats">
          <div className="card-count-badge">{cardCount} 🃏</div>
          {!player.isConnected && <div className="disconnect-badge">⚡ DC</div>}
        </div>
      </div>
    </div>
  );
}
