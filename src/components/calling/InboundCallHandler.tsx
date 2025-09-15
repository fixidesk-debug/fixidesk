import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Phone, PhoneCall, PhoneOff, User, Clock, MessageSquare } from 'lucide-react';

interface InboundCallHandlerProps {
  tenantId: string;
  onCallAccept?: (callData: any) => void;
  onCallReject?: (callData: any) => void;
}

interface IncomingCall {
  id: string;
  phoneNumber: string;
  customerId?: string;
  customerName?: string;
  customerAvatar?: string;
  callTime: string;
  isAIHandled: boolean;
}

const InboundCallHandler: React.FC<InboundCallHandlerProps> = ({
  tenantId,
  onCallAccept,
  onCallReject
}) => {
  const [incomingCall, setIncomingCall] = useState<IncomingCall | null>(null);
  const [isRinging, setIsRinging] = useState(false);

  useEffect(() => {
    // Listen for incoming calls via WebSocket or polling
    const handleIncomingCall = (callData: IncomingCall) => {
      setIncomingCall(callData);
      setIsRinging(true);
    };

    // Simulate incoming call for demo
    const simulateCall = () => {
      handleIncomingCall({
        id: 'call_' + Date.now(),
        phoneNumber: '+1234567890',
        customerId: 'cust_123',
        customerName: 'John Doe',
        callTime: new Date().toISOString(),
        isAIHandled: false
      });
    };

    // Auto-simulate call after 5 seconds for demo
    const timer = setTimeout(simulateCall, 5000);

    return () => clearTimeout(timer);
  }, []);

  const acceptCall = () => {
    if (!incomingCall) return;
    
    setIsRinging(false);
    onCallAccept?.(incomingCall);
    setIncomingCall(null);
  };

  const rejectCall = () => {
    if (!incomingCall) return;
    
    setIsRinging(false);
    onCallReject?.(incomingCall);
    setIncomingCall(null);
  };

  const transferToAI = async () => {
    if (!incomingCall) return;
    
    try {
      await fetch('/api/voice/transfer-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callId: incomingCall.id,
          tenantId
        })
      });
      
      setIncomingCall({ ...incomingCall, isAIHandled: true });
    } catch (error) {
      console.error('Failed to transfer to AI:', error);
    }
  };

  if (!incomingCall) {
    return (
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5" />
            Incoming Calls
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center text-gray-500 py-8">
            Waiting for incoming calls...
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`w-full max-w-md ${isRinging ? 'animate-pulse border-green-500' : ''}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PhoneCall className="h-5 w-5 text-green-500" />
          Incoming Call
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center space-x-3">
          <Avatar className="h-12 w-12">
            <AvatarImage src={incomingCall.customerAvatar} />
            <AvatarFallback>
              <User className="h-6 w-6" />
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="font-semibold">
              {incomingCall.customerName || 'Unknown Caller'}
            </div>
            <div className="text-sm text-gray-500">
              {incomingCall.phoneNumber}
            </div>
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <Clock className="h-3 w-3" />
              {new Date(incomingCall.callTime).toLocaleTimeString()}
            </div>
          </div>
        </div>

        {incomingCall.isAIHandled ? (
          <div className="text-center">
            <Badge variant="secondary" className="mb-3">
              <MessageSquare className="h-3 w-3 mr-1" />
              AI Handling Call
            </Badge>
            <div className="text-sm text-gray-600">
              AI assistant is currently handling this call
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button
              variant="destructive"
              className="flex-1"
              onClick={rejectCall}
            >
              <PhoneOff className="h-4 w-4 mr-2" />
              Decline
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={transferToAI}
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              AI Handle
            </Button>
            <Button
              variant="default"
              className="flex-1 bg-green-600 hover:bg-green-700"
              onClick={acceptCall}
            >
              <Phone className="h-4 w-4 mr-2" />
              Accept
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default InboundCallHandler;
