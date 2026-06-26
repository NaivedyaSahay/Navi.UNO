import React from 'react';
import './ColorPicker.css';

const COLORS = [
  { id: 'red', label: 'Red', emoji: '❤️', bg: 'var(--uno-red)' },
  { id: 'green', label: 'Green', emoji: '💚', bg: 'var(--uno-green)' },
  { id: 'blue', label: 'Blue', emoji: '💙', bg: 'var(--uno-blue)' },
  { id: 'yellow', label: 'Yellow', emoji: '💛', bg: 'var(--uno-yellow)' },
];

export default function ColorPicker({ onSelect, onClose }) {
  return (
    <div className="color-picker-overlay" onClick={onClose}>
      <div className="color-picker-modal" onClick={e => e.stopPropagation()}>
        <div className="color-picker-header">
          <h3>Choose a Color</h3>
          <p>Select the color you want to activate</p>
        </div>
        <div className="color-grid">
          {COLORS.map(color => (
            <button
              key={color.id}
              className="color-option"
              style={{ '--color-bg': color.bg }}
              onClick={() => onSelect(color.id)}
              aria-label={color.label}
            >
              <div className="color-circle">
                <span className="color-emoji">{color.emoji}</span>
              </div>
              <span className="color-label">{color.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
