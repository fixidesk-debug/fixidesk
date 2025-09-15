import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';

interface Profile {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  company_name: string | null;
  phone: string | null;
  role: 'admin' | 'agent' | 'customer';
  created_at: string;
  updated_at: string;
  // Optional fields present after SQL setup
  organization_id?: string | null;
  permissions?: Record<string, any> | null;
  is_active?: boolean | null;
  two_factor_enabled?: boolean | null;
}

export function useProfile() {
  const auth = useAuth();
  const user = auth?.user;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!user?.id || loading) return;
    
    try {
      console.log('useProfile: Starting profile fetch for user:', user?.id);
      setLoading(true);
      setError(null);
      
      // Use a more specific query to avoid infinite recursion
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, first_name, last_name, avatar_url, company_name, phone, role, created_at, updated_at')
        .eq('id', user.id)
        .single();

      console.log('useProfile: Profile fetch result:', { hasData: !!data, hasError: !!error, error: error ? { code: (error as any).code, message: (error as any).message } : null });

      if (error) {
        const code = (error as any).code;
        const message = (error as any).message || 'Unknown error';

        // Permission denied / RLS - construct minimal profile from auth
        if (code === '42501' || message.toLowerCase().includes('permission') || message.toLowerCase().includes('rls')) {
          console.warn('useProfile: Permission issue selecting profile, using minimal profile');
          const minimalProfile: Profile = {
            id: user?.id || '',
            email: user?.email || '',
            first_name: user?.user_metadata?.first_name || null,
            last_name: user?.user_metadata?.last_name || null,
            avatar_url: null,
            company_name: null,
            phone: null,
            role: 'customer',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            organization_id: null,
            permissions: null,
            is_active: true,
            two_factor_enabled: null,
          };
          setProfile(minimalProfile);
          return;
        }

        // If profile doesn't exist, try to create one
        if (code === 'PGRST116') {
          console.log('useProfile: Profile not found, creating one');
          try {
            const { data: newProfile, error: createError } = await supabase
              .from('profiles')
              .insert({
                id: user?.id,
                email: user?.email,
                first_name: user?.user_metadata?.first_name || null,
                last_name: user?.user_metadata?.last_name || null,
                role: 'customer'
              })
              .select()
              .single();

            if (createError) {
              console.error('useProfile: Error creating profile:', createError);
              const ccode = (createError as any).code;
              if (ccode === '42501') {
                console.log('useProfile: Creating minimal profile object due to RLS restrictions');
                const minimalProfile: Profile = {
                  id: user?.id || '',
                  email: user?.email || '',
                  first_name: user?.user_metadata?.first_name || null,
                  last_name: user?.user_metadata?.last_name || null,
                  avatar_url: null,
                  company_name: null,
                  phone: null,
                  role: 'customer',
                  created_at: new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                  organization_id: null,
                  permissions: null,
                  is_active: true,
                  two_factor_enabled: null,
                };
                setProfile(minimalProfile);
                return;
              }
              throw createError;
            }

            console.log('useProfile: Profile created successfully');
            setProfile(newProfile as Profile);
            return;
          } catch (createErr) {
            console.error('useProfile: Error during profile creation:', createErr);
            const minimalProfile: Profile = {
              id: user?.id || '',
              email: user?.email || '',
              first_name: user?.user_metadata?.first_name || null,
              last_name: user?.user_metadata?.last_name || null,
              avatar_url: null,
              company_name: null,
              phone: null,
              role: 'customer',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              organization_id: null,
              permissions: null,
              is_active: true,
              two_factor_enabled: null,
            };
            setProfile(minimalProfile);
            return;
          }
        }

        throw error;
      }

      setProfile(data as Profile);
    } catch (err: unknown) {
      const msg = (err as any)?.message || JSON.stringify(err);
      const isRecursion = typeof (err as any)?.message === 'string' && (err as any).message.toLowerCase().includes('infinite recursion');
      if (isRecursion) {
        console.warn('useProfile: Infinite recursion detected in DB policy, using fallback profile');
        const fallbackProfile: Profile = {
          id: user?.id || '',
          email: user?.email || '',
          first_name: user?.user_metadata?.first_name || null,
          last_name: user?.user_metadata?.last_name || null,
          avatar_url: user?.user_metadata?.avatar_url || null,
          company_name: null,
          phone: null,
          role: 'customer',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          organization_id: null,
          permissions: null,
          is_active: true,
          two_factor_enabled: false,
        };
        setProfile(fallbackProfile);
        setError(null);
        setLoading(false);
        return;
      }
      console.error('useProfile: Error fetching profile:', msg);
      setError(typeof msg === 'string' ? msg : 'An error occurred');
      // Last-resort minimal profile if auth exists
      if (user?.id) {
        const minimalProfile: Profile = {
          id: user?.id || '',
          email: user?.email || '',
          first_name: user?.user_metadata?.first_name || null,
          last_name: user?.user_metadata?.last_name || null,
          avatar_url: null,
          company_name: null,
          phone: null,
          role: 'customer',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          organization_id: null,
          permissions: null,
          is_active: true,
          two_factor_enabled: null,
        };
        setProfile(minimalProfile);
      }
    } finally {
      setLoading(false);
    }
  }, [user?.id, user?.email, user?.user_metadata, loading]);

  useEffect(() => {
    if (!user) {
      console.log('useProfile: No user, clearing profile');
      setProfile(null);
      setLoading(false);
      return;
    }

    // Skip profile fetch if already loading or if we already have a profile for this user
    if (loading || (profile && profile.id === user.id)) {
      return;
    }

    console.log('useProfile: User found, fetching profile for:', user.id);
    fetchProfile();
  }, [user, fetchProfile, loading, profile]);

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) return { error: 'No user found' };

    // Validate and sanitize updates
    const allowedFields = ['first_name', 'last_name', 'avatar_url', 'company_name', 'phone', 'permissions'] as const;
    const sanitizedUpdates = Object.fromEntries(
      Object.entries(updates).filter(([key]) => (allowedFields as readonly string[]).includes(key))
    );

    try {
      const { error } = await supabase
        .from('profiles')
        .update(sanitizedUpdates)
        .eq('id', user.id);

      if (error) throw error;
      
      await fetchProfile(); // Refresh profile data
      return { error: null };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'An error occurred' };
    }
  };

  return {
    profile,
    isLoading: loading,
    error,
    updateProfile,
    refetch: fetchProfile,
  };
}

