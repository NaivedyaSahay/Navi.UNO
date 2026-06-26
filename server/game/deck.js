const { v4: uuidv4 } = require('uuid');

const COLORS = ['red', 'green', 'blue', 'yellow'];
const ACTION_TYPES = ['skip', 'reverse', 'draw_two'];

/**
 * Creates a standard 108-card UNO deck.
 * - 4 colors × (1×'0' + 2×'1-9' + 2×skip + 2×reverse + 2×draw_two) = 4 × 25 = 100 colored cards
 * - 4 wild + 4 wild_draw_four = 8 wild cards
 * Total: 108
 */
function createDeck() {
  const cards = [];

  for (const color of COLORS) {
    // One '0' per color
    cards.push({ id: uuidv4(), color, type: 'number', value: '0' });

    // Two each of '1' through '9'
    for (let num = 1; num <= 9; num++) {
      cards.push({ id: uuidv4(), color, type: 'number', value: String(num) });
      cards.push({ id: uuidv4(), color, type: 'number', value: String(num) });
    }

    // Two each of action cards per color
    for (const action of ACTION_TYPES) {
      cards.push({ id: uuidv4(), color, type: action, value: action });
      cards.push({ id: uuidv4(), color, type: action, value: action });
    }
  }

  // 4 Wild cards
  for (let i = 0; i < 4; i++) {
    cards.push({ id: uuidv4(), color: 'wild', type: 'wild', value: 'wild' });
  }

  // 4 Wild Draw Four cards
  for (let i = 0; i < 4; i++) {
    cards.push({ id: uuidv4(), color: 'wild', type: 'wild_draw_four', value: 'wild_draw_four' });
  }

  return cards;
}

/**
 * Fisher-Yates shuffle (in-place)
 */
function shuffle(deck) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

module.exports = { createDeck, shuffle };
