import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { api, ticketsApi } from "@/lib/api";
import { VoiceCall } from "@/components/calling/VoiceCall";

interface HealthResponse {
  ok: boolean;
  service?: string;
  time?: string;
}

interface UpstreamsResponse {
  orchestrator: { url: string; ok: boolean };
  activepieces: { url: string; ok: boolean };
  redis: { url: string; ok: boolean };
}

export default function Diagnostics() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [upstreams, setUpstreams] = useState<UpstreamsResponse | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<string>("");

  const load = async () => {
    try {
      const [h, u] = await Promise.all([
        api.get<HealthResponse>("/health"),
        api.get<UpstreamsResponse>("/upstreams"),
      ]);
      setHealth(h.data);
      setUpstreams(u.data);
    } catch (e) {
      // Keep page usable even if one endpoint fails
    }
  };

  useEffect(() => {
    load();
  }, []);

  const seedCategories = async () => {
    setSeeding(true);
    setSeedResult("");
    try {
      await api.post("/ticket-categories/seed", {});
      setSeedResult("Seeded default categories successfully.");
    } catch (e) {
      setSeedResult("Failed to seed categories. Check server logs.");
    } finally {
      setSeeding(false);
    }
  };

  const Status = ({ ok }: { ok?: boolean }) => (
    <span className={`text-sm font-medium ${ok ? "text-green-600" : "text-red-600"}`}>
      {ok ? "OK" : "Fail"}
    </span>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Diagnostics</h1>
        <p className="text-muted-foreground">Check API health and upstream connectivity. Seed ticket categories for your org.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>API Health</CardTitle>
            <CardDescription>/api/health</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>Status</div>
                <Status ok={health?.ok} />
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div>Service</div>
                <div>{health?.service || "-"}</div>
              </div>
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div>Time</div>
                <div>{health?.time || "-"}</div>
              </div>
              <Button variant="outline" className="mt-3" onClick={load}>Refresh</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upstreams</CardTitle>
            <CardDescription>/api/upstreams</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div>Orchestrator</div>
                <Status ok={upstreams?.orchestrator?.ok} />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="truncate">{upstreams?.orchestrator?.url || "-"}</div>
              </div>
              <div className="flex items-center justify-between pt-2">
                <div>Activepieces</div>
                <Status ok={upstreams?.activepieces?.ok} />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="truncate">{upstreams?.activepieces?.url || "-"}</div>
              </div>
              <div className="flex items-center justify-between pt-2">
                <div>Redis</div>
                <Status ok={upstreams?.redis?.ok} />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="truncate">{upstreams?.redis?.url || "-"}</div>
              </div>
              <Button variant="outline" className="mt-3" onClick={load}>Refresh</Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Seed Ticket Categories</CardTitle>
            <CardDescription>POST /api/ticket-categories/seed</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Button disabled={seeding} onClick={seedCategories}>
                {seeding ? "Seeding..." : "Seed Default Categories"}
              </Button>
              {seedResult && (
                <div className="text-sm text-muted-foreground">{seedResult}</div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Twilio Voice Calling */}
        <Card>
          <CardHeader>
            <CardTitle>Twilio Voice Integration</CardTitle>
            <CardDescription>Test voice calling with AI assistant</CardDescription>
          </CardHeader>
          <CardContent>
            <VoiceCall 
              customerId="diagnostic-test"
              onCallEnd={(callSid, duration) => {
                console.log(`Call ${callSid} ended after ${duration} seconds`);
              }}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
