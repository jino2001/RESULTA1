import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { normalizeContractArticles, toLibraryClauses } from "../utils/contractArticles";

const logSupabaseError = (message, error) => {
  console.error(message, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
  });
};

const normalizeLibraryRow = (row = {}, user) => ({
  id: row.id,
  user_id: row.user_id || user?.id || "",
  document_type: row.document_type || "generic",
  title: row.title || "ხელშეკრულების მუხლები",
  category: row.category || "contracts",
  clauses: normalizeContractArticles(row.clauses || []),
  created_at: row.created_at || "",
  updated_at: row.updated_at || "",
});

const lastLibraryStorageKey = (userId, documentType) =>
  `resulta:last-contract-clause-library:${userId}:${documentType || "generic"}`;

const readLastLibraryId = (userId, documentType) => {
  if (!userId || typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(lastLibraryStorageKey(userId, documentType)) || "";
  } catch {
    return "";
  }
};

const writeLastLibraryId = (userId, documentType, id) => {
  if (!userId || !id || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(lastLibraryStorageKey(userId, documentType), String(id));
  } catch {}
};

const clearLastLibraryId = (userId, documentType) => {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(lastLibraryStorageKey(userId, documentType));
  } catch {}
};

export function useContractClauseLibrary(documentType = "generic") {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [lastLibraryId, setLastLibraryId] = useState("");

  useEffect(() => {
    setLastLibraryId(readLastLibraryId(user?.id, documentType));
  }, [documentType, user?.id]);

  const currentTypeLibraries = useMemo(
    () => items.filter((item) => item.document_type === documentType),
    [documentType, items],
  );

  const currentLibrary = useMemo(
    () =>
      currentTypeLibraries.find((item) => String(item.id) === String(lastLibraryId)) ||
      currentTypeLibraries[0] ||
      null,
    [currentTypeLibraries, lastLibraryId],
  );

  const currentTypeItems = useMemo(
    () => (currentLibrary ? [currentLibrary] : []),
    [currentLibrary],
  );

  const rememberLibrarySelection = useCallback(
    (id) => {
      if (!id || !user?.id) return;
      writeLastLibraryId(user.id, documentType, id);
      setLastLibraryId(String(id));
    },
    [documentType, user?.id],
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (!user?.id) {
        setItems([]);
        return [];
      }

      const { data, error: queryError } = await supabase
        .from("contract_clause_library")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .order("created_at", { ascending: false });

      if (queryError) throw queryError;

      const normalized = (data || []).map((row) => normalizeLibraryRow(row, user));
      setItems(normalized);
      return normalized;
    } catch (loadError) {
      logSupabaseError("Failed to load contract clause library", loadError);
      setError("მუხლების ბიბლიოთეკის ჩატვირთვა ვერ მოხერხდა");
      setItems([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveLibrary = useCallback(
    async ({ title = "ხელშეკრულების მუხლები", category = "contracts", clauses = [] } = {}) => {
      if (!user?.id) {
        setError("მუხლების შესანახად საჭიროა ავტორიზაცია");
        return null;
      }

      setSaving(true);
      setError("");

      try {
        const normalizedClauses = toLibraryClauses(clauses);
        const payload = {
          user_id: user.id,
          document_type: documentType,
          title,
          category,
          clauses: normalizedClauses,
        };

        let savedRow = null;
        const upsertResponse = await supabase
          .from("contract_clause_library")
          .upsert(payload, { onConflict: "user_id,document_type" })
          .select("*")
          .single();

        if (upsertResponse.error) {
          logSupabaseError("Contract clause library upsert failed; trying scoped fallback", upsertResponse.error);

          const { data: existingRows, error: selectError } = await supabase
            .from("contract_clause_library")
            .select("*")
            .eq("user_id", user.id)
            .eq("document_type", documentType)
            .order("updated_at", { ascending: false })
            .order("created_at", { ascending: false })
            .limit(1);

          if (selectError) throw selectError;

          const existing = existingRows?.[0] || null;
          if (existing?.id) {
            const { data, error: updateError } = await supabase
              .from("contract_clause_library")
              .update({
                title,
                category,
                clauses: normalizedClauses,
              })
              .eq("id", existing.id)
              .eq("user_id", user.id)
              .select("*")
              .single();

            if (updateError) throw updateError;
            savedRow = data;
          } else {
            const { data, error: insertError } = await supabase
              .from("contract_clause_library")
              .insert(payload)
              .select("*")
              .single();

            if (insertError) throw insertError;
            savedRow = data;
          }
        } else {
          savedRow = upsertResponse.data;
        }

        const normalized = normalizeLibraryRow(savedRow, user);
        writeLastLibraryId(user.id, documentType, normalized.id);
        setLastLibraryId(String(normalized.id));
        setItems((current) => {
          const withoutCurrent = current.filter((item) => item.document_type !== documentType);
          return [normalized, ...withoutCurrent];
        });
        return normalized;
      } catch (saveError) {
        logSupabaseError("Saving contract clause library failed", saveError);
        setError("მუხლების შენახვა ვერ მოხერხდა");
        return null;
      } finally {
        setSaving(false);
      }
    },
    [documentType, user],
  );

  const deleteLibrary = useCallback(
    async (id) => {
      if (!user?.id || !id) return false;

      setSaving(true);
      setError("");

      try {
        const { error: deleteError } = await supabase
          .from("contract_clause_library")
          .delete()
          .eq("id", id)
          .eq("user_id", user.id);

        if (deleteError) throw deleteError;
        if (String(lastLibraryId) === String(id)) {
          clearLastLibraryId(user.id, documentType);
          setLastLibraryId("");
        }
        setItems((current) => current.filter((item) => String(item.id) !== String(id)));
        return true;
      } catch (deleteError) {
        logSupabaseError("Deleting contract clause library failed", deleteError);
        setError("მუხლების წაშლა ვერ მოხერხდა");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [documentType, lastLibraryId, user],
  );

  return {
    items,
    currentLibrary,
    currentTypeItems,
    rememberLibrarySelection,
    loading,
    saving,
    error,
    refresh,
    saveLibrary,
    deleteLibrary,
  };
}
