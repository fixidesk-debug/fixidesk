// Supabase Client
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../supabase/types';

// Use environment variables for frontend configuration
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://fixidesk.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeGlkZXNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzY3MzQ4MDAsImV4cCI6MjA1MjMxMDgwMH0.placeholder-key';

// Add debug logging
console.log('Supabase Config:', { 
  url: supabaseUrl, 
  hasKey: !!supabaseAnonKey,
  keyLength: supabaseAnonKey?.length 
});

// Create Supabase client with environment variables
const supabaseClient = createClient<Database>(
  supabaseUrl, 
  supabaseAnonKey
);

// Export database as alias for backward compatibility
export const database = supabaseClient;
export const supabase = supabaseClient;
