import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useProfile } from '@/hooks/useProfile';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Upload, RefreshCcw } from 'lucide-react';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';

const BUCKET = 'knowledge';

export default function KnowledgeBase() {
  const { profile } = useProfile();
  const { toast } = useToast();
  const [files, setFiles] = useState<{ name: string; id: string; updated_at?: string }[]>([]);
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const orgPrefix = useMemo(() => (profile?.organization_id ? `${profile.organization_id}/` : ''), [profile?.organization_id]);

  async function refresh() {
    try {
      const { data, error } = await supabase.storage.from(BUCKET).list(orgPrefix, { limit: 100, sortBy: { column: 'updated_at', order: 'desc' } });
      if (error) throw error;
      setFiles((data || []).map((f) => ({ name: f.name, id: `${orgPrefix}${f.name}`, updated_at: f.updated_at })));
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to load documents';
      toast({ title: 'Error', description: msg, variant: 'destructive' });
    }
  }

  useEffect(() => {
    refresh();
  }, [orgPrefix]);

  async function onUploadChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!profile?.organization_id) {
      toast({ title: 'Missing organization', description: 'Organization is required to upload.', variant: 'destructive' });
      return;
    }
    setUploading(true);
    try {
      const path = `${orgPrefix}${Date.now()}_${file.name}`;
      const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false });
      if (error) throw error;
      toast({ title: 'Uploaded', description: file.name });
      await refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Upload failed';
      toast({ title: 'Upload failed', description: msg, variant: 'destructive' });
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  const filtered = files.filter((f) => f.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h1 className="text-2xl font-semibold">Knowledge Base</h1>
          <div className="flex items-center gap-2">
            <Input placeholder="Search documents" value={search} onChange={(e) => setSearch(e.target.value)} className="w-64" />
            <Button onClick={refresh} variant="outline" size="icon" aria-label="Refresh">
              <RefreshCcw className="h-4 w-4" />
            </Button>
            <label className="inline-flex items-center gap-2 px-3 py-2 border rounded-md cursor-pointer hover:bg-muted text-sm">
              <Upload className="h-4 w-4" />
              <span>Upload</span>
              <input type="file" accept=".pdf,.txt,.md,.doc,.docx" className="hidden" onChange={onUploadChange} disabled={uploading} />
            </label>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Documents</CardTitle>
          </CardHeader>
          <CardContent>
            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground">No documents found.</p>
            ) : (
              <ul className="divide-y divide-border">
                {filtered.map((f) => (
                  <li key={f.id} className="py-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{f.name}</p>
                      {f.updated_at && <p className="text-xs text-muted-foreground">Updated {new Date(f.updated_at).toLocaleString()}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        className="text-sm underline underline-offset-4"
                        href={supabase.storage.from(BUCKET).getPublicUrl(f.id).data.publicUrl}
                        target="_blank" rel="noreferrer"
                      >
                        View
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
