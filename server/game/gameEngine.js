const { createDeck, shuffle } = require('./deck');
const { isValidPlay, canPlayWildDrawFour } = require('./validator');

const HAND_SIZE = 7;
const WINNING_SCORE = 500;

// ─── Scoring ──────────────────────────────────────────────────────────────────
function cardScore(card) {
  if (card.type === 'number') return parseInt(card.value, 10);
  if (card.type === 'wild' || card.type === 'wild_draw_four') return 50;
  return 20; // skip, reverse, draw_two
}

function calculateRoundPoints(players, winnerId) {
  let total = 0;
  for (const player of players) {
    if (player.id === winnerId) continue;
    for (const card of player.hand) {
      total += cardScore(card);
    }
  }
  return total;
}

// ─── Draw Pile ────────────────────────────────────────────────────────────────
function drawCards(state, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) reshuffleDeck(state);
    if (state.drawPile.length === 0) break;
    drawn.push(state.drawPile.pop());
  }
  state.drawPileCount = state.drawPile.length;
  return drawn;
}

function reshuffleDeck(state) {
  if (state.discardPile.length <= 1) return;
  const topCard = state.discardPile[state.discardPile.length - 1];
  const reshuffled = shuffle(state.discardPile.slice(0, state.discardPile.length - 1));
  state.discardPile = [topCard];
  state.drawPile = reshuffled;
  state.drawPileCount = state.drawPile.length;
}

// ─── Turn Advancement ─────────────────────────────────────────────────────────
/**
 * Advances the current player index by 1 in the current direction,
 * then optionally skips `extraSkips` more players.
 * Automatically skips disconnected players.
 */
function advanceTurn(state, extraSkips = 0) {
  const n = state.players.length;

  // Move forward 1 step
  state.currentPlayerIndex = ((state.currentPlayerIndex + state.direction) % n + n) % n;

  // Apply extra skips (for Skip, Draw Two, WD4 effects)
  for (let i = 0; i < extraSkips; i++) {
    state.currentPlayerIndex = ((state.currentPlayerIndex + state.direction) % n + n) % n;
  }

  // Skip disconnected players (up to n times to avoid infinite loop)
  let safety = 0;
  while (!state.players[state.currentPlayerIndex].isConnected && safety < n) {
    state.currentPlayerIndex = ((state.currentPlayerIndex + state.direction) % n + n) % n;
    safety++;
  }

  state.turnStartedAt = Date.now();
}

// ─── Card Effects ─────────────────────────────────────────────────────────────
/**
 * Applies the effect of a played card and advances the turn.
 * WD4 is NOT handled here — it is handled separately in processPlayCard.
 */
function applyCardEffect(state, card, chosenColor) {
  const n = state.players.length;

  switch (card.type) {
    case 'number':
      advanceTurn(state);
      break;

    case 'skip':
      // Skip the next player: advance 1 (to next) then 1 more (past them)
      advanceTurn(state, 1);
      break;

    case 'reverse':
      if (n === 2) {
        // 2-player Reverse acts as Skip
        advanceTurn(state, 1);
      } else {
        state.direction *= -1;
        advanceTurn(state); // advance 1 in the new direction
      }
      break;

    case 'draw_two': {
      // Next player draws 2, then is skipped
      const nextIdx = ((state.currentPlayerIndex + state.direction) % n + n) % n;
      const nextPlayer = state.players[nextIdx];
      const drawn = drawCards(state, 2);
      nextPlayer.hand.push(...drawn);
      nextPlayer.cardCount = nextPlayer.hand.length;
      nextPlayer.calledUno = false;
      nextPlayer.isProtected = false;
      advanceTurn(state, 1); // skip the next player
      break;
    }

    case 'wild':
      state.activeColor = chosenColor || 'red';
      advanceTurn(state);
      break;

    // wild_draw_four is handled in processPlayCard directly
  }
}

// ─── First Card Effects ───────────────────────────────────────────────────────
/**
 * Applies the special first-card rules per official Mattel UNO.
 * Wild Draw Four: handled in initGame (never allowed as first card).
 */
function applyFirstCardEffect(state, card) {
  const n = state.players.length;

  switch (card.type) {
    case 'wild':
      // First player must choose a color before playing their turn
      state.pendingInitialColor = true;
      state.activeColor = null;
      // Turn stays with player 0 (they need to pick color first)
      break;

    case 'skip':
      // First player is skipped
      advanceTurn(state, 1);
      break;

    case 'reverse':
      if (n === 2) {
        // In 2-player, acts as Skip: first player is skipped
        advanceTurn(state, 1);
      } else {
        // Dealer (player 0) goes first, play counter-clockwise
        state.direction = -1;
        // currentPlayerIndex stays at 0 — dealer plays first
      }
      break;

    case 'draw_two': {
      // First player draws 2 and is skipped
      const firstPlayer = state.players[0];
      const drawn = drawCards(state, 2);
      firstPlayer.hand.push(...drawn);
      firstPlayer.cardCount = firstPlayer.hand.length;
      advanceTurn(state, 1);
      break;
    }

    // number cards: no special effect, player 0 goes first normally
  }
}

// ─── Round Finish ─────────────────────────────────────────────────────────────
function finishRound(state, winner) {
  const points = calculateRoundPoints(state.players, winner.id);
  state.scores[winner.id] = (state.scores[winner.id] || 0) + points;

  state.status = 'finished';
  state.winner = {
    id: winner.id,
    name: winner.name,
    roundPoints: points,
    totalScore: state.scores[winner.id],
  };

  // Check overall winner (first to reach 500 points)
  if (state.scores[winner.id] >= WINNING_SCORE) {
    state.overallWinner = {
      id: winner.id,
      name: winner.name,
      score: state.scores[winner.id],
    };
  }

  return { success: true, gameOver: true };
}

// ─── UNO Tracking Helper ──────────────────────────────────────────────────────
function updateUnoWindow(state, player) {
  if (player.cardCount === 1) {
    state.unoCallWindow = true;
    state.unoPlayerId = player.id;
    player.isProtected = player.calledUno; // protected if already called
    player.calledUno = false;
  } else {
    state.unoCallWindow = false;
    state.unoPlayerId = null;
    player.calledUno = false;
  }
}

// ─── Init Game ────────────────────────────────────────────────────────────────
/**
 * Initializes a new round. Accepts existing scores to carry forward.
 * @param {Array} players - Lobby player objects
 * @param {Object} existingScores - { [playerId]: cumulativePoints }
 */
function initGame(players, existingScores = {}) {
  let deck = shuffle(createDeck());

  // Deal 7 cards each
  const playerStates = players.map(p => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar || Math.ceil(Math.random() * 8),
    isConnected: p.isConnected !== false,
    hand: deck.splice(0, HAND_SIZE),
    cardCount: HAND_SIZE,
    calledUno: false,
    isProtected: false,
  }));

  // First card MUST NOT be Wild Draw Four (official rule)
  let startCard;
  let retries = 0;
  do {
    // Find first non-WD4 card
    const idx = deck.findIndex(c => c.type !== 'wild_draw_four');
    if (idx === -1) {
      // Extremely rare: reshuffle and try again
      deck = shuffle(deck);
      retries++;
      continue;
    }
    startCard = deck.splice(idx, 1)[0];
    retries++;
  } while ((!startCard || startCard.type === 'wild_draw_four') && retries < 30);

  // Initialize scores (carry forward existing, add 0 for new players)
  const scores = {};
  players.forEach(p => {
    scores[p.id] = existingScores[p.id] || 0;
  });

  const state = {
    status: 'playing',
    players: playerStates,
    currentPlayerIndex: 0,
    direction: 1,
    activeColor: startCard.color === 'wild' ? null : startCard.color,
    discardPile: [startCard],
    drawPile: deck,
    drawPileCount: deck.length,
    lastAction: {
      type: 'game_start',
      playerName: null,
      card: startCard,
    },
    unoCallWindow: false,
    unoPlayerId: null,
    winner: null,
    overallWinner: null,
    turnStartedAt: Date.now(),
    pendingWD4Challenge: null, // { attackerId, attackerHand, prevActiveColor, chosenColor, victimIdx }
    pendingInitialColor: false, // true when first card is Wild
    scores,
  };

  // Apply first card special rules
  applyFirstCardEffect(state, startCard);

  state.drawPileCount = state.drawPile.length;
  return state;
}

// ─── Process: Play Card ───────────────────────────────────────────────────────
function processPlayCard(state, playerId, cardId, chosenColor) {
  // Cannot play while WD4 challenge is pending (victim must decide first)
  if (state.pendingWD4Challenge) {
    return { success: false, error: 'A Wild Draw Four challenge is pending — accept or challenge first' };
  }

  // Cannot play during initial color pick (first card Wild)
  if (state.pendingInitialColor) {
    return { success: false, error: 'Pick the starting color first' };
  }

  const playerIdx = state.players.findIndex(p => p.id === playerId);
  if (playerIdx === -1) return { success: false, error: 'Player not found' };
  if (playerIdx !== state.currentPlayerIndex) return { success: false, error: 'Not your turn' };

  const player = state.players[playerIdx];
  const cardIdx = player.hand.findIndex(c => c.id === cardId);
  if (cardIdx === -1) return { success: false, error: 'Card not in hand' };

  const card = player.hand[cardIdx];
  const topCard = state.discardPile[state.discardPile.length - 1];

  // ── Validation ───────────────────────────────────────────────────────────
  if (card.type === 'wild_draw_four') {
    if (!chosenColor) {
      return { success: false, error: 'You must choose a color when playing Wild Draw Four' };
    }
  } else if (card.type === 'wild') {
    if (!chosenColor) {
      return { success: false, error: 'You must choose a color when playing Wild' };
    }
  } else {
    if (!isValidPlay(card, topCard, state.activeColor)) {
      return { success: false, error: 'This card cannot be played on the current discard pile' };
    }
  }

  // ── Remove card from hand ─────────────────────────────────────────────────
  player.hand.splice(cardIdx, 1);
  player.cardCount = player.hand.length;

  // Update color for non-wild cards
  if (card.color !== 'wild') {
    state.activeColor = card.color;
  }

  // Place on discard pile
  state.discardPile.push(card);

  // Update last action
  state.lastAction = {
    type: 'play_card',
    playerName: player.name,
    playerId: player.id,
    card,
  };

  // Track UNO state
  updateUnoWindow(state, player);

  // ── Wild Draw Four: Special handling ─────────────────────────────────────
  if (card.type === 'wild_draw_four') {
    const prevColor = state.activeColor; // the color BEFORE the WD4 (what we need for challenge)
    state.activeColor = chosenColor;

    const n = state.players.length;
    const victimIdx = ((state.currentPlayerIndex + state.direction) % n + n) % n;

    // If player just played their last card, draw 4 is still applied but no challenge
    if (player.cardCount === 0) {
      const victim = state.players[victimIdx];
      const drawn = drawCards(state, 4);
      victim.hand.push(...drawn);
      victim.cardCount = victim.hand.length;
      victim.calledUno = false;
      state.drawPileCount = state.drawPile.length;
      return finishRound(state, player);
    }

    // Store challenge state — victim decides: challenge or accept
    state.pendingWD4Challenge = {
      attackerId: playerId,
      attackerHand: [...player.hand], // snapshot AFTER WD4 removed
      prevActiveColor: prevColor,     // color BEFORE WD4 played (for legality check)
      chosenColor,
      victimIdx,
    };

    // Move turn to victim (they must decide)
    state.currentPlayerIndex = victimIdx;
    state.turnStartedAt = Date.now();
    state.drawPileCount = state.drawPile.length;
    return { success: true, gameOver: false };
  }

  // ── Check win condition AFTER applying draw effects ───────────────────────
  // Per official rules: if last card is Draw Two, next player still draws
  if (player.cardCount === 0 && card.type === 'draw_two') {
    const n = state.players.length;
    const nextIdx = ((state.currentPlayerIndex + state.direction) % n + n) % n;
    const nextPlayer = state.players[nextIdx];
    const drawn = drawCards(state, 2);
    nextPlayer.hand.push(...drawn);
    nextPlayer.cardCount = nextPlayer.hand.length;
    state.drawPileCount = state.drawPile.length;
    return finishRound(state, player);
  }

  if (player.cardCount === 0) {
    return finishRound(state, player);
  }

  // ── Apply normal card effect and advance turn ─────────────────────────────
  applyCardEffect(state, card, chosenColor);

  state.drawPileCount = state.drawPile.length;
  return { success: true, gameOver: false };
}

// ─── Process: Wild Draw Four Challenge ───────────────────────────────────────
/**
 * @param {boolean} doChallenge - true=challenge, false=accept (draw 4 and skip)
 */
function processChallengeWD4(state, playerId, doChallenge) {
  const challenge = state.pendingWD4Challenge;
  if (!challenge) return { success: false, error: 'No Wild Draw Four challenge is pending' };

  const victim = state.players[challenge.victimIdx];
  if (victim.id !== playerId) {
    return { success: false, error: 'Only the affected player can accept or challenge' };
  }

  const attacker = state.players.find(p => p.id === challenge.attackerId);
  const n = state.players.length;

  if (doChallenge) {
    // Check if attacker had cards matching the color BEFORE the WD4 was played
    const wasIllegal = challenge.attackerHand.some(c => c.color === challenge.prevActiveColor);

    if (wasIllegal) {
      // ── GUILTY: attacker draws 4, victim plays normally ──────────────────
      const drawn = drawCards(state, 4);
      attacker.hand.push(...drawn);
      attacker.cardCount = attacker.hand.length;
      attacker.calledUno = false;
      attacker.isProtected = false;

      // Revert color to what it was before the WD4
      state.activeColor = challenge.prevActiveColor;

      state.pendingWD4Challenge = null;
      state.turnStartedAt = Date.now();
      // currentPlayerIndex stays at victim — they get a free turn

      state.lastAction = {
        type: 'challenge_result',
        playerName: victim.name,
        targetName: attacker.name,
        guilty: true,
        card: null,
      };

      state.drawPileCount = state.drawPile.length;
      return { success: true, challenged: true, guilty: true, victimName: victim.name, attackerName: attacker.name };
    } else {
      // ── INNOCENT: victim draws 6 (4 + 2 penalty), is skipped ────────────
      const drawn = drawCards(state, 6);
      victim.hand.push(...drawn);
      victim.cardCount = victim.hand.length;
      victim.calledUno = false;
      victim.isProtected = false;

      state.pendingWD4Challenge = null;
      advanceTurn(state, 1); // skip past victim

      state.lastAction = {
        type: 'challenge_result',
        playerName: victim.name,
        targetName: attacker.name,
        guilty: false,
        card: null,
      };

      state.drawPileCount = state.drawPile.length;
      return { success: true, challenged: true, guilty: false, victimName: victim.name, attackerName: attacker.name };
    }
  } else {
    // ── ACCEPT: victim draws 4, is skipped ───────────────────────────────
    const drawn = drawCards(state, 4);
    victim.hand.push(...drawn);
    victim.cardCount = victim.hand.length;
    victim.calledUno = false;
    victim.isProtected = false;

    state.pendingWD4Challenge = null;
    advanceTurn(state, 1); // skip past victim

    state.lastAction = {
      type: 'draw_card',
      playerName: victim.name,
      playerId: victim.id,
      card: null,
    };

    state.drawPileCount = state.drawPile.length;
    return { success: true, challenged: false };
  }
}

// ─── Process: Pick Initial Color (first card Wild) ───────────────────────────
function processPickInitialColor(state, playerId, color) {
  if (!state.pendingInitialColor) return { success: false, error: 'No color pick needed' };
  if (state.players[state.currentPlayerIndex].id !== playerId) {
    return { success: false, error: 'Only the first player picks the starting color' };
  }

  state.activeColor = color;
  state.pendingInitialColor = false;
  state.lastAction = {
    type: 'color_picked',
    playerName: state.players[state.currentPlayerIndex].name,
    color,
  };

  return { success: true };
}

// ─── Process: Draw Card ───────────────────────────────────────────────────────
function processDrawCard(state, playerId) {
  if (state.pendingWD4Challenge) {
    return { success: false, error: 'Resolve the Wild Draw Four challenge first' };
  }
  if (state.pendingInitialColor) {
    return { success: false, error: 'Pick the starting color first' };
  }

  const playerIdx = state.players.findIndex(p => p.id === playerId);
  if (playerIdx === -1) return { success: false, error: 'Player not found' };
  if (playerIdx !== state.currentPlayerIndex) return { success: false, error: 'Not your turn' };

  const player = state.players[playerIdx];
  const drawn = drawCards(state, 1);

  if (drawn.length === 0) return { success: false, error: 'No cards left to draw' };

  const drawnCard = drawn[0];
  player.hand.push(drawnCard);
  player.cardCount = player.hand.length;

  const topCard = state.discardPile[state.discardPile.length - 1];

  // Check if drawn card is playable
  let canPlay = false;
  if (drawnCard.type === 'wild' || drawnCard.type === 'wild_draw_four') {
    canPlay = true;
  } else {
    canPlay = isValidPlay(drawnCard, topCard, state.activeColor);
  }

  state.lastAction = {
    type: 'draw_card',
    playerName: player.name,
    playerId: player.id,
    card: null,
  };

  state.drawPileCount = state.drawPile.length;

  // If drawn card is NOT playable, turn automatically passes
  if (!canPlay) {
    advanceTurn(state);
  }
  // If it IS playable, we leave the turn with the player (they can play it or pass)

  return { success: true, drawnCard, canPlay };
}

// ─── Process: Call UNO ────────────────────────────────────────────────────────
function processCallUno(state, playerId) {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return { success: false, error: 'Player not found' };

  player.calledUno = true;
  player.isProtected = true;

  return { success: true };
}

// ─── Process: Catch UNO ───────────────────────────────────────────────────────
function processCatchUno(state, catcherId, targetId) {
  const target = state.players.find(p => p.id === targetId);
  if (!target) return { success: false, error: 'Target player not found' };
  if (target.cardCount !== 1) return { success: false, error: 'Target does not have exactly one card' };
  if (target.isProtected) return { success: false, error: 'Player already called UNO — cannot catch them' };

  const drawn = drawCards(state, 2);
  target.hand.push(...drawn);
  target.cardCount = target.hand.length;

  const catcher = state.players.find(p => p.id === catcherId);
  state.lastAction = {
    type: 'uno_catch',
    playerName: catcher?.name,
    targetName: target.name,
    card: null,
  };

  state.unoCallWindow = false;
  state.unoPlayerId = null;
  state.drawPileCount = state.drawPile.length;

  return { success: true, targetName: target.name };
}

// ─── Handle Disconnect ────────────────────────────────────────────────────────
function handleDisconnect(state, playerId) {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return;
  player.isConnected = false;

  // If it was their turn, advance
  const playerIdx = state.players.findIndex(p => p.id === playerId);
  if (playerIdx === state.currentPlayerIndex && !state.pendingWD4Challenge) {
    advanceTurn(state);
  }

  // If their WD4 challenge is pending and they disconnect, auto-accept
  if (state.pendingWD4Challenge && state.players[state.pendingWD4Challenge.victimIdx].id === playerId) {
    // Auto-accept: draw 4
    const victim = player;
    const drawn = drawCards(state, 4);
    victim.hand.push(...drawn);
    victim.cardCount = victim.hand.length;
    state.pendingWD4Challenge = null;
    advanceTurn(state, 1);
  }

  // Check if only 1 connected player remains
  const connected = state.players.filter(p => p.isConnected);
  if (connected.length === 1) {
    state.status = 'finished';
    state.winner = {
      id: connected[0].id,
      name: connected[0].name,
      roundPoints: 0,
      totalScore: state.scores[connected[0].id] || 0,
      reason: 'last_standing',
    };
  }
}

// ─── State Sanitizer ─────────────────────────────────────────────────────────
/**
 * Returns a state safe to send to a specific player:
 * - Hides other players' hand cards
 * - Hides the draw pile contents
 * - Hides the attacker's hand snapshot in WD4 challenge (so victim can't peek)
 */
function getStateForPlayer(state, playerId) {
  return {
    ...state,
    drawPile: undefined, // never expose draw pile order
    pendingWD4Challenge: state.pendingWD4Challenge
      ? {
          attackerId: state.pendingWD4Challenge.attackerId,
          prevActiveColor: state.pendingWD4Challenge.prevActiveColor,
          chosenColor: state.pendingWD4Challenge.chosenColor,
          victimIdx: state.pendingWD4Challenge.victimIdx,
          // attackerHand is NEVER sent to clients
        }
      : null,
    players: state.players.map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isConnected: p.isConnected,
      cardCount: p.cardCount,
      calledUno: p.calledUno,
      isProtected: p.isProtected,
      hand: p.id === playerId ? p.hand : undefined,
    })),
  };
}

module.exports = {
  initGame,
  processPlayCard,
  processDrawCard,
  processCallUno,
  processCatchUno,
  processChallengeWD4,
  processPickInitialColor,
  handleDisconnect,
  getStateForPlayer,
  reshuffleDeck,
  calculateRoundPoints,
};
