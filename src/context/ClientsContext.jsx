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
import { useAuth } from "./AuthContext";
import { CLIENT_LIMIT_MESSAGE, enforceLimit, getPlanFeatures } from "../utils/planFeatures";

const ClientsContext = createContext(null);

export function useClients() {
  const context = useContext(ClientsContext);
  if (!context) {
    throw new Error("useClients must be used within a ClientsProvider");
  }
  return context;
}

const clientSelect =
  "id, user_id, name, identification_number, email, phone, address, created_at";

const toClientView = (client) => ({
  id: client.id,
  userId: client.user_id,
  company: client.name || "",
  name: client.name || "",
  code: client.identification_number || "",
  identificationNumber: client.identification_number || "",
  email: client.email || "",
  phone: client.phone || "",
  address: client.address || "",
  contact: "",
  notes: "",
  invoices: 0,
  createdAt: client.created_at,
  created_at: client.created_at,
  raw: client,
});

const toClientRow = (data, userId) => ({
  ...(userId ? { user_id: userId } : {}),
  name: data.company?.trim() || data.name?.trim() || "",
  identification_number:
    data.code?.trim() || data.identification_number?.trim() || "",
  email: data.email?.trim() || null,
  phone: data.phone?.trim() || null,
  address: data.address?.trim() || null,
});

const getErrorMessage = (error, fallback) => error?.message || fallback;

export function ClientsProvider({ children }) {
  const { user, profile, authLoading } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasFetchedRef = useRef(false);
  const lastUserIdRef = useRef(null);

  const loadClients = useCallback(async (force = true) => {
    if (authLoading) {
      setLoading(true);
      return;
    }

    if (!user?.id) {
      setClients([]);
      setLoading(false);
      setError(null);
      hasFetchedRef.current = false;
      lastUserIdRef.current = null;
      return;
    }

    if (!force && hasFetchedRef.current && lastUserIdRef.current === user.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from("clients")
        .select(clientSelect)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (fetchError) {
        throw fetchError;
      }

      setClients((data || []).map(toClientView));
      hasFetchedRef.current = true;
      lastUserIdRef.current = user.id;
    } catch (err) {
      console.error("Error loading clients from Supabase:", err);
      setError(getErrorMessage(err, "კლიენტების ჩატვირთვა ვერ მოხერხდა"));
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user?.id]);

  useEffect(() => {
    loadClients(false);
  }, [loadClients]);

  const addClient = useCallback(
    async (data) => {
      if (!user?.id) {
        const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
        setError(authError.message);
        throw authError;
      }

      setError(null);

      const features = getPlanFeatures(profile || user);
      enforceLimit(clients.length, features?.clientLimit, CLIENT_LIMIT_MESSAGE);

      const { data: insertedClient, error: insertError } = await supabase
        .from("clients")
        .insert(toClientRow(data, user.id))
        .select(clientSelect)
        .single();

      if (insertError) {
        console.error("Failed to create client in Supabase:", insertError);
        setError(getErrorMessage(insertError, "კლიენტის დამატება ვერ მოხერხდა"));
        throw insertError;
      }

      await loadClients();
      return insertedClient ? toClientView(insertedClient) : null;
    },
    [clients.length, loadClients, profile, user, user?.id],
  );

  const updateClient = useCallback(
    async (id, updates) => {
      if (!user?.id) {
        const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
        setError(authError.message);
        throw authError;
      }

      setError(null);

      const { error: updateError } = await supabase
        .from("clients")
        .update(toClientRow(updates))
        .eq("id", id)
        .eq("user_id", user.id);

      if (updateError) {
        console.error("Failed to update client in Supabase:", updateError);
        setError(getErrorMessage(updateError, "კლიენტის განახლება ვერ მოხერხდა"));
        throw updateError;
      }

      await loadClients();
      return true;
    },
    [loadClients, user?.id],
  );

  const deleteClient = useCallback(
    async (id) => {
      if (!user?.id) {
        const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
        setError(authError.message);
        throw authError;
      }

      setError(null);

      const { error: deleteError } = await supabase
        .from("clients")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (deleteError) {
        console.error("Failed to delete client from Supabase:", deleteError);
        setError(getErrorMessage(deleteError, "კლიენტის წაშლა ვერ მოხერხდა"));
        throw deleteError;
      }

      await loadClients();
      return true;
    },
    [loadClients, user?.id],
  );

  const getClientById = useCallback(
    (id) => clients.find((client) => client.id === id) || null,
    [clients],
  );

  const value = useMemo(
    () => ({
      clients,
      loading,
      error,
      addClient,
      updateClient,
      deleteClient,
      getClientById,
      refresh: loadClients,
    }),
    [
      clients,
      loading,
      error,
      addClient,
      updateClient,
      deleteClient,
      getClientById,
      loadClients,
    ],
  );

  return (
    <ClientsContext.Provider value={value}>{children}</ClientsContext.Provider>
  );
}
