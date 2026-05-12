import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { normalizeContractArticles } from "../utils/contractArticles";

const STORAGE_PREFIX = "contract_clause_library_";

const fallbackUserKey = (user) =>
  `${STORAGE_PREFIX}${user?.email || user?.id || "guest"}`;

const normalizeLibraryItem = (item, user) => ({
  id: item?.id || `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
  user_id: item?.user_id || user?.id || user?.email || "guest",
  document_type: item?.document_type || "generic",
  title: item?.title || "უსათაურო მუხლი",
  category: item?.category || "ზოგადი",
  clauses: normalizeContractArticles([{ clauses: item?.clauses || [] }])[0]?.clauses || [],
  created_at: item?.created_at || new Date().toISOString(),
  updated_at: item?.updated_at || new Date().toISOString(),
});

export function useContractClauseLibrary(documentType = "generic") {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const storageKey = useMemo(() => fallbackUserKey(user), [user]);

  const readFallback = useCallback(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return stored.map((item) => normalizeLibraryItem(item, user));
    } catch {
      return [];
    }
  }, [storageKey, user]);

  const writeFallback = useCallback(
    (nextItems) => {
      localStorage.setItem(storageKey, JSON.stringify(nextItems));
      setItems(nextItems);
    },
    [storageKey],
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (!user?.id) {
        setItems(readFallback());
        return;
      }

      const { data, error: queryError } = await supabase
        .from("contract_clause_library")
        .select("id,user_id,document_type,title,category,clauses,created_at,updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });

      if (queryError) throw queryError;
      setItems((data || []).map((item) => normalizeLibraryItem(item, user)));
    } catch (libraryError) {
      console.error("Contract clause library fallback is active", libraryError);
      setError("ბიბლიოთეკა დროებით ინახება ლოკალურად");
      setItems(readFallback());
    } finally {
      setLoading(false);
    }
  }, [readFallback, user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveClause = useCallback(
    async ({ title, category = "ზოგადი", clauses }) => {
      const now = new Date().toISOString();
      const payload = normalizeLibraryItem(
        {
          user_id: user?.id || user?.email || "guest",
          document_type: documentType || "generic",
          title,
          category,
          clauses,
          created_at: now,
          updated_at: now,
        },
        user,
      );

      if (user?.id) {
        try {
          const { data, error: insertError } = await supabase
            .from("contract_clause_library")
            .insert({
              user_id: user.id,
              document_type: payload.document_type,
              title: payload.title,
              category: payload.category,
              clauses: payload.clauses,
            })
            .select("id,user_id,document_type,title,category,clauses,created_at,updated_at")
            .single();

          if (insertError) throw insertError;
          const saved = normalizeLibraryItem(data, user);
          setItems((current) => [saved, ...current]);
          return saved;
        } catch (saveError) {
          console.error("Saving contract clause to Supabase failed", saveError);
          setError("ბიბლიოთეკა დროებით ინახება ლოკალურად");
        }
      }

      const nextItems = [payload, ...readFallback()];
      writeFallback(nextItems);
      return payload;
    },
    [documentType, readFallback, user, writeFallback],
  );

  const deleteClause = useCallback(
    async (id) => {
      if (user?.id) {
        try {
          const { error: deleteError } = await supabase
            .from("contract_clause_library")
            .delete()
            .eq("id", id)
            .eq("user_id", user.id);

          if (deleteError) throw deleteError;
          setItems((current) => current.filter((item) => item.id !== id));
          return;
        } catch (deleteError) {
          console.error("Deleting contract clause from Supabase failed", deleteError);
          setError("ბიბლიოთეკა დროებით ინახება ლოკალურად");
        }
      }

      const nextItems = readFallback().filter((item) => item.id !== id);
      writeFallback(nextItems);
    },
    [readFallback, user, writeFallback],
  );

  return {
    items,
    loading,
    error,
    refresh,
    saveClause,
    deleteClause,
  };
}
