import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  staffInfo: { id: string; name: string; role: string; status: string } | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [staffInfo, setStaffInfo] = useState<AuthContextType["staffInfo"]>(null);

  const checkStaffAccess = async (email: string) => {
    const { data, error } = await supabase
      .from("staff")
      .select("id, name, role, status")
      .eq("email", email)
      .eq("status", "active")
      .maybeSingle();

    if (error || !data) {
      return null;
    }
    return data;
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);

        // Defer staff check to avoid deadlock
        if (session?.user?.email) {
          setTimeout(async () => {
            const staff = await checkStaffAccess(session.user.email!);
            setStaffInfo(staff);
            setLoading(false);
          }, 0);
        } else {
          setStaffInfo(null);
          setLoading(false);
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user?.email) {
        const staff = await checkStaffAccess(session.user.email);
        setStaffInfo(staff);
      }
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.functions.invoke("staff-sign-in", {
      body: {
        email: normalizedEmail,
        password,
      },
    });

    // Non-2xx responses put the real message in error.context (Response body),
    // while error.message is only a generic FunctionsHttpError string.
    let functionPayload = data as { error?: string; session?: Session } | null;
    if (error && !functionPayload?.error) {
      try {
        const context = (error as { context?: Response }).context;
        if (context && typeof context.json === "function") {
          functionPayload = await context.json();
        }
      } catch {
        // ignore parse failures and fall back below
      }
    }

    if (error || functionPayload?.error) {
      return {
        error:
          functionPayload?.error ||
          "Unable to sign in. Please check your email and password.",
      };
    }

    const session = functionPayload?.session;
    if (!session?.access_token || !session?.refresh_token) {
      return { error: "Failed to sign in." };
    }

    const { error: setSessionError } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });

    if (setSessionError) {
      return { error: setSessionError.message };
    }

    // Then verify the user is a registered active staff member
    const staff = await checkStaffAccess(normalizedEmail);
    if (!staff) {
      await supabase.auth.signOut();
      return { error: "Access denied. Only registered staff members can sign in." };
    }

    setStaffInfo(staff);
    return { error: null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setStaffInfo(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, staffInfo, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
