const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');

const roomManager = require('./rooms/roomManager');
const {
  initGame,
  processPlayCard,
  processDrawCard,
  processCallUno,
  processCatchUno,
  processChallengeWD4,
  processPickInitialColor,
  handleDisconnect,
  getStateForPlayer,
} = require('./game/gameEngine');

const app = express();
app.use(cors());
app.use(express.json());

// Serve static files from the React client build directory
app.use(express.static(path.join(__dirname, '../client/dist')));

const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});

const PORT = process.env.PORT || 3001;

app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: Date.now() }));

// Fallback routing: redirect all other requests to React frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

// ─── Helpers ──────────────────────────────────────────────────────────────────
function broadcastGameState(roomCode, room) {
  if (!room || !room.gameState) return;
  room.players.forEach(player => {
    const safeState = getStateForPlayer(room.gameState, player.id);
    io.to(player.id).emit('game_state_update', { gameState: safeState, roomCode });
  });
}

function broadcastLobbyState(roomCode, room) {
  const lobbyState = {
    roomCode,
    hostId: room.hostId,
    status: room.status,
    players: room.players.map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isConnected: p.isConnected,
    })),
    messages: room.messages,
    scores: room.scores || {},
  };
  io.to(roomCode).emit('lobby_update', lobbyState);
}

// ─── Socket Events ────────────────────────────────────────────────────────────
io.on('connection', socket => {
  console.log(`[+] ${socket.id} connected`);

  // ── Create Room ──────────────────────────────────────────────────────────
  socket.on('create_room', ({ playerName, avatar }, callback) => {
    if (!playerName?.trim()) return callback?.({ success: false, error: 'Player name required' });
    playerName = playerName.trim().slice(0, 20);

    const { roomCode } = roomManager.createRoom(socket.id, playerName, avatar);
    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.playerName = playerName;

    const room = roomManager.getRoom(roomCode);
    console.log(`[Room] Created ${roomCode} by ${playerName}`);
    callback?.({ success: true, roomCode, playerId: socket.id });
    broadcastLobbyState(roomCode, room);
  });

  // ── Join Room ────────────────────────────────────────────────────────────
  socket.on('join_room', ({ roomCode, playerName, avatar }, callback) => {
    if (!playerName?.trim() || !roomCode?.trim()) {
      return callback?.({ success: false, error: 'Name and room code required' });
    }
    roomCode = roomCode.toUpperCase().trim();
    playerName = playerName.trim().slice(0, 20);

    const result = roomManager.joinRoom(socket.id, roomCode, playerName, avatar);
    if (!result.success) return callback?.({ success: false, error: result.error });

    socket.join(roomCode);
    socket.data.roomCode = roomCode;
    socket.data.playerName = playerName;

    const room = roomManager.getRoom(roomCode);
    console.log(`[Room] ${playerName} joined ${roomCode}`);
    callback?.({ success: true, roomCode, playerId: socket.id });

    io.to(roomCode).emit('player_joined', { playerName, playersCount: room.players.length });
    broadcastLobbyState(roomCode, room);
  });

  // ── Start Game ───────────────────────────────────────────────────────────
  socket.on('start_game', ({ roomCode }, callback) => {
    const room = roomManager.getRoom(roomCode);
    if (!room) return callback?.({ success: false, error: 'Room not found' });
    if (room.hostId !== socket.id) return callback?.({ success: false, error: 'Only the host can start' });
    if (room.players.length < 2) return callback?.({ success: false, error: 'Need at least 2 players' });
    if (room.status !== 'lobby') return callback?.({ success: false, error: 'Game already started' });

    // Pass existing scores (all 0 for first game)
    const existingScores = room.scores || {};
    const gameState = initGame(room.players, existingScores);
    roomManager.setGameState(roomCode, gameState);

    console.log(`[Game] Started in ${roomCode} with ${room.players.length} players`);
    callback?.({ success: true });
    io.to(roomCode).emit('game_started', { playersCount: room.players.length });
    broadcastGameState(roomCode, room);
  });

  // ── Play Card ────────────────────────────────────────────────────────────
  socket.on('play_card', ({ roomCode, cardId, chosenColor }, callback) => {
    console.log(`[Play Card Request] socket: ${socket.id}, cardId: ${cardId}, room: ${roomCode}, color: ${chosenColor}`);
    const room = roomManager.getRoom(roomCode);
    if (!room?.gameState) {
      console.log(`[Play Card Fail] Room or game state not found for room: ${roomCode}`);
      return callback?.({ success: false, error: 'Game not found' });
    }
    if (room.gameState.status !== 'playing') {
      console.log(`[Play Card Fail] Game status is not playing: ${room.gameState.status}`);
      return callback?.({ success: false, error: 'Game not active' });
    }

    const result = processPlayCard(room.gameState, socket.id, cardId, chosenColor);
    if (!result.success) {
      console.log(`[Play Card Fail] processPlayCard returned error: "${result.error}"`);
      socket.emit('invalid_move', { reason: result.error });
      return callback?.({ success: false, error: result.error });
    }

    console.log(`[Play Card Success] Card ${cardId} played successfully`);

    roomManager.setGameState(roomCode, room.gameState);
    callback?.({ success: true });

    if (result.gameOver) {
      // Save scores to room for next round
      room.scores = room.gameState.scores;
      io.to(roomCode).emit('game_over', {
        winner: room.gameState.winner,
        overallWinner: room.gameState.overallWinner,
        scores: room.gameState.scores,
        players: room.gameState.players.map(p => ({
          id: p.id,
          name: p.name,
          cardCount: p.cardCount,
        })),
      });
    }

    broadcastGameState(roomCode, room);
  });

  // ── Draw Card ────────────────────────────────────────────────────────────
  socket.on('draw_card', ({ roomCode }, callback) => {
    const room = roomManager.getRoom(roomCode);
    if (!room?.gameState) return callback?.({ success: false, error: 'Game not found' });
    if (room.gameState.status !== 'playing') return callback?.({ success: false, error: 'Game not active' });

    const result = processDrawCard(room.gameState, socket.id);
    if (!result.success) {
      socket.emit('invalid_move', { reason: result.error });
      return callback?.({ success: false, error: result.error });
    }

    roomManager.setGameState(roomCode, room.gameState);
    callback?.({ success: true, canPlay: result.canPlay, drawnCard: result.drawnCard });
    broadcastGameState(roomCode, room);
  });

  // ── Challenge Wild Draw Four ──────────────────────────────────────────────
  socket.on('challenge_wd4', ({ roomCode, accept }, callback) => {
    const room = roomManager.getRoom(roomCode);
    if (!room?.gameState) return callback?.({ success: false, error: 'Game not found' });
    if (!room.gameState.pendingWD4Challenge) {
      return callback?.({ success: false, error: 'No Wild Draw Four challenge pending' });
    }

    const doChallenge = !accept; // accept=true means skip challenge
    const result = processChallengeWD4(room.gameState, socket.id, doChallenge);

    if (!result.success) {
      socket.emit('invalid_move', { reason: result.error });
      return callback?.({ success: false, error: result.error });
    }

    roomManager.setGameState(roomCode, room.gameState);
    callback?.({ success: true });

    if (result.challenged) {
      const msg = result.guilty
        ? `⚔️ Challenge successful! ${result.attackerName} was bluffing — they draw 4! ${result.victimName} plays normally.`
        : `🛡️ Challenge failed! ${result.attackerName} played legally — ${result.victimName} draws 6 cards!`;
      io.to(roomCode).emit('wd4_challenge_result', {
        guilty: result.guilty,
        victimName: result.victimName,
        attackerName: result.attackerName,
        message: msg,
      });
    }

    broadcastGameState(roomCode, room);
  });

  // ── Pick Initial Color (first card Wild) ─────────────────────────────────
  socket.on('pick_initial_color', ({ roomCode, color }, callback) => {
    const room = roomManager.getRoom(roomCode);
    if (!room?.gameState) return callback?.({ success: false, error: 'Game not found' });

    const result = processPickInitialColor(room.gameState, socket.id, color);
    if (!result.success) {
      socket.emit('invalid_move', { reason: result.error });
      return callback?.({ success: false, error: result.error });
    }

    roomManager.setGameState(roomCode, room.gameState);
    callback?.({ success: true });
    broadcastGameState(roomCode, room);
  });

  // ── Call UNO ─────────────────────────────────────────────────────────────
  socket.on('call_uno', ({ roomCode }, callback) => {
    const room = roomManager.getRoom(roomCode);
    if (!room?.gameState) return callback?.({ success: false, error: 'Game not found' });

    const result = processCallUno(room.gameState, socket.id);
    if (!result.success) return callback?.({ success: false, error: result.error });

    const player = room.gameState.players.find(p => p.id === socket.id);
    roomManager.setGameState(roomCode, room.gameState);
    callback?.({ success: true });
    io.to(roomCode).emit('uno_called', { playerName: player?.name, playerId: socket.id });
    broadcastGameState(roomCode, room);
  });

  // ── Catch UNO ────────────────────────────────────────────────────────────
  socket.on('catch_uno', ({ roomCode, targetPlayerId }, callback) => {
    const room = roomManager.getRoom(roomCode);
    if (!room?.gameState) return callback?.({ success: false, error: 'Game not found' });

    const result = processCatchUno(room.gameState, socket.id, targetPlayerId);
    if (!result.success) {
      socket.emit('invalid_move', { reason: result.error });
      return callback?.({ success: false, error: result.error });
    }

    roomManager.setGameState(roomCode, room.gameState);
    callback?.({ success: true });
    io.to(roomCode).emit('uno_caught', {
      catcherName: socket.data.playerName,
      targetName: result.targetName,
    });
    broadcastGameState(roomCode, room);
  });

  // ── Chat ─────────────────────────────────────────────────────────────────
  socket.on('send_message', ({ roomCode, message }, callback) => {
    if (!message?.trim()) return;
    const room = roomManager.getRoom(roomCode);
    if (!room) return;
    const msg = roomManager.addMessage(roomCode, socket.data.playerName || 'Unknown', message.trim());
    if (!msg) return;
    io.to(roomCode).emit('new_message', msg);
    callback?.({ success: true });
  });

  // ── Leave Room ───────────────────────────────────────────────────────────
  socket.on('leave_room', ({ roomCode }, callback) => {
    handlePlayerLeave(socket, roomCode);
    callback?.({ success: true });
  });

  // ── Play Again (New Round) ───────────────────────────────────────────────
  socket.on('play_again', ({ roomCode }, callback) => {
    const room = roomManager.getRoom(roomCode);
    if (!room) return callback?.({ success: false, error: 'Room not found' });
    if (room.hostId !== socket.id) return callback?.({ success: false, error: 'Only the host can start a new round' });

    // Check if game has an overall winner already — if so, reset scores
    const hadOverallWinner = room.gameState?.overallWinner;

    room.status = 'lobby';
    room.players.forEach(p => {
      p.hand = [];
      p.cardCount = 0;
      p.calledUno = false;
      p.isProtected = false;
    });

    // If there was an overall winner, reset all scores
    if (hadOverallWinner) {
      room.scores = {};
    }

    room.gameState = null;

    callback?.({ success: true });
    broadcastLobbyState(roomCode, room);
  });

  // ── Disconnect ───────────────────────────────────────────────────────────
  socket.on('disconnect', reason => {
    const roomCode = socket.data.roomCode;
    if (roomCode) handlePlayerLeave(socket, roomCode, true);
    console.log(`[-] ${socket.id} disconnected (${reason})`);
  });

  // ─── Internal: Handle player leaving ────────────────────────────────────
  function handlePlayerLeave(socket, roomCode, isDisconnect = false) {
    const room = roomManager.getRoom(roomCode);
    if (!room) return;

    const player = room.players.find(p => p.id === socket.id);
    const playerName = player?.name || socket.data.playerName || 'Unknown';

    if (room.status === 'playing' && room.gameState) {
      roomManager.markDisconnected(socket.id, roomCode);
      handleDisconnect(room.gameState, socket.id);
      roomManager.setGameState(roomCode, room.gameState);

      io.to(roomCode).emit('player_disconnected', { playerName });

      if (room.gameState.status === 'finished') {
        room.scores = room.gameState.scores;
        io.to(roomCode).emit('game_over', {
          winner: room.gameState.winner,
          overallWinner: room.gameState.overallWinner,
          scores: room.gameState.scores,
          players: room.gameState.players.map(p => ({ id: p.id, name: p.name, cardCount: p.cardCount })),
        });
      }
      broadcastGameState(roomCode, room);
    } else {
      const result = roomManager.removePlayer(socket.id, roomCode);
      if (!result || result.shouldDeleteRoom) {
        io.to(roomCode).emit('room_closed');
        return;
      }
      socket.leave(roomCode);
      io.to(roomCode).emit('player_left', { playerName });
      broadcastLobbyState(roomCode, result.room);
    }
  }
});

httpServer.listen(PORT, () => {
  console.log(`\n🎴 Navi-Uno Server running on http://localhost:${PORT}\n`);
});
