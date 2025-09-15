import { io, Socket } from 'socket.io-client';
import { useState, useEffect } from 'react';

export interface AnalyticsUpdate {
  type: 'metrics' | 'crm' | 'performance' | 'alerts';
  data: any;
  timestamp: number;
}

export interface WebSocketCallbacks {
  onAnalyticsUpdate?: (update: AnalyticsUpdate) => void;
  onCRMUpdate?: (data: any) => void;
  onPerformanceUpdate?: (data: any) => void;
  onConnect?: () => void;
  onDisconnect?: () => void;
  onError?: (error: Error) => void;
}

class WebSocketService {
  private socket: Socket | null = null;
  private callbacks: WebSocketCallbacks = {};
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;

  constructor() {
    this.connect();
  }

  private connect() {
    try {
      // Connect to AI orchestrator WebSocket server
      this.socket = io('ws://localhost:8085', {
        transports: ['websocket'],
        timeout: 5000,
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: this.reconnectDelay,
      });

      this.setupEventListeners();
    } catch (error) {
      console.error('WebSocket connection error:', error);
      this.callbacks.onError?.(error as Error);
    }
  }

  private setupEventListeners() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
      this.callbacks.onConnect?.();
      
      // Subscribe to analytics updates
      this.socket?.emit('subscribe', {
        channels: ['analytics', 'crm', 'performance', 'alerts'],
        tenantId: 'default' // TODO: Get from auth context
      });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('WebSocket disconnected:', reason);
      this.callbacks.onDisconnect?.();
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      this.callbacks.onError?.(error);
      
      this.reconnectAttempts++;
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        console.error('Max reconnection attempts reached');
      }
    });

    // Analytics data updates
    this.socket.on('analytics_update', (data: AnalyticsUpdate) => {
      console.log('Analytics update received:', data);
      this.callbacks.onAnalyticsUpdate?.(data);
    });

    // CRM data updates
    this.socket.on('crm_update', (data: any) => {
      console.log('CRM update received:', data);
      this.callbacks.onCRMUpdate?.(data);
    });

    // Performance metrics updates
    this.socket.on('performance_update', (data: any) => {
      console.log('Performance update received:', data);
      this.callbacks.onPerformanceUpdate?.(data);
    });

    // Real-time alerts
    this.socket.on('alert', (alert: any) => {
      console.log('Alert received:', alert);
      // Handle alerts (could trigger notifications)
    });
  }

  public setCallbacks(callbacks: WebSocketCallbacks) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  public subscribe(channels: string[], tenantId: string = 'default') {
    if (this.socket?.connected) {
      this.socket.emit('subscribe', { channels, tenantId });
    }
  }

  public unsubscribe(channels: string[], tenantId: string = 'default') {
    if (this.socket?.connected) {
      this.socket.emit('unsubscribe', { channels, tenantId });
    }
  }

  public requestUpdate(type: 'analytics' | 'crm' | 'performance') {
    if (this.socket?.connected) {
      this.socket.emit('request_update', { type, tenantId: 'default' });
    }
  }

  getConnectionStatus(): boolean {
    return this.socket?.connected || false;
  }

  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  public disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  reconnect(): void {
    this.disconnect();
    this.reconnectAttempts = 0;
    setTimeout(() => this.connect(), 1000);
  }
}

// Singleton instance
export const websocketService = new WebSocketService();

// Hook for React components
export const useWebSocketData = () => {
  const [data, setData] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socket = websocketService.getSocket();
    if (!socket) return;

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);
    const handleDataUpdate = (newData: any) => setData(newData);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('analytics_update', handleDataUpdate);
    socket.on('crm_update', handleDataUpdate);
    socket.on('marketing_update', handleDataUpdate);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('analytics_update', handleDataUpdate);
      socket.off('crm_update', handleDataUpdate);
      socket.off('marketing_update', handleDataUpdate);
    };
  }, []);

  return { data, isConnected };
};

export const useMarketingWebSocket = (onDataUpdate?: (data: any) => void) => {
  const [marketingData, setMarketingData] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socket = websocketService.getSocket();
    if (!socket) return;

    const handleConnect = () => {
      setIsConnected(true);
      // Subscribe to marketing channels
      socket.emit('subscribe', {
        channels: ['marketing', 'analytics'],
        tenantId: 'default'
      });
    };

    const handleDisconnect = () => setIsConnected(false);
    
    const handleMarketingUpdate = (data: any) => {
      setMarketingData(data);
      if (onDataUpdate) {
        onDataUpdate(data);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('marketing_update', handleMarketingUpdate);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('marketing_update', handleMarketingUpdate);
    };
  }, [onDataUpdate]);

  return { marketingData, isConnected };
};

export const useChatWebSocket = (onDataUpdate?: (data: any) => void) => {
  const [chatData, setChatData] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socket = websocketService.getSocket();
    if (!socket) return;

    const handleConnect = () => {
      setIsConnected(true);
      // Subscribe to chat channels
      socket.emit('subscribe', {
        channels: ['chat', 'analytics'],
        tenantId: 'default'
      });
    };

    const handleDisconnect = () => setIsConnected(false);
    
    const handleChatUpdate = (data: any) => {
      setChatData(data);
      if (onDataUpdate) {
        onDataUpdate(data);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('chat_update', handleChatUpdate);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('chat_update', handleChatUpdate);
    };
  }, [onDataUpdate]);

  return { chatData, isConnected };
};

export const useWebSocket = (callbacks: WebSocketCallbacks) => {
  const connect = () => {
    websocketService.setCallbacks(callbacks);
  };

  const disconnect = () => {
    websocketService.disconnect();
  };

  const requestUpdate = (type: 'analytics' | 'crm' | 'performance') => {
    websocketService.requestUpdate(type);
  };

  const isConnected = () => {
    return websocketService.isConnected();
  };

  return {
    connect,
    disconnect,
    requestUpdate,
    isConnected,
    subscribe: websocketService.subscribe.bind(websocketService),
    unsubscribe: websocketService.unsubscribe.bind(websocketService),
  };
};
