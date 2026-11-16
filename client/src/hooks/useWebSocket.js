import { useState, useEffect, useRef } from 'react';

export function useWebSocket({ onNewItem, onDeleteItem, onPeerCountChange }) {
  const [isConnected, setIsConnected] = useState(false);
  const [peerCount, setPeerCount] = useState(1);
  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);

  useEffect(() => {
    function connect() {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'item:created' && onNewItem) {
            onNewItem(data.payload);
          } else if (data.event === 'item:deleted' && onDeleteItem) {
            onDeleteItem(data.payload.id);
          } else if (data.event === 'peers:count' && onPeerCountChange) {
            setPeerCount(data.payload.count);
            onPeerCountChange(data.payload.count);
          }
        } catch (err) {
          console.error('WS parse error:', err);
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        // Exponential reconnect attempt
        reconnectTimeoutRef.current = setTimeout(connect, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  return { isConnected, peerCount };
}
