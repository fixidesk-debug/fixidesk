import { io, Socket } from 'socket.io-client';

export interface WebSocketMessage {
  type: string;
  data: any;
  timestamp: number;
}

export interface ServiceUpdate {
  service: 'chatwoot' | 'espocrm' | 'mautic';
  type: 'create' | 'update' | 'delete' | 'sync';
  entity: string;
  data: any;
}

class WebSocketService {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();

  constructor() {
    this.connect();
  }

  private connect() {
    try {
      this.socket = io('ws://localhost:8085', {
        transports: ['websocket'],
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: this.reconnectDelay,
      });

      this.setupEventHandlers();
    } catch (error) {
      console.error('Failed to connect to WebSocket server:', error);
      this.scheduleReconnect();
    }
  }

  private setupEventHandlers() {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      console.log('Connected to WebSocket server');
      this.reconnectAttempts = 0;
      
      // Subscribe to service updates
      this.socket?.emit('subscribe', {
        channels: ['services', 'analytics', 'notifications']
      });
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Disconnected from WebSocket server:', reason);
      if (reason === 'io server disconnect') {
        // Server initiated disconnect, reconnect manually
        this.scheduleReconnect();
      }
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
      this.scheduleReconnect();
    });

    // Handle service updates
    this.socket.on('service_update', (data: ServiceUpdate) => {
      this.notifyListeners('service_update', data);
    });

    // Handle analytics updates
    this.socket.on('analytics_update', (data: any) => {
      this.notifyListeners('analytics_update', data);
    });

    // Handle real-time notifications
    this.socket.on('notification', (data: any) => {
      this.notifyListeners('notification', data);
    });

    // Handle dashboard data updates
    this.socket.on('dashboard_update', (data: any) => {
      this.notifyListeners('dashboard_update', data);
    });

    // Handle sync status updates
    this.socket.on('sync_status', (data: any) => {
      this.notifyListeners('sync_status', data);
    });
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      
      setTimeout(() => {
        console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
        this.connect();
      }, delay);
    } else {
      console.error('Max reconnection attempts reached');
    }
  }

  private notifyListeners(event: string, data: any) {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in WebSocket listener:', error);
        }
      });
    }
  }

  // Public methods
  public subscribe(event: string, callback: (data: any) => void): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    
    this.listeners.get(event)!.add(callback);
    
    // Return unsubscribe function
    return () => {
      const eventListeners = this.listeners.get(event);
      if (eventListeners) {
        eventListeners.delete(callback);
        if (eventListeners.size === 0) {
          this.listeners.delete(event);
        }
      }
    };
  }

  public emit(event: string, data: any) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    } else {
      console.warn('WebSocket not connected, cannot emit event:', event);
    }
  }

  public triggerSync(service: 'chatwoot' | 'espocrm' | 'mautic') {
    this.emit('trigger_sync', { service });
  }

  public requestDashboardData() {
    this.emit('request_dashboard_data', {});
  }

  public isConnected(): boolean {
    return this.socket?.connected || false;
  }

  public getConnectionStatus(): string {
    if (!this.socket) return 'disconnected';
    return this.socket.connected ? 'connected' : 'disconnected';
  }

  public disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.listeners.clear();
  }

  // Service-specific methods
  public subscribeToServiceUpdates(callback: (update: ServiceUpdate) => void): () => void {
    return this.subscribe('service_update', callback);
  }

  public subscribeToAnalytics(callback: (data: any) => void): () => void {
    return this.subscribe('analytics_update', callback);
  }

  public subscribeToNotifications(callback: (notification: any) => void): () => void {
    return this.subscribe('notification', callback);
  }

  public subscribeToDashboard(callback: (data: any) => void): () => void {
    return this.subscribe('dashboard_update', callback);
  }

  public subscribeToSyncStatus(callback: (status: any) => void): () => void {
    return this.subscribe('sync_status', callback);
  }
}

// Create singleton instance
const webSocketService = new WebSocketService();

export default webSocketService;

// React hook for easy integration
export const useWebSocket = () => {
  return {
    subscribe: webSocketService.subscribe.bind(webSocketService),
    emit: webSocketService.emit.bind(webSocketService),
    triggerSync: webSocketService.triggerSync.bind(webSocketService),
    requestDashboardData: webSocketService.requestDashboardData.bind(webSocketService),
    isConnected: webSocketService.isConnected.bind(webSocketService),
    getConnectionStatus: webSocketService.getConnectionStatus.bind(webSocketService),
    subscribeToServiceUpdates: webSocketService.subscribeToServiceUpdates.bind(webSocketService),
    subscribeToAnalytics: webSocketService.subscribeToAnalytics.bind(webSocketService),
    subscribeToNotifications: webSocketService.subscribeToNotifications.bind(webSocketService),
    subscribeToDashboard: webSocketService.subscribeToDashboard.bind(webSocketService),
    subscribeToSyncStatus: webSocketService.subscribeToSyncStatus.bind(webSocketService),
  };
};
