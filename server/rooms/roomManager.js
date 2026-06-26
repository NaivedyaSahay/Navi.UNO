const { v4: uuidv4 } = require('uuid');

// In-memory store: roomCode -> { gameState, hostId, messages }
const rooms = new Map();

/**
 * Generates a unique 6-character room code.
 */
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (rooms.has(code));
  return code;
}

/**
 * Creates a new room with the host player.
 * @returns {{ roomCode: string, playerId: string }}
 */
function createRoom(socketId, playerName, avatar) {
  const roomCode = generateRoomCode();
  const playerId = socketId;

  rooms.set(roomCode, {
    roomCode,
    hostId: socketId,
    status: 'lobby',
    players: [
      {
        id: playerId,
        name: playerName,
        avatar: avatar || Math.ceil(Math.random() * 8),
        isConnected: true,
        hand: [],
        cardCount: 0,
        calledUno: false,
        isProtected: false,
      },
    ],
    gameState: null,
    messages: [],
    createdAt: Date.now(),
  });

  return { roomCode, playerId };
}

/**
 * Joins an existing room.
 * @returns {{ success: boolean, error?: string, room?: Object }}
 */
function joinRoom(socketId, roomCode, playerName, avatar) {
  const room = rooms.get(roomCode);
  if (!room) return { success: false, error: 'Room not found' };
  if (room.status !== 'lobby') return { success: false, error: 'Game already in progress' };
  if (room.players.length >= 10) return { success: false, error: 'Room is full (max 10 players)' };

  const nameTaken = room.players.some(p => p.name.toLowerCase() === playerName.toLowerCase());
  if (nameTaken) return { success: false, error: 'Name already taken in this room' };

  room.players.push({
    id: socketId,
    name: playerName,
    avatar: avatar || Math.ceil(Math.random() * 8),
    isConnected: true,
    hand: [],
    cardCount: 0,
    calledUno: false,
    isProtected: false,
  });

  return { success: true, room };
}

/**
 * Removes a player from a room (disconnect or leave).
 * @returns {{ room: Object, wasHost: boolean, shouldDeleteRoom: boolean }}
 */
function removePlayer(socketId, roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return null;

  const wasHost = room.hostId === socketId;
  room.players = room.players.filter(p => p.id !== socketId);

  if (room.players.length === 0) {
    rooms.delete(roomCode);
    return { room: null, wasHost, shouldDeleteRoom: true };
  }

  // Transfer host if needed
  if (wasHost && room.players.length > 0) {
    room.hostId = room.players[0].id;
  }

  return { room, wasHost, shouldDeleteRoom: false };
}

/**
 * Marks a player as disconnected (during active game, keep their seat).
 */
function markDisconnected(socketId, roomCode) {
  const room = rooms.get(roomCode);
  if (!room) return null;

  const player = room.players.find(p => p.id === socketId);
  if (player) {
    player.isConnected = false;
    if (room.gameState) {
      const gsPlayer = room.gameState.players.find(p => p.id === socketId);
      if (gsPlayer) gsPlayer.isConnected = false;
    }
  }

  return room;
}

/**
 * Gets a room by code.
 */
function getRoom(roomCode) {
  return rooms.get(roomCode) || null;
}

/**
 * Finds which room a socket is in.
 */
function findRoomBySocketId(socketId) {
  for (const [code, room] of rooms.entries()) {
    if (room.players.some(p => p.id === socketId)) {
      return { roomCode: code, room };
    }
  }
  return null;
}

/**
 * Adds a chat message to the room.
 */
function addMessage(roomCode, playerName, message) {
  const room = rooms.get(roomCode);
  if (!room) return null;

  const msg = {
    id: uuidv4(),
    playerName,
    message: message.slice(0, 200), // max 200 chars
    timestamp: Date.now(),
  };
  room.messages.push(msg);
  // Keep last 100 messages
  if (room.messages.length > 100) room.messages.shift();
  return msg;
}

/**
 * Sets the game state for a room.
 */
function setGameState(roomCode, gameState) {
  const room = rooms.get(roomCode);
  if (!room) return;
  room.gameState = gameState;
  room.status = gameState.status;
}

module.exports = {
  createRoom,
  joinRoom,
  removePlayer,
  markDisconnected,
  getRoom,
  findRoomBySocketId,
  addMessage,
  setGameState,
};
