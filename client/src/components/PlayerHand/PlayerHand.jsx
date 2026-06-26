import React from 'react';
import Card from '../Card/Card';
import './PlayerHand.css';

export default function PlayerHand({
  hand = [],
  validCardIds = [],
  onPlayCard,
  isMyTurn,
  drawnCard,
  canPlayDrawnCard,
  onPassTurn,
}) {
  if (!hand.length) return (
    <div className="player-hand empty-hand">
      <p className="empty-hand-text">You have no cards!</p>
    </div>
  );

  return (
    <div className="player-hand">
      {/* Hand label */}
      <div className="hand-label">
        {isMyTurn ? '✦ Your Turn — Choose a card to play' : `Your Hand (${hand.length} cards)`}
      </div>

      {/* Card fan */}
      <div className="hand-cards">
        {hand.map((card, i) => {
          const isPlayable = isMyTurn && validCardIds.includes(card.id);
          return (
            <div
              key={card.id}
              className="hand-card-wrapper"
              style={{ '--hand-index': i }}
            >
              <Card
                card={card}
                isPlayable={isPlayable}
                onClick={() => isPlayable && onPlayCard(card)}
              />
            </div>
          );
        })}
      </div>

      {/* Drawn card play prompt */}
      {drawnCard && isMyTurn && (
        <div className="drawn-card-prompt">
          <div className="drawn-card-text">
            You drew: <strong>{drawnCard.color !== 'wild' ? drawnCard.color : ''} {drawnCard.value}</strong>
          </div>
          <div className="drawn-card-actions">
            {canPlayDrawnCard && (
              <button className="btn btn-success btn-sm" onClick={() => onPlayCard(drawnCard)}>
                Play it
              </button>
            )}
            <button className="btn btn-secondary btn-sm" onClick={onPassTurn}>
              Pass Turn
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
