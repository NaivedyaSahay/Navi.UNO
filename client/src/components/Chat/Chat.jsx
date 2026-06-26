import React, { useState, useRef, useEffect } from 'react';
import socket from '../../socket';
import useGameStore from '../../store/gameStore';
import './Chat.css';

export default function Chat({ roomCode, playerName, messages = [], collapsed, onToggle }) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (!collapsed) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, collapsed]);

  const sendMessage = () => {
    const trimmed = input.trim();
    if (!trimmed || !roomCode) return;
    socket.emit('send_message', { roomCode, message: trimmed });
    setInput('');
  };

  const handleKey = (e) => {
    if (e.key === 'Enter') sendMessage();
  };

  const formatTime = (ts) => {
    return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className={`chat-panel glass-card ${collapsed ? 'collapsed' : ''}`}>
      <div className="chat-header" onClick={onToggle}>
        <div className="chat-title">
          <span>💬</span>
          <span>Chat</span>
          {messages.length > 0 && <div className="chat-badge">{messages.length}</div>}
        </div>
        <button className="chat-toggle-btn">{collapsed ? '▲' : '▼'}</button>
      </div>

      {!collapsed && (
        <>
          <div className="chat-messages">
            {messages.length === 0 && (
              <div className="chat-empty">No messages yet. Say hi! 👋</div>
            )}
            {messages.map(msg => (
              <div key={msg.id} className={`chat-message ${msg.playerName === playerName ? 'own' : ''}`}>
                <div className="message-header">
                  <span className="message-name">{msg.playerName}</span>
                  <span className="message-time">{formatTime(msg.timestamp)}</span>
                </div>
                <div className="message-bubble">{msg.message}</div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="chat-input-row">
            <input
              className="input chat-input"
              placeholder="Type a message..."
              value={input}
              onChange={e => setInput(e.target.value.slice(0, 200))}
              onKeyDown={handleKey}
              maxLength={200}
            />
            <button className="btn btn-primary chat-send-btn" onClick={sendMessage}>
              ➤
            </button>
          </div>
        </>
      )}
    </div>
  );
}
