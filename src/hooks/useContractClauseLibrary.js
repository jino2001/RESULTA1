import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { normalizeContractArticles } from "../utils/contractArticles";

const nowISO = () => new Date().toISOString();

const makeLocalId = () =>
  `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const rowType = (row) => row?.template_type || row?.document_type || "generic";

const rowOrder = (row, fallback = 0) =>
  Number(row?.clause_order ?? row?.order ?? row?.sort_order ?? fallback) || fallback;

const rowIsActive = (row) => row?.is_active ?? row?.isActive ?? true;

const isSchemaError = (error) =>
  /column|schema cache|parent_clause_id|clause_order|template_type|content|is_active/i.test(
    `${error?.message || ""} ${error?.details || ""} ${error?.hint || ""}`,
  );

const normalizeLibraryItem = (item, user) => {
  const clauses = normalizeContractArticles([
    {
      clauses: item?.clauses || [],
    },
  ])[0]?.clauses || [];

  return {
    id: item?.id || makeLocalId(),
    user_id: item?.user_id || user?.id || "",
    template_type: item?.template_type || item?.document_type || "generic",
    document_type: item?.document_type || item?.template_type || "generic",
    title: String(item?.title || "უსათაურო მუხლი"),
    content: String(item?.content || ""),
    category: item?.category || "ზოგადი",
    clauses,
    clause_order: rowOrder(item),
    is_active: rowIsActive(item),
    created_at: item?.created_at || nowISO(),
    updated_at: item?.updated_at || nowISO(),
  };
};

const rowsToLibraryItems = (rows = [], user) => {
  const activeRows = rows.filter(rowIsActive);
  const parents = activeRows
    .filter((row) => !row.parent_clause_id)
    .sort((a, b) => rowOrder(a) - rowOrder(b));
  const childrenByParent = activeRows.reduce((acc, row) => {
    if (!row.parent_clause_id) return acc;
    const key = String(row.parent_clause_id);
    acc[key] = acc[key] || [];
    acc[key].push(row);
    return acc;
  }, {});

  return parents.map((parent) => {
    const children = (childrenByParent[String(parent.id)] || [])
      .sort((a, b) => rowOrder(a) - rowOrder(b))
      .map((child, index) => ({
        id: child.id,
        text: child.content || child.text || "",
        order: rowOrder(child, index + 1),
      }));
    const jsonClauses = Array.isArray(parent.clauses) ? parent.clauses : [];

    return normalizeLibraryItem(
      {
        ...parent,
        template_type: rowType(parent),
        document_type: rowType(parent),
        clauses: children.length
          ? children
          : jsonClauses.length
            ? jsonClauses
            : parent.content
              ? [{ id: `${parent.id}_content`, text: parent.content, order: 1 }]
              : [],
      },
      user,
    );
  });
};

export function useContractClauseLibrary(templateType = "generic") {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const currentTypeItems = useMemo(
    () => items.filter((item) => item.template_type === templateType || item.document_type === templateType),
    [items, templateType],
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      if (!user?.id) {
        setItems([]);
        return [];
      }

      let response = await supabase
        .from("contract_clause_library")
        .select("*")
        .eq("user_id", user.id)
        .order("document_type", { ascending: true })
        .order("clause_order", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true });

      if (response.error && isSchemaError(response.error)) {
        response = await supabase
          .from("contract_clause_library")
          .select("*")
          .eq("user_id", user.id)
          .order("document_type", { ascending: true })
          .order("created_at", { ascending: true });
      }

      if (response.error) throw response.error;
      const normalized = rowsToLibraryItems(response.data || [], user);
      setItems(normalized);
      return normalized;
    } catch (libraryError) {
      console.error("Failed to load contract clause library", libraryError);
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

  const saveClause = useCallback(
    async ({ title, category = "ზოგადი", clauses, id = null }) => {
      if (!user?.id) {
        setError("მუხლის შესანახად საჭიროა ავტორიზაცია");
        return null;
      }

      setSaving(true);
      setError("");

      const normalizedArticle = normalizeContractArticles([{ title, clauses }])[0];
      if (!normalizedArticle) {
        setSaving(false);
        setError("ცარიელი მუხლი ვერ შეინახება");
        return null;
      }

      try {
        const parentPayload = {
          user_id: user.id,
          document_type: templateType,
          template_type: templateType,
          title: normalizedArticle.title || "უსათაურო მუხლი",
          category,
          content: normalizedArticle.clauses[0]?.text || "",
          clauses: normalizedArticle.clauses,
          parent_clause_id: null,
          clause_order: normalizedArticle.order || currentTypeItems.length + 1,
          is_active: true,
        };
        const minimalParentPayload = {
          user_id: user.id,
          document_type: templateType,
          title: parentPayload.title,
          category,
          clauses: normalizedArticle.clauses,
        };

        let parentId = id;
        if (parentId) {
          let updateResponse = await supabase
            .from("contract_clause_library")
            .update(parentPayload)
            .eq("id", parentId)
            .eq("user_id", user.id);
          if (updateResponse.error && isSchemaError(updateResponse.error)) {
            updateResponse = await supabase
              .from("contract_clause_library")
              .update(minimalParentPayload)
              .eq("id", parentId)
              .eq("user_id", user.id);
          }
          if (updateResponse.error) throw updateResponse.error;

          const deleteChildrenResponse = await supabase
            .from("contract_clause_library")
            .delete()
            .eq("parent_clause_id", parentId)
            .eq("user_id", user.id);
          if (deleteChildrenResponse.error && !isSchemaError(deleteChildrenResponse.error)) {
            throw deleteChildrenResponse.error;
          }
        } else {
          let insertResponse = await supabase
            .from("contract_clause_library")
            .insert(parentPayload)
            .select("*")
            .single();
          if (insertResponse.error && isSchemaError(insertResponse.error)) {
            insertResponse = await supabase
              .from("contract_clause_library")
              .insert(minimalParentPayload)
              .select("*")
              .single();
          }
          if (insertResponse.error) throw insertResponse.error;
          parentId = insertResponse.data.id;
        }

        const childRows = normalizedArticle.clauses.map((clause, index) => ({
          user_id: user.id,
          document_type: templateType,
          template_type: templateType,
          title: `${parentPayload.title} ${index + 1}`,
          category,
          content: clause.text,
          clauses: [],
          parent_clause_id: parentId,
          clause_order: index + 1,
          is_active: true,
        }));

        if (childRows.length) {
          const { error: childInsertError } = await supabase
            .from("contract_clause_library")
            .insert(childRows);
          if (childInsertError && !isSchemaError(childInsertError)) throw childInsertError;
        }

        const refreshed = await refresh();
        return refreshed.find((item) => String(item.id) === String(parentId)) || null;
      } catch (saveError) {
        console.error("Saving contract clause failed", saveError);
        setError("მუხლის შენახვა ვერ მოხერხდა");
        return null;
      } finally {
        setSaving(false);
      }
    },
    [currentTypeItems.length, refresh, templateType, user],
  );

  const deleteClause = useCallback(
    async (id) => {
      if (!user?.id || !id) return false;

      setSaving(true);
      setError("");

      try {
        let response = await supabase
          .from("contract_clause_library")
          .update({ is_active: false })
          .or(`id.eq.${id},parent_clause_id.eq.${id}`)
          .eq("user_id", user.id);

        if (response.error && isSchemaError(response.error)) {
          response = await supabase
            .from("contract_clause_library")
            .delete()
            .eq("id", id)
            .eq("user_id", user.id);
        }

        if (response.error) throw response.error;
        await refresh();
        return true;
      } catch (deleteError) {
        console.error("Deleting contract clause failed", deleteError);
        setError("მუხლის წაშლა ვერ მოხერხდა");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [refresh, user],
  );

  return {
    items,
    currentTypeItems,
    loading,
    saving,
    error,
    refresh,
    saveClause,
    updateClause: saveClause,
    deleteClause,
  };
}
