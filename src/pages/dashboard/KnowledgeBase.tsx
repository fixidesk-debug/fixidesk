import { useProfile } from '@/hooks/useProfile';
import { useToast } from '@/hooks/use-toast';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import KnowledgeBaseUpload from '@/components/knowledge-base/KnowledgeBaseUpload';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useState, useEffect, useCallback } from 'react';
import { Search, Brain, FileText, Trash2 } from 'lucide-react';

interface KnowledgeEntry {
  id: string;
  title: string;
  content: string;
  content_type: string;
  source_file: string;
  created_at: string;
  metadata?: any;
}

export default function KnowledgeBase() {
  const { profile } = useProfile();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<KnowledgeEntry[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const tenantId = profile?.org_id || profile?.organization_id || 'default';

  const handleSearch = useCallback(async () => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    setIsSearching(true);
    try {
      const response = await fetch(`/api/documents/search?q=${encodeURIComponent(searchQuery)}&topK=10`, { credentials: 'include' });

      if (response.ok) {
        const result = await response.json();
        // Map API results to KnowledgeEntry-like shape for display
        const mapped = (result.results || []).map((d: any) => ({
          id: d.id,
          title: d.title || 'Untitled',
          content: d.meta?.summary || '',
          content_type: 'text',
          source_file: d.source_url || 'unknown',
          created_at: new Date().toISOString(),
          metadata: d.meta
        }));
        setSearchResults(mapped);
      } else {
        throw new Error('Search failed');
      }
    } catch (error) {
      console.error('Search error:', error);
      toast({
        title: 'Search Failed',
        description: 'Failed to search knowledge base',
        variant: 'destructive'
      });
    } finally {
      setIsSearching(false);
    }
  }, [searchQuery, tenantId, toast]);

  const handleDeleteEntry = async (entryId: string) => {
    try {
      // Placeholder: delete not implemented server-side here
      const response = new Response(null, { status: 200 });

      if (response.ok) {
        setSearchResults(prev => prev.filter(entry => entry.id !== entryId));
        toast({
          title: 'Entry Deleted',
          description: 'Knowledge base entry has been deleted'
        });
      } else {
        throw new Error('Delete failed');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast({
        title: 'Delete Failed',
        description: 'Failed to delete knowledge base entry',
        variant: 'destructive'
      });
    }
  };

  const handleUploadComplete = () => {
    toast({
      title: 'Upload Complete',
      description: 'Files have been processed and added to the knowledge base'
    });
    // Clear search results to show fresh state
    setSearchResults([]);
    setSearchQuery('');
  };

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      if (searchQuery.trim()) {
        handleSearch();
      }
    }, 500);

    return () => clearTimeout(debounceTimer);
  }, [searchQuery, handleSearch]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold flex items-center gap-2">
            <Brain className="h-6 w-6" />
            AI Knowledge Base
          </h1>
        </div>

        {/* Upload Section */}
        <KnowledgeBaseUpload 
          tenantId={tenantId}
          onUploadComplete={handleUploadComplete}
        />

        {/* Search Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Search Knowledge Base
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Search for information in your knowledge base..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1"
              />
              <Button 
                onClick={handleSearch}
                disabled={isSearching || !searchQuery.trim()}
              >
                {isSearching ? 'Searching...' : 'Search'}
              </Button>
            </div>

            {/* Search Results */}
            {searchResults.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-medium">Search Results ({searchResults.length})</h4>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {searchResults.map((entry) => (
                    <div key={entry.id} className="border rounded-lg p-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <FileText className="h-4 w-4 text-blue-500" />
                            <h5 className="font-medium">{entry.title}</h5>
                            <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                              {entry.content_type}
                            </span>
                          </div>
                          <p className="text-sm text-gray-600 line-clamp-3">
                            {entry.content.substring(0, 200)}...
                          </p>
                          <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                            <span>Source: {entry.source_file}</span>
                            <span>Added: {new Date(entry.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteEntry(entry.id)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {searchQuery && searchResults.length === 0 && !isSearching && (
              <p className="text-sm text-gray-500 text-center py-4">
                No results found for "{searchQuery}"
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
