import React from 'react';
import './Card.css';

const COLOR_MAP = {
  red: { bg: 'var(--uno-red)', light: 'var(--uno-red-light)', text: '#fff' },
  green: { bg: 'var(--uno-green)', light: 'var(--uno-green-light)', text: '#fff' },
  blue: { bg: 'var(--uno-blue)', light: 'var(--uno-blue-light)', text: '#fff' },
  yellow: { bg: 'var(--uno-yellow)', light: 'var(--uno-yellow-light)', text: '#1a1a00' },
  wild: { bg: '#1a1a2e', light: '#4c3f8f', text: '#fff' },
};

const LABELS = {
  number: (v) => v,
  skip: '⊘',
  reverse: '⟲',
  draw_two: '+2',
  wild: '🌈',
  wild_draw_four: '+4',
};

function getLabel(card) {
  if (card.type === 'number') return card.value;
  return LABELS[card.type] || card.type;
}

function WildColorCircles() {
  const colors = ['var(--uno-red)', 'var(--uno-blue)', 'var(--uno-yellow)', 'var(--uno-green)'];
  return (
    <div className="wild-circles">
      {colors.map((c, i) => (
        <div key={i} className="wild-circle" style={{ background: c }} />
      ))}
    </div>
  );
}

export default function Card({
  card,
  isPlayable = false,
  isBack = false,
  onClick,
  small = false,
  large = false,
  className = '',
}) {
  if (!card && !isBack) return null;

  if (isBack) {
    return (
      <div className={`uno-card card-back ${small ? 'small' : ''} ${large ? 'large' : ''} ${className}`}>
        <div className="card-back-inner">
          <span className="card-back-text">UNO</span>
        </div>
      </div>
    );
  }

  const colors = COLOR_MAP[card.color] || COLOR_MAP.wild;
  const label = getLabel(card);
  const isWild = card.color === 'wild';

  return (
    <div
      className={`uno-card ${isPlayable ? 'playable' : ''} ${onClick ? 'clickable' : ''} ${small ? 'small' : ''} ${large ? 'large' : ''} ${className}`}
      style={{
        '--card-bg': colors.bg,
        '--card-light': colors.light,
        '--card-text': colors.text,
      }}
      onClick={isPlayable && onClick ? onClick : undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={isPlayable && onClick ? 0 : undefined}
      onKeyDown={e => e.key === 'Enter' && isPlayable && onClick && onClick()}
    >
      <div className="card-inner">
        {/* Corner labels */}
        <div className="card-corner top-left">
          <span className="card-corner-label">{label}</span>
        </div>
        <div className="card-corner bottom-right">
          <span className="card-corner-label">{label}</span>
        </div>

        {/* Center */}
        <div className="card-center">
          {isWild ? (
            <WildColorCircles />
          ) : (
            <div className="card-center-oval">
              <span className="card-center-label">{label}</span>
            </div>
          )}
        </div>

        {/* Playable highlight ring */}
        {isPlayable && <div className="playable-ring" />}
      </div>
    </div>
  );
}
