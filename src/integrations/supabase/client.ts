// Migrated to custom database service - keeping for backward compatibility
import { supabase as customDatabase } from '../database/client';

// Re-export the custom database client as supabase for backward compatibility
export const supabase = customDatabase;
