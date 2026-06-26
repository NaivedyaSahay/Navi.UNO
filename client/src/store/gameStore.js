import { create } from 'zustand';

const useGameStore = create((set, get) => ({
  // ─── Identity ────────────────────────────────────────────────────────────
  playerId: null,
  playerName: '',
  avatar: 1,

  // ─── Room / Lobby state ──────────────────────────────────────────────────
  roomCode: null,
  lobbyState: null,   // { hostId, status, players, messages }

  // ─── Game state ──────────────────────────────────────────────────────────
  gameState: null,    // full sanitized state for this player

  // ─── UI state ────────────────────────────────────────────────────────────
  screen: 'lobby',    // 'lobby' | 'room_lobby' | 'game' | 'game_over'
  errorMessage: null,
  notification: null, // { text, type } — transient toasts
  showColorPicker: false,
  pendingCardId: null,   // card waiting for color choice
  messages: [],          // chat messages
  drawnCard: null,       // card just drawn (for play-or-pass decision)
  canPlayDrawnCard: false,

  // ─── Actions ─────────────────────────────────────────────────────────────
  setPlayer: (playerId, playerName, avatar) => set({ playerId, playerName, avatar }),
  setRoomCode: (roomCode) => set({ roomCode }),
  setScreen: (screen) => set({ screen }),
  setError: (errorMessage) => set({ errorMessage }),

  setLobbyState: (lobbyState) => set({
    lobbyState,
    messages: lobbyState.messages || get().messages,
  }),

  setGameState: (gameState) => set({ gameState }),

  showNotification: (text, type = 'info', duration = 3000) => {
    set({ notification: { text, type } });
    setTimeout(() => set({ notification: null }), duration);
  },

  addMessage: (msg) => set(state => ({
    messages: [...state.messages.slice(-99), msg],
  })),

  openColorPicker: (cardId) => set({ showColorPicker: true, pendingCardId: cardId }),
  closeColorPicker: () => set({ showColorPicker: false, pendingCardId: null }),

  setDrawnCard: (drawnCard, canPlay) => set({ drawnCard, canPlayDrawnCard: canPlay }),
  clearDrawnCard: () => set({ drawnCard: null, canPlayDrawnCard: false }),

  reset: () => set({
    playerId: null,
    roomCode: null,
    lobbyState: null,
    gameState: null,
    screen: 'lobby',
    errorMessage: null,
    notification: null,
    showColorPicker: false,
    pendingCardId: null,
    messages: [],
    drawnCard: null,
    canPlayDrawnCard: false,
  }),
}));

export default useGameStore;
