# 🎴 Navi-Uno — Online Multiplayer UNO

A fully-featured real-time multiplayer UNO card game built with **React**, **Node.js**, **Express**, and **Socket.io**.

## Features

- ✅ Real-time multiplayer (up to 10 players per room)
- ✅ Private rooms with 6-character codes
- ✅ Full standard UNO deck (108 cards)
- ✅ All card effects: Skip, Reverse, Draw Two, Wild, Wild Draw Four
- ✅ UNO call & penalty catch system
- ✅ In-game text chat
- ✅ Graceful disconnect handling
- ✅ Auto-reshuffle when draw pile empties
- ✅ Color picker for Wild cards
- ✅ Turn direction indicator
- ✅ Beautiful dark-themed UI with animations

## Project Structure

```
Navi-Uno/
├── server/          # Node.js + Express + Socket.io backend
│   ├── index.js
│   ├── game/
│   │   ├── deck.js
│   │   ├── gameEngine.js
│   │   └── validator.js
│   └── rooms/
│       └── roomManager.js
└── client/          # React + Vite frontend
    └── src/
        ├── components/
        │   ├── Lobby/
        │   ├── GameBoard/
        │   ├── Card/
        │   ├── PlayerHand/
        │   ├── OpponentSeat/
        │   ├── ColorPicker/
        │   └── Chat/
        ├── hooks/
        ├── store/
        └── socket.js
```

## Getting Started

### 1. Start the Server

```bash
cd server
npm install
npm run dev    # Runs on http://localhost:3001
```

### 2. Start the Client

```bash
cd client
npm install
npm run dev    # Runs on http://localhost:5173
```

### 3. Play!

1. Open [http://localhost:5173](http://localhost:5173) in your browser
2. Enter your name and create a room (or join with a code)
3. Share the 6-character room code with friends
4. Host clicks **Start Game** (min 2 players)

## How to Play

| Action | How |
|--------|-----|
| Play a card | Click any highlighted (glowing) card in your hand |
| Draw a card | Click the **Draw Card** button or the draw pile |
| Call UNO | Click the **UNO!** button when you have 2 cards (before playing your second-to-last) |
| Catch UNO | Click **Catch!** above an opponent who forgot to call UNO |
| Wild card | Click a Wild/Wild+4 card → choose a color from the popup |

## Socket Events

| Client → Server | Description |
|---|---|
| `create_room` | Create a new room |
| `join_room` | Join an existing room |
| `start_game` | Host starts the game |
| `play_card` | Play a card |
| `draw_card` | Draw from pile |
| `call_uno` | Call UNO |
| `catch_uno` | Catch an opponent |
| `send_message` | Chat message |
| `leave_room` | Leave the room |
| `play_again` | Host restarts game |
