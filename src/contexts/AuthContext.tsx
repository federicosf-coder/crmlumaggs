import type React from "react";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AppRole = "admin" | "manager" | "sales" | "delivery" | "warehouse" | "customer_service" | "accounting" | "master";

interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  is_active: boolean;
  plaza_id: string | null;
  approval_status: "pendiente" | "aprobado" | "rechazado";
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  roles: AppRole[];
  loading: boolean;
  signOut: () => Promise<void>;
  hasRole: (role: AppRole) => boolean;
  hasAnyRole: (roles: AppRole[]) => boolean;
  refreshProfile: () => Promise<void>;
}

// Keep one context instance across hot reloads so providers and consumers always match.
const authContextStore = globalThis as typeof globalThis & {
  __lumaggsAuthContext?: React.Context<AuthContextType | undefined>;
};
const AuthContext =
  authContextStore.__lumaggsAuthContext ??
  (authContextStore.__lumaggsAuthContext = createContext<AuthContextType | undefined>(undefined));

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  // Reintenta ante fallos de red/timeout: si esto falla en silencio, el usuario
  // pierde su rol y la app parece "sin permisos".
  const withRetry = async <T,>(fn: () => Promise<{ data: T; error: unknown }>, attempts = 3) => {
    for (let i = 0; i < attempts; i++) {
      const { data, error } = await fn();
      if (!error) return data;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 800 * 2 ** i));
    }
    return null as T | null;
  };

  const fetchProfile = async (userId: string) => {
    const data = await withRetry(() =>
      supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle() as any
    );
    if (data) setProfile(data as Profile);
  };

  const fetchRoles = async (userId: string) => {
    const data = await withRetry(() =>
      supabase.from("user_roles").select("role").eq("user_id", userId) as any
    );
    if (data) setRoles(((data as { role: string }[]) || []).map((r) => r.role as AppRole));
  };


  const refreshProfile = async () => {
    if (user) {
      await Promise.all([fetchProfile(user.id), fetchRoles(user.id)]);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          setTimeout(async () => {
            await Promise.all([
              fetchProfile(session.user.id),
              fetchRoles(session.user.id),
            ]);
            setLoading(false);
          }, 0);
        } else {
          setProfile(null);
          setRoles([]);
          setLoading(false);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        Promise.all([
          fetchProfile(session.user.id),
          fetchRoles(session.user.id),
        ]).then(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setRoles([]);
  };

  const hasRole = (role: AppRole) => roles.includes(role);
  const hasAnyRole = (r: AppRole[]) => r.some((role) => roles.includes(role));

  return (
    <AuthContext.Provider
      value={{ session, user, profile, roles, loading, signOut, hasRole, hasAnyRole, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
