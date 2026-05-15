import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { supabase } from "../lib/supabaseClient";

const AuthContext = createContext();
const profileSelect =
  "id, full_name, company_name, phone, role, plan_code, subscription_status, subscription_plan, subscription_expires_at";

const firstFilled = (...values) =>
  values.find((value) => typeof value === "string" && value.trim())?.trim();

const isNetworkFetchError = (error) =>
  error instanceof TypeError &&
  /failed to fetch|networkerror|load failed/i.test(error.message || "");

const normalizeUser = (supabaseUser, profile = null) => {
  if (!supabaseUser) return null;

  const metadata = supabaseUser.user_metadata || {};
  const appMetadata = supabaseUser.app_metadata || {};
  const role = String(profile?.role || appMetadata.role || metadata.role || "user")
    .toLowerCase()
    .trim();

  return {
    id: supabaseUser.id,
    email: supabaseUser.email,
    name:
      firstFilled(
        profile?.full_name,
        metadata.full_name,
        metadata.name,
        metadata.display_name,
        supabaseUser.email,
      ) || "User",
    fullName: firstFilled(profile?.full_name, metadata.full_name) || "",
    companyName: firstFilled(profile?.company_name, metadata.company_name) || "",
    role,
    isAdmin: role === "admin",
    profile,
    subscription: profile
      ? {
          status: profile.subscription_status,
          plan: profile.plan_code || profile.subscription_plan,
          planCode: profile.plan_code || "",
          expiresAt: profile.subscription_expires_at,
        }
      : null,
    raw: supabaseUser,
  };
};

const authErrorMessage = (error, fallback) => {
  if (!error) return fallback;
  if (isNetworkFetchError(error)) {
    return "Supabase-თან დაკავშირება ვერ მოხერხდა. შეამოწმე ინტერნეტი, ad blocker/proxy და Supabase URL/key.";
  }
  if (error.message?.includes("Invalid login credentials")) {
    return "ელ. ფოსტა ან პაროლი არასწორია";
  }
  if (error.message?.includes("User already registered")) {
    return "ეს ელ. ფოსტა უკვე რეგისტრირებულია";
  }
  return error.message || fallback;
};

const fetchProfile = async (userId) => {
  const { data, error } = await supabase
    .from("profiles")
    .select(profileSelect)
    .eq("id", userId)
    .maybeSingle();

  return { profile: data, error };
};

const createDefaultProfile = async (supabaseUser) => {
  const metadata = supabaseUser.user_metadata || {};
  const defaultProfile = {
    id: supabaseUser.id,
    full_name: metadata.full_name || "",
    company_name: metadata.company_name || "",
    role: "user",
    subscription_status: "free",
    subscription_plan: "free",
  };

  const { data, error } = await supabase
    .from("profiles")
    .insert(defaultProfile)
    .select(profileSelect)
    .maybeSingle();

  return { profile: data, error };
};

export function AuthProvider({ children }) {
  const [authUser, setAuthUser] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const lastProfileUserIdRef = useRef(null);
  const profileRequestRef = useRef(null);

  const applyAuthUser = useCallback((nextAuthUser) => {
    setAuthUser(nextAuthUser);

    if (!nextAuthUser) {
      setUser(null);
      setProfile(null);
      setProfileError(null);
      return;
    }

    setUser((currentUser) =>
      normalizeUser(nextAuthUser, currentUser?.profile || null),
    );
  }, []);

  const applyProfile = useCallback((nextAuthUser, nextProfile) => {
    setProfile(nextProfile);
    setUser(normalizeUser(nextAuthUser, nextProfile));
  }, []);

  const refreshProfileForUser = useCallback(
    async (nextAuthUser, force = false) => {
      if (!nextAuthUser?.id) {
        const error = new Error("Missing authenticated user");
        setProfile(null);
        setProfileError("პროფილის ჩასატვირთად მომხმარებელი ვერ მოიძებნა");
        return { ok: false, profile: null, error };
      }

      setProfileLoading(true);
      setProfileError(null);
      if (!force && profile && lastProfileUserIdRef.current === nextAuthUser.id) {
        setProfileLoading(false);
        return {
          ok: true,
          profile,
          user: normalizeUser(nextAuthUser, profile),
        };
      }

      if (!force && profileRequestRef.current?.userId === nextAuthUser.id) {
        return profileRequestRef.current.promise;
      }

      try {
        const requestPromise = fetchProfile(nextAuthUser.id);
        profileRequestRef.current = { userId: nextAuthUser.id, promise: requestPromise };
        const { profile: fetchedProfile, error: fetchError } = await requestPromise;

        if (fetchError) {
          console.error("Failed to fetch Supabase profile", fetchError);
          setProfileError("პროფილის ჩატვირთვა ვერ მოხერხდა");
          applyProfile(nextAuthUser, null);
          return { ok: false, profile: null, error: fetchError };
        }

        let latestProfile = fetchedProfile;

        if (!latestProfile) {
          console.warn(
            "Supabase profile was not found; creating default profile for user",
            nextAuthUser.id,
          );

          const { profile: createdProfile, error: createError } =
            await createDefaultProfile(nextAuthUser);

          if (createError) {
            console.error("Failed to create default Supabase profile", createError);
            setProfileError("პროფილის შექმნა ვერ მოხერხდა");
            applyProfile(nextAuthUser, null);
            return { ok: false, profile: null, error: createError };
          }

          latestProfile = createdProfile;
        }

        applyProfile(nextAuthUser, latestProfile);
        lastProfileUserIdRef.current = nextAuthUser.id;
        return {
          ok: true,
          profile: latestProfile,
          user: normalizeUser(nextAuthUser, latestProfile),
        };
      } catch (error) {
        console.error("Unexpected error while fetching Supabase profile", error);
        setProfileError("პროფილის ჩატვირთვა ვერ მოხერხდა");
        applyProfile(nextAuthUser, null);
        return { ok: false, profile: null, error };
      } finally {
        if (profileRequestRef.current?.userId === nextAuthUser.id) {
          profileRequestRef.current = null;
        }
        setProfileLoading(false);
      }
    },
    [applyProfile, profile],
  );

  const refreshProfile = useCallback(async () => {
    if (authUser?.id) {
      return refreshProfileForUser(authUser, true);
    }

    setProfileLoading(true);
    try {
      const { data, error } = await supabase.auth.getUser();

      if (error) {
        console.error("Failed to get current Supabase user", error);
        setProfileError("მომხმარებლის ჩატვირთვა ვერ მოხერხდა");
        return { ok: false, profile: null, error };
      }

      if (!data.user) {
        const missingUserError = new Error("No authenticated user");
        setProfile(null);
        setProfileError("მომხმარებელი სისტემაში არ არის შესული");
        return { ok: false, profile: null, error: missingUserError };
      }

      applyAuthUser(data.user);
      return refreshProfileForUser(data.user, true);
    } catch (error) {
      console.error("Unexpected error while refreshing profile", error);
      setProfileError("პროფილის განახლება ვერ მოხერხდა");
      return { ok: false, profile: null, error };
    } finally {
      setProfileLoading(false);
    }
  }, [applyAuthUser, authUser, refreshProfileForUser]);

  useEffect(() => {
    let cancelled = false;

    const loadSession = async () => {
      setAuthLoading(true);

      try {
        const { data, error } = await supabase.auth.getSession();

        if (cancelled) return;

        if (error) {
          console.error("Failed to load Supabase session", error);
          applyAuthUser(null);
          return;
        }

        applyAuthUser(data.session?.user || null);
      } catch (error) {
        console.error("Unexpected error while loading Supabase session", error);
        applyAuthUser(null);
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return;

      applyAuthUser(session?.user || null);
      setAuthLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [applyAuthUser]);

  useEffect(() => {
    if (!authUser?.id || authLoading) {
      setProfileLoading(false);
      return;
    }

    refreshProfileForUser(authUser);
  }, [authLoading, authUser?.id, refreshProfileForUser]);

  const signUp = useCallback(
    async ({ full_name, company_name, name, email, password }) => {
      const fullName = firstFilled(full_name, name) || "";
      const companyName = firstFilled(company_name) || "";

      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              company_name: companyName,
            },
          },
        });

        if (error) {
          return {
            ok: false,
            message: authErrorMessage(error, "რეგისტრაცია ვერ მოხერხდა"),
            error,
          };
        }

        if (data.session?.user) {
          applyAuthUser(data.session.user);
          await refreshProfileForUser(data.session.user, true);
        }

        return { ok: true, user: data.user, session: data.session };
      } catch (error) {
        console.error("Unexpected Supabase sign up error", error);
        return {
          ok: false,
          message: authErrorMessage(error, "რეგისტრაცია ვერ მოხერხდა"),
          error,
        };
      }
    },
    [applyAuthUser, refreshProfileForUser],
  );

  const signIn = useCallback(
    async (email, password) => {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          return {
            ok: false,
            message: authErrorMessage(error, "შესვლა ვერ მოხერხდა"),
            error,
          };
        }

        applyAuthUser(data.user);
        const refreshed = await refreshProfileForUser(data.user, true);
        return { ok: true, user: refreshed.user, session: data.session };
      } catch (error) {
        console.error("Unexpected Supabase sign in error", error);
        return {
          ok: false,
          message: authErrorMessage(error, "შესვლა ვერ მოხერხდა"),
          error,
        };
      }
    },
    [applyAuthUser, refreshProfileForUser],
  );

  const signOut = useCallback(async () => {
    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        return {
          ok: false,
          message: authErrorMessage(error, "გასვლა ვერ მოხერხდა"),
          error,
        };
      }

      applyAuthUser(null);
      return { ok: true };
    } catch (error) {
      console.error("Unexpected Supabase sign out error", error);
      return {
        ok: false,
        message: authErrorMessage(error, "გასვლა ვერ მოხერხდა"),
        error,
      };
    } finally {
      setAuthLoading(false);
      setProfileLoading(false);
    }
  }, [applyAuthUser]);

  const value = useMemo(
    () => ({
      user,
      profile,
      profileError,
      authLoading,
      profileLoading,
      signUp,
      signIn,
      signOut,
      getCurrentUser: refreshProfile,
      refreshProfile,
      register: signUp,
      login: signIn,
      logout: signOut,
      refreshUser: refreshProfile,
    }),
    [
      authLoading,
      profile,
      profileError,
      profileLoading,
      refreshProfile,
      signIn,
      signOut,
      signUp,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
