import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { UserProfile } from '../types/inventory';
import {
  DbProfileRow,
  DbWarehouseMemberRow,
  mapProfileRow,
  mapWarehouseMemberRow,
} from '../utils/supabaseMappers';

export interface AuthSessionBundle {
  session: Session | null;
  profile: UserProfile | null;
  assignedWarehouseIds: string[];
}

function assertClient() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file.'
    );
  }
  return supabase;
}

export const authService = {
  async getSession(): Promise<Session | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      throw new Error(error.message);
    }
    return data.session ?? null;
  },

  onAuthStateChange(callback: (event: AuthChangeEvent, session: Session | null) => void) {
    if (!supabase) {
      return { unsubscribe: () => {} };
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      callback(event, session);
    });
    return {
      unsubscribe: () => data.subscription.unsubscribe(),
    };
  },

  async signInWithPassword(email: string, password: string): Promise<Session> {
    const client = assertClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message);
    }
    if (!data.session) {
      throw new Error('Sign-in succeeded but no active session was returned.');
    }
    return data.session;
  },

  async signUp(
    email: string,
    password: string,
    fullName: string
  ): Promise<{ needsEmailConfirmation: boolean; session: Session | null }> {
    const client = assertClient();
    const trimmedName = fullName.trim();
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: trimmedName,
        },
      },
    });
    if (error) {
      throw new Error(error.message);
    }
    return {
      needsEmailConfirmation: !data.session,
      session: data.session ?? null,
    };
  },

  async signOut(): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(error.message);
    }
  },

  async fetchUserProfileAndMemberships(userId: string): Promise<{
    profile: UserProfile | null;
    assignedWarehouseIds: string[];
  }> {
    const client = assertClient();

    const [profileRes, membershipsRes] = await Promise.all([
      client.from('profiles').select('*').eq('id', userId).maybeSingle(),
      client.from('warehouse_members').select('*').eq('user_id', userId),
    ]);

    if (profileRes.error) {
      throw new Error(`Unable to load user profile: ${profileRes.error.message}`);
    }
    if (membershipsRes.error) {
      throw new Error(`Unable to load warehouse memberships: ${membershipsRes.error.message}`);
    }

    const profileRow = profileRes.data as DbProfileRow | null;
    const memberRows = (membershipsRes.data ?? []) as DbWarehouseMemberRow[];

    return {
      profile: profileRow ? mapProfileRow(profileRow) : null,
      assignedWarehouseIds: memberRows.map((row) => mapWarehouseMemberRow(row).warehouseId),
    };
  },

  async updateOwnProfileName(userId: string, fullName: string): Promise<UserProfile> {
    const client = assertClient();
    const { data, error } = await client
      .from('profiles')
      .update({ full_name: fullName.trim() })
      .eq('id', userId)
      .select('*')
      .single();

    if (error) {
      throw new Error(error.message);
    }
    return mapProfileRow(data as DbProfileRow);
  },
};
