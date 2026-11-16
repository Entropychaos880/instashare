const connectedSockets = new Set();

export function setupWebSocket(fastify) {
  fastify.get('/ws', { websocket: true }, (socket, req) => {
    connectedSockets.add(socket);
    broadcastPeerCount();

    socket.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'ping') {
          socket.send(JSON.stringify({ type: 'pong' }));
        }
      } catch (e) {
        // Ignore malformed messages
      }
    });

    socket.on('close', () => {
      connectedSockets.delete(socket);
      broadcastPeerCount();
    });

    socket.on('error', () => {
      connectedSockets.delete(socket);
      broadcastPeerCount();
    });
  });
}

export function broadcast(event, payload) {
  const message = JSON.stringify({ event, payload });
  for (const socket of connectedSockets) {
    if (socket.readyState === 1) { // 1 = OPEN
      socket.send(message);
    }
  }
}

export function broadcastPeerCount() {
  broadcast('peers:count', { count: connectedSockets.size });
}
