import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Phone, PhoneCall, PhoneOff, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { api } from '@/lib/api';

interface VoiceCallProps {
  customerId?: string;
  onCallEnd?: (callSid: string, duration: number) => void;
}

export function VoiceCall({ customerId, onCallEnd }: VoiceCallProps) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [isDialing, setIsDialing] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [callSid, setCallSid] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [twilioConfigured, setTwilioConfigured] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Check if Twilio is configured
    checkTwilioStatus();
  }, []);

  useEffect(() => {
    if (isConnected) {
      intervalRef.current = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isConnected]);

  const checkTwilioStatus = async () => {
    try {
      const response = await api.get('/analytics');
      setTwilioConfigured(response.data?.twilioConfigured || false);
    } catch (error) {
      console.error('Error checking Twilio status:', error);
    }
  };

  const makeCall = async () => {
    if (!phoneNumber.trim()) return;

    setIsDialing(true);
    try {
      const response = await api.post('/twilio/call', {
        to: phoneNumber,
        message: `Hello! This is FixiDesk calling regarding your support request. Our AI assistant will help you shortly.`
      });

      if (response.data.success) {
        setCallSid(response.data.callSid);
        setIsConnected(true);
        setCallDuration(0);
      }
    } catch (error) {
      console.error('Error making call:', error);
      alert('Failed to make call. Please check your Twilio configuration.');
    } finally {
      setIsDialing(false);
    }
  };

  const endCall = () => {
    setIsConnected(false);
    setCallDuration(0);
    
    if (callSid && onCallEnd) {
      onCallEnd(callSid, callDuration);
    }
    
    setCallSid(null);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    // In a real implementation, this would mute the microphone
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!twilioConfigured) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5" />
            Voice Calling
            <Badge variant="secondary">Not Configured</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Phone className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="mb-2">Twilio voice calling is not configured</p>
            <p className="text-sm">Please set your Twilio credentials in environment variables:</p>
            <div className="mt-4 text-xs font-mono bg-muted p-3 rounded">
              TWILIO_ACCOUNT_SID=your_account_sid<br/>
              TWILIO_AUTH_TOKEN=your_auth_token<br/>
              TWILIO_PHONE_NUMBER=your_twilio_number
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Phone className="h-5 w-5" />
          Voice Calling
          <Badge variant={isConnected ? "default" : "secondary"}>
            {isConnected ? "Connected" : "Ready"}
          </Badge>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {!isConnected ? (
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Phone Number</label>
              <Input
                type="tel"
                placeholder="+1234567890"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                disabled={isDialing}
              />
            </div>
            
            <Button 
              onClick={makeCall}
              disabled={isDialing || !phoneNumber.trim()}
              className="w-full"
            >
              {isDialing ? (
                <>
                  <PhoneCall className="h-4 w-4 mr-2 animate-pulse" />
                  Dialing...
                </>
              ) : (
                <>
                  <Phone className="h-4 w-4 mr-2" />
                  Make Call
                </>
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center">
              <div className="text-2xl font-mono font-bold text-primary">
                {formatDuration(callDuration)}
              </div>
              <p className="text-sm text-muted-foreground">Call in progress</p>
              <p className="text-xs text-muted-foreground mt-1">
                To: {phoneNumber}
              </p>
            </div>
            
            <div className="flex justify-center gap-4">
              <Button
                variant={isMuted ? "destructive" : "outline"}
                size="icon"
                onClick={toggleMute}
              >
                {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              
              <Button
                variant="outline"
                size="icon"
                disabled
              >
                <Volume2 className="h-4 w-4" />
              </Button>
              
              <Button
                variant="destructive"
                size="icon"
                onClick={endCall}
              >
                <PhoneOff className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="text-center">
              <p className="text-xs text-muted-foreground">
                AI assistant is handling this call automatically
              </p>
            </div>
          </div>
        )}
        
        <div className="border-t pt-4">
          <h4 className="text-sm font-medium mb-2">Call Features</h4>
          <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <div>✓ AI Voice Assistant</div>
            <div>✓ Speech Recognition</div>
            <div>✓ Auto Transcription</div>
            <div>✓ CRM Integration</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
