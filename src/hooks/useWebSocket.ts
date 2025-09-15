import { useEffect, useRef, useState } from 'react';
import { websocketService } from '@/lib/api';

interface UseWebSocketOptions {
  onMessage?: (data: any) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Event) => void;
  autoConnect?: boolean;
}

export const useWebSocket = (options: UseWebSocketOptions = {}) => {
  const {
    onMessage,
    onConnect,
    onDisconnect,
    onError,
    autoConnect = true
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const connect = async () => {
    try {
      const ws = await websocketService.connect();
      wsRef.current = ws;
      setIsConnected(true);
      setError(null);
      
      if (onConnect) {
        onConnect();
      }

      // Set up message handler
      if (onMessage) {
        websocketService.onMessage(onMessage);
      }

      // Handle disconnect
      ws.onclose = () => {
        setIsConnected(false);
        if (onDisconnect) {
          onDisconnect();
        }
      };

      // Handle errors
      ws.onerror = (event) => {
        setError('WebSocket connection error');
        if (onError) {
          onError(event);
        }
      };

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection failed');
      setIsConnected(false);
    }
  };

  const disconnect = () => {
    websocketService.disconnect();
    setIsConnected(false);
    wsRef.current = null;
  };

  const sendMessage = (data: any) => {
    if (isConnected) {
      websocketService.send(data);
    } else {
      console.warn('WebSocket not connected. Message not sent:', data);
    }
  };

  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect]);

  return {
    isConnected,
    error,
    connect,
    disconnect,
    sendMessage,
  };
};
