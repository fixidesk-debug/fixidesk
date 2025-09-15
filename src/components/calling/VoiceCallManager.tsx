import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Phone, PhoneCall, PhoneOff, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';

interface VoiceCallManagerProps {
  tenantId: string;
  customerId?: string;
  onCallEnd?: (callData: any) => void;
}

const VoiceCallManager: React.FC<VoiceCallManagerProps> = ({ 
  tenantId, 
  customerId, 
  onCallEnd 
}) => {
  const [isCallActive, setIsCallActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [callDuration, setCallDuration] = useState(0);
  const [callStatus, setCallStatus] = useState<'idle' | 'dialing' | 'ringing' | 'connected' | 'ended'>('idle');
  const [isRecording, setIsRecording] = useState(false);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const callTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isCallActive && callStatus === 'connected') {
      callTimerRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
    }

    return () => {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
    };
  }, [isCallActive, callStatus]);

  const startOutboundCall = async () => {
    if (!phoneNumber.trim()) return;
    
    setCallStatus('dialing');
    setIsCallActive(true);
    
    try {
      const response = await fetch('/api/voice/outbound', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          phoneNumber,
          customerId
        })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setCallStatus('ringing');
        setTimeout(() => setCallStatus('connected'), 2000);
      }
    } catch (error) {
      console.error('Call failed:', error);
      endCall();
    }
  };

  const endCall = () => {
    setIsCallActive(false);
    setCallStatus('ended');
    setCallDuration(0);
    
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
    
    onCallEnd?.({
      duration: callDuration,
      phoneNumber,
      customerId,
      tenantId
    });
    
    setTimeout(() => setCallStatus('idle'), 2000);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Phone className="h-5 w-5" />
          Voice Call
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!isCallActive ? (
          <div className="space-y-3">
            <Input
              placeholder="Enter phone number"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
            <Button 
              onClick={startOutboundCall}
              className="w-full"
              disabled={!phoneNumber.trim()}
            >
              <PhoneCall className="h-4 w-4 mr-2" />
              Start Call
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center">
              <Badge variant={callStatus === 'connected' ? 'default' : 'secondary'}>
                {callStatus.toUpperCase()}
              </Badge>
              <div className="text-2xl font-mono mt-2">
                {formatDuration(callDuration)}
              </div>
              <div className="text-sm text-gray-500">
                {phoneNumber}
              </div>
            </div>
            
            <div className="flex justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleMute}
              >
                {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              
              <Button
                variant="destructive"
                size="sm"
                onClick={endCall}
              >
                <PhoneOff className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default VoiceCallManager;
