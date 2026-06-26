import React, { useState, useMemo } from 'react';
import socket from '../../socket';
import useGameStore from '../../store/gameStore';
import Card from '../Card/Card';
import PlayerHand from '../PlayerHand/PlayerHand';
import OpponentSeat from '../OpponentSeat/OpponentSeat';
import ColorPicker from '../ColorPicker/ColorPicker';
import Chat from '../Chat/Chat';
import './GameBoard.css';

// Compute valid card IDs for the local player
function getValidCardIds(hand, topCard, activeColor) {
  if (!hand || !topCard) return [];
  return hand
    .filter(card => {
      if (card.type === 'wild') return true;
      if (card.type === 'wild_draw_four') return true; // Playable as a bluff or legally
      if (card.color === activeColor) return true;
      if (card.type !== 'number' && card.type === topCard.type) return true;
      if (card.type === 'number' && topCard.type === 'number' && card.value === topCard.value) return true;
      return false;
    })
    .map(c => c.id);
}

const COLOR_CSS_VARS = {
  red: 'var(--uno-red)',
  green: 'var(--uno-green)',
  blue: 'var(--uno-blue)',
  yellow: 'var(--uno-yellow)',
  wild: 'var(--uno-wild)',
};

const AVATARS = ['🦊', '🐺', '🦁', '🐻', '🐼', '🦋', '🐸', '🦄'];

export default function GameBoard() {
  // Use Zustand selectors for robust reactivity and re-renders
  const gameState = useGameStore(s => s.gameState);
  const playerId = useGameStore(s => s.playerId);
  const playerName = useGameStore(s => s.playerName);
  const roomCode = useGameStore(s => s.roomCode);
  const messages = useGameStore(s => s.messages);
  const showColorPicker = useGameStore(s => s.showColorPicker);
  const pendingCardId = useGameStore(s => s.pendingCardId);

  const openColorPicker = useGameStore(s => s.openColorPicker);
  const closeColorPicker = useGameStore(s => s.closeColorPicker);
  const clearDrawnCard = useGameStore(s => s.clearDrawnCard);
  const setDrawnCard = useGameStore(s => s.setDrawnCard);
  const showNotification = useGameStore(s => s.showNotification);
  const canPlayDrawnCard = useGameStore(s => s.canPlayDrawnCard);
  const drawnCard = useGameStore(s => s.drawnCard);

  // ── ALL hooks MUST run unconditionally before any early return ──────────
  const [chatCollapsed, setChatCollapsed] = useState(false);
  const [unoCooldown, setUnoCooldown] = useState(false);

  // Safely derive values — these work even when gameState is null/undefined
  const players           = gameState?.players            ?? [];
  const currentPlayerIndex = gameState?.currentPlayerIndex ?? 0;
  const activeColor       = gameState?.activeColor         ?? 'wild';
  const discardPile       = gameState?.discardPile         ?? [];
  const drawPileCount     = gameState?.drawPileCount       ?? 0;
  const direction         = gameState?.direction           ?? 1;
  const unoCallWindow     = gameState?.unoCallWindow       ?? false;
  const unoPlayerId       = gameState?.unoPlayerId         ?? null;

  const myPlayerData = players.find(p => p.id === playerId);
  const opponents    = players.filter(p => p.id !== playerId);
  const myHand       = myPlayerData?.hand ?? [];
  const isMyTurn     = players[currentPlayerIndex]?.id === playerId;
  const topCard      = discardPile.length > 0 ? discardPile[discardPile.length - 1] : null;

  // useMemo is always called — no Rules of Hooks violation
  const handKey      = myHand.map(c => c.id).join(',');
  const topCardKey   = topCard ? `${topCard.color}-${topCard.type}-${topCard.value}` : 'none';
  const validCardIds = useMemo(
    () => {
      if (!isMyTurn || !gameState || gameState.pendingWD4Challenge) return [];
      const ids = getValidCardIds(myHand, topCard, activeColor);
      console.log('[Client] calculated validCardIds:', ids, 'myHand:', myHand, 'topCard:', topCard, 'activeColor:', activeColor);
      return ids;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handKey, topCardKey, activeColor, isMyTurn, !!gameState, !!gameState?.pendingWD4Challenge]
  );

  const hasValidPlay   = validCardIds.length > 0;
  const myUnoVulnerable =
    unoCallWindow &&
    unoPlayerId !== playerId &&
    !players.find(p => p.id === unoPlayerId)?.isProtected;

  const activeColorHex = COLOR_CSS_VARS[activeColor] || 'var(--text-muted)';
  const topOpponents   = opponents.slice(0, 9);

  console.log('[Client Render] showColorPicker:', showColorPicker, 'pendingCardId:', pendingCardId);

  // ── Guard: game state not yet received ──────────────────────────────────
  if (!gameState) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-primary)',
        color: 'var(--text-secondary)',
        fontSize: '18px',
        gap: '14px',
        flexDirection: 'column',
      }}>
        <span style={{ fontSize: '48px', animation: 'float 2s ease-in-out infinite', display: 'inline-block' }}>🎴</span>
        <span>Loading game state…</span>
      </div>
    );
  }

  // ─── Handlers ────────────────────────────────────────────────────────────
  const handlePlayCard = (card) => {
    console.log('[Client] handlePlayCard clicked:', card);
    if (card.type === 'wild' || card.type === 'wild_draw_four') {
      console.log('[Client] opening color picker for card:', card.id);
      openColorPicker(card.id);
    } else {
      socket.emit('play_card', { roomCode, cardId: card.id }, (res) => {
        if (!res?.success) showNotification(res?.error || 'Invalid move', 'error');
        clearDrawnCard();
      });
    }
  };

  const handleColorChosen = (color) => {
    const cardId = pendingCardId;
    console.log('[Client] handleColorChosen:', color, 'for cardId:', cardId);
    closeColorPicker();
    socket.emit('play_card', { roomCode, cardId, chosenColor: color }, (res) => {
      console.log('[Client] play_card socket response:', res);
      if (!res?.success) showNotification(res?.error || 'Invalid move', 'error');
      clearDrawnCard();
    });
  };

  const handleInitialColorChosen = (color) => {
    socket.emit('pick_initial_color', { roomCode, color }, (res) => {
      if (!res?.success) showNotification(res?.error || 'Failed to select color', 'error');
    });
  };

  const handleChallengeWD4 = (accept) => {
    socket.emit('challenge_wd4', { roomCode, accept }, (res) => {
      if (!res?.success) showNotification(res?.error || 'Failed to respond', 'error');
    });
  };

  const handleDrawCard = () => {
    socket.emit('draw_card', { roomCode }, (res) => {
      if (!res?.success) return showNotification(res?.error || 'Cannot draw', 'error');
      if (res.drawnCard) {
        setDrawnCard(res.drawnCard, res.canPlay);
      }
    });
  };

  const handlePassTurn = () => {
    clearDrawnCard();
  };

  const handleCallUno = () => {
    if (unoCooldown) return;
    socket.emit('call_uno', { roomCode }, (res) => {
      if (!res?.success) showNotification(res?.error || 'Cannot call UNO', 'error');
    });
    setUnoCooldown(true);
    setTimeout(() => setUnoCooldown(false), 3000);
  };

  const handleCatchUno = (targetId) => {
    socket.emit('catch_uno', { roomCode, targetPlayerId: targetId }, (res) => {
      if (!res?.success) showNotification(res?.error || 'Cannot catch UNO', 'error');
    });
  };

  return (
    <div className="game-board" style={{ '--active-color': activeColorHex }}>
      {/* ── Background ─────────────────────────────────────────────────── */}
      <div className="board-bg" />

      {/* ── Top HUD ────────────────────────────────────────────────────── */}
      <div className="board-hud glass-card">
        <div className="hud-left">
          <div className="hud-item">
            <span className="hud-label">Room</span>
            <span className="hud-value room-code">{roomCode}</span>
          </div>
          <div className="hud-item">
            <span className="hud-label">Turn</span>
            <span className="hud-value">{players[currentPlayerIndex]?.name}</span>
          </div>
        </div>

        <div className="hud-center">
          <div className={`direction-indicator ${direction === 1 ? 'clockwise' : 'counter-clockwise'}`}>
            <div className="direction-arrow">↻</div>
            <span>{direction === 1 ? 'Clockwise' : 'Counter-CW'}</span>
          </div>
        </div>

        <div className="hud-right">
          <div className="hud-item">
            <span className="hud-label">Active Color</span>
            <div className="active-color-dot" style={{ background: activeColorHex }}>
              <span>{activeColor || 'none'}</span>
            </div>
          </div>
          <div className="hud-item">
            <span className="hud-label">Draw Pile</span>
            <span className="hud-value">{drawPileCount} 🃏</span>
          </div>
        </div>
      </div>

      {/* ── Opponents Row ───────────────────────────────────────────────── */}
      <div className="opponents-row">
        {topOpponents.map(opp => (
          <div key={opp.id} style={{ position: 'relative' }}>
            <OpponentSeat
              player={{ ...opp, score: gameState.scores?.[opp.id] || 0 }}
              isCurrentTurn={players[currentPlayerIndex]?.id === opp.id}
              activeColor={activeColor}
            />
            {unoCallWindow && unoPlayerId === opp.id && !opp.isProtected && (
              <button className="catch-uno-btn" onClick={() => handleCatchUno(opp.id)}>
                🎯 CATCH!
              </button>
            )}
          </div>
        ))}
      </div>

      {/* ── Center Play Area ────────────────────────────────────────────── */}
      <div className="center-area">
        {/* Draw pile */}
        <div
          className="pile-zone draw-pile-zone"
          onClick={isMyTurn && !hasValidPlay && !drawnCard && !gameState.pendingWD4Challenge ? handleDrawCard : undefined}
        >
          <div className="pile-label">Draw Pile</div>
          <div className={`draw-pile-stack ${isMyTurn && !hasValidPlay && !drawnCard && !gameState.pendingWD4Challenge ? 'clickable-pile' : ''}`}>
            <Card isBack large />
            <div className="pile-count">{drawPileCount}</div>
          </div>
          {isMyTurn && !hasValidPlay && !drawnCard && !gameState.pendingWD4Challenge && (
            <div className="pile-hint">Click to draw</div>
          )}
        </div>

        {/* Center info */}
        <div className="center-info">
          <div className="color-glow-ring" />
          {gameState.lastAction && (
            <div className="last-action">
              {gameState.lastAction.type === 'draw_card' && (
                <span>{gameState.lastAction.playerName} drew a card</span>
              )}
              {gameState.lastAction.type === 'play_card' && (
                <span>{gameState.lastAction.playerName} played</span>
              )}
              {gameState.lastAction.type === 'uno_catch' && (
                <span>😱 {gameState.lastAction.targetName} caught!</span>
              )}
            </div>
          )}
          {isMyTurn && !gameState.pendingWD4Challenge && <div className="your-turn-badge">YOUR TURN</div>}
        </div>

        {/* Discard pile */}
        <div className="pile-zone discard-pile-zone">
          <div className="pile-label">Discard Pile</div>
          {topCard && <Card card={topCard} large />}
          <div className="color-indicator-bar" style={{ background: activeColorHex }} />
        </div>

        {/* Challenge overlay when a Wild Draw Four is played */}
        {gameState.pendingWD4Challenge && (
          <div className="challenge-overlay glass-card pulse-glow">
            <h3>⚠️ Wild Draw Four Challenge!</h3>
            {isMyTurn ? (
              <>
                <p>Do you challenge their play? If they had a card matching the active color (<strong>{gameState.pendingWD4Challenge.prevActiveColor}</strong>), they draw 4! Otherwise, you draw 6!</p>
                <div className="challenge-actions">
                  <button className="btn btn-danger" onClick={() => handleChallengeWD4(false)}>
                    ⚔️ Challenge
                  </button>
                  <button className="btn btn-primary" onClick={() => handleChallengeWD4(true)}>
                    ✓ Accept (+4)
                  </button>
                </div>
              </>
            ) : (
              <p>Waiting for <strong>{players[gameState.pendingWD4Challenge.victimIdx]?.name}</strong> to challenge or accept...</p>
            )}
          </div>
        )}
      </div>

      {/* ── Player Controls ─────────────────────────────────────────────── */}
      <div className="player-controls">
        <div className="uno-section">
          {myPlayerData?.cardCount === 2 && isMyTurn && (
            <button
              className={`btn btn-uno ${unoCooldown ? 'disabled' : ''}`}
              onClick={handleCallUno}
              disabled={unoCooldown}
            >
              UNO!
            </button>
          )}
          {myPlayerData?.cardCount === 1 && (
            <button
              className={`btn btn-uno ${!unoCooldown ? 'pulse-uno' : ''}`}
              onClick={handleCallUno}
              disabled={unoCooldown || myPlayerData?.isProtected}
            >
              {myPlayerData?.isProtected ? '✓ UNO Called' : 'UNO!'}
            </button>
          )}
          {myUnoVulnerable && (
            <button className="btn btn-danger catch-btn" onClick={() => handleCatchUno(unoPlayerId)}>
              🎯 Catch UNO!
            </button>
          )}
        </div>

        {/* My info bar */}
        <div className="my-info-bar glass-card">
          <div className="my-avatar-info">
            <div className="my-avatar">
              {AVATARS[((myPlayerData?.avatar ?? 1) - 1) % AVATARS.length]}
            </div>
            <div>
              <div className="my-name">{playerName} <span className="you-tag">YOU</span></div>
              <div className="my-card-count">{myHand.length} cards | Score: {gameState.scores?.[playerId] || 0} pts</div>
            </div>
          </div>

          <div className="my-controls">
            {isMyTurn && !drawnCard && !gameState.pendingWD4Challenge && (
              <button className="btn btn-secondary draw-btn" onClick={handleDrawCard}>
                🃏 Draw Card
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Player Hand ─────────────────────────────────────────────────── */}
      <div className="hand-section glass-card">
        <PlayerHand
          hand={myHand}
          validCardIds={validCardIds}
          onPlayCard={handlePlayCard}
          isMyTurn={isMyTurn && !gameState.pendingWD4Challenge}
          drawnCard={drawnCard}
          canPlayDrawnCard={canPlayDrawnCard}
          onPassTurn={handlePassTurn}
        />
      </div>

      {/* ── Chat ────────────────────────────────────────────────────────── */}
      <div className="chat-sidebar">
        <Chat
          roomCode={roomCode}
          playerName={playerName}
          messages={messages}
          collapsed={chatCollapsed}
          onToggle={() => setChatCollapsed(c => !c)}
        />
      </div>

      {/* ── Color Picker Modal ───────────────────────────────────────────── */}
      {(showColorPicker || (gameState.pendingInitialColor && isMyTurn)) && (
        <ColorPicker
          onSelect={gameState.pendingInitialColor && isMyTurn ? handleInitialColorChosen : handleColorChosen}
          onClose={gameState.pendingInitialColor && isMyTurn ? () => {} : closeColorPicker}
        />
      )}
    </div>
  );
}
