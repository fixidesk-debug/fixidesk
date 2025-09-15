import React, { useState } from 'react';
import ChatInterface from './ChatInterface';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';

interface Message {
  id: string;
  content: string;
  sender: 'agent' | 'customer';
  timestamp: Date;
  status: 'sent' | 'delivered' | 'read';
  attachments?: Array<{
    id: string;
    name: string;
    url: string;
    type: string;
  }>;
}

interface Conversation {
  id: string;
  customer: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
  };
  status: 'open' | 'pending' | 'resolved';
  assignedAgent?: {
    id: string;
    name: string;
    avatar?: string;
  };
  lastActivity: Date;
  unreadCount: number;
  tags: string[];
  priority: 'low' | 'medium' | 'high';
}

const Chat = () => {
  // Mock conversation data
  const [conversation] = useState<Conversation>({
    id: 'conv-1',
    customer: {
      id: 'cust-1',
      name: 'John Doe',
      email: 'john.doe@example.com',
      avatar: undefined
    },
    status: 'open',
    assignedAgent: {
      id: 'agent-1',
      name: 'Sarah Wilson',
      avatar: undefined
    },
    lastActivity: new Date(),
    unreadCount: 2,
    tags: ['billing', 'urgent'],
    priority: 'high'
  });

  // Mock messages data
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'msg-1',
      content: 'Hello, I need help with my billing issue.',
      sender: 'customer',
      timestamp: new Date(Date.now() - 300000),
      status: 'read'
    },
    {
      id: 'msg-2',
      content: 'Hi John! I\'d be happy to help you with your billing concern. Can you please provide more details about the specific issue you\'re experiencing?',
      sender: 'agent',
      timestamp: new Date(Date.now() - 240000),
      status: 'read'
    },
    {
      id: 'msg-3',
      content: 'I was charged twice for my subscription this month.',
      sender: 'customer',
      timestamp: new Date(Date.now() - 180000),
      status: 'read'
    }
  ]);

  const handleSendMessage = (content: string, attachments?: File[]) => {
    const newMessage: Message = {
      id: `msg-${Date.now()}`,
      content,
      sender: 'agent',
      timestamp: new Date(),
      status: 'sent',
      attachments: attachments?.map((file, index) => ({
        id: `att-${Date.now()}-${index}`,
        name: file.name,
        url: URL.createObjectURL(file),
        type: file.type
      }))
    };

    setMessages(prev => [...prev, newMessage]);
  };

  const handleUpdateConversation = (updates: Partial<Conversation>) => {
    console.log('Conversation updated:', updates);
  };

  return (
    <DashboardLayout>
      <div className="h-full">
        <ChatInterface
          conversation={conversation}
          messages={messages}
          onSendMessage={handleSendMessage}
          onUpdateConversation={handleUpdateConversation}
          currentUserId="agent-1"
        />
      </div>
    </DashboardLayout>
  );
};

export default Chat;
