import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

type UseSocketOptions = {
  url?: string;
  channels?: string[];
  tenantId?: string;
  onEvent?: (event: string, payload: any) => void;
};

export function useSocketIO(options: UseSocketOptions = {}) {
  const { url, channels = ['analytics', 'crm', 'performance', 'chat', 'alerts'], tenantId = 'default', onEvent } = options;
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const targetUrl = url || import.meta.env.VITE_WS_URL || 'http://localhost:8085';
    const socket = io(targetUrl, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('subscribe', { channels, tenantId });
    });

    socket.on('disconnect', () => setConnected(false));

    const handlers: Record<string, any> = {
      analytics_update: (data: any) => onEvent?.('analytics_update', data),
      crm_update: (data: any) => onEvent?.('crm_update', data),
      performance_update: (data: any) => onEvent?.('performance_update', data),
      marketing_update: (data: any) => onEvent?.('marketing_update', data),
      chat_update: (data: any) => onEvent?.('chat_update', data),
      alert: (data: any) => onEvent?.('alert', data),
      ai_response: (data: any) => onEvent?.('ai_response', data),
      voice_update: (data: any) => onEvent?.('voice_update', data),
    };

    Object.entries(handlers).forEach(([evt, fn]) => socket.on(evt, fn));

    return () => {
      Object.entries(handlers).forEach(([evt, fn]) => socket.off(evt, fn));
      socket.disconnect();
    };
  }, [url, JSON.stringify(channels), tenantId]);

  const emit = (event: string, payload?: any) => socketRef.current?.emit(event, payload);

  return { connected, emit };
}


