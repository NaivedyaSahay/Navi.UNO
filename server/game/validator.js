/**
 * Validates whether a card can be played on the current discard pile top.
 * @param {Object} card - The card the player wants to play
 * @param {Object} topCard - The top card of the discard pile
 * @param {string} activeColor - The currently active color (important for wilds)
 * @returns {boolean}
 */
function isValidPlay(card, topCard, activeColor) {
  // Wild cards can always be played (except Wild Draw Four has extra restrictions)
  if (card.type === 'wild') return true;

  // Wild Draw Four is handled separately (checked before calling this)
  if (card.type === 'wild_draw_four') return true;

  // Match by active color
  if (card.color === activeColor) return true;

  // Match by type (e.g., skip on skip)
  if (card.type === topCard.type && card.type !== 'number') return true;

  // Match by number value
  if (card.type === 'number' && topCard.type === 'number' && card.value === topCard.value) return true;

  return false;
}

/**
 * Checks if Wild Draw Four is strictly legal.
 * A WD4 may only be played if the player has NO cards matching the current active color.
 * @param {Array} playerHand - Array of card objects in the player's hand
 * @param {string} activeColor - The currently active color
 * @returns {boolean}
 */
function canPlayWildDrawFour(playerHand, activeColor) {
  return !playerHand.some(card => card.color === activeColor);
}

/**
 * Returns all valid cards a player can play given game state.
 * @param {Array} playerHand
 * @param {Object} topCard
 * @param {string} activeColor
 * @returns {Array} - Array of valid card IDs
 */
function getValidMoves(playerHand, topCard, activeColor) {
  return playerHand.filter(card => {
    if (card.type === 'wild_draw_four') {
      return true;
    }
    return isValidPlay(card, topCard, activeColor);
  });
}

module.exports = { isValidPlay, canPlayWildDrawFour, getValidMoves };
