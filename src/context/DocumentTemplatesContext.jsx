import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "./AuthContext";
import { getDefaultTemplate } from "../templates/defaultDocumentTemplates";
import { limitTemplatesForPlan } from "../utils/planFeatures";

const DocumentTemplatesContext = createContext(null);

export const TEMPLATE_TYPES = [
  "invoice",
  "acceptance_act",
  "reconciliation_act",
  "lease_contract",
  "rental_contract",
  "rental_car_contract",
  "salary_certificate",
  "custom",
];

const LEGACY_TO_TEMPLATE_TYPE = {
  invoice: "invoice",
  act: "acceptance_act",
  acceptance_act: "acceptance_act",
  reconciliation: "reconciliation_act",
  reconciliation_act: "reconciliation_act",
  contract: "lease_contract",
  lease: "lease_contract",
  lease_contract: "lease_contract",
  rental: "rental_contract",
  rental_contract: "rental_contract",
  rentalCar: "rental_car_contract",
  rental_car: "rental_car_contract",
  rental_car_contract: "rental_car_contract",
  salary: "salary_certificate",
  salary_certificate: "salary_certificate",
  custom: "custom",
};

const TEMPLATE_TO_LEGACY_TYPE = {
  invoice: "invoice",
  acceptance_act: "act",
  reconciliation_act: "reconciliation",
  lease_contract: "contract",
  rental_contract: "contract",
  rental_car_contract: "contract",
  salary_certificate: "salary",
  custom: "custom",
};

const FALLBACK_BASE_TYPE = {
  invoice: "invoice",
  acceptance_act: "act",
  reconciliation_act: "reconciliation_act",
  lease_contract: "contract",
  rental_contract: "contract",
  rental_car_contract: "contract",
  salary_certificate: "contract",
  custom: "contract",
};

const FALLBACK_NAMES = {
  invoice: "სტანდარტული ინვოისი",
  acceptance_act: "მიღება-ჩაბარების აქტი",
  reconciliation_act: "სტანდარტული შედარების აქტი",
  lease_contract: "სტანდარტული იჯარის ხელშეკრულება",
  rental_contract: "სტანდარტული ქირავნობის ხელშეკრულება",
  rental_car_contract: "სტანდარტული მანქანის ქირავნობის ხელშეკრულება",
  salary_certificate: "სტანდარტული ხელფასის ცნობა",
  custom: "სტანდარტული დოკუმენტი",
};

const nowISO = () => new Date().toISOString();

export const normalizeTemplateType = (type) => {
  const key = String(type || "invoice").trim();
  return LEGACY_TO_TEMPLATE_TYPE[key] || (TEMPLATE_TYPES.includes(key) ? key : "custom");
};

const legacyDocumentType = (templateType) => TEMPLATE_TO_LEGACY_TYPE[normalizeTemplateType(templateType)] || "custom";

const parseSampleData = (value) => {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
};

const getAssignedProfileId = (sampleData = {}) =>
  sampleData?.assignedProfileId || sampleData?.assigned_profile_id || "";

const normalizeTemplate = (row = {}, { fallback = false } = {}) => {
  const templateType = normalizeTemplateType(row.template_type || row.templateType || row.documentType);
  const htmlContent = String(row.html_content ?? row.htmlContent ?? row.html ?? "");
  const cssContent = String(row.css_content ?? row.cssContent ?? row.css ?? "");
  const isActive = row.is_active ?? row.isActive ?? row.active ?? true;
  const createdAt = row.created_at || row.createdAt || nowISO();

  const sampleData = parseSampleData(row.sample_data ?? row.sampleData);

  return {
    id: String(row.id || `fallback_${templateType}`),
    createdBy: row.created_by || row.createdBy || null,
    name: String(row.name || FALLBACK_NAMES[templateType] || "დოკუმენტის შაბლონი").trim(),
    description: String(row.description || ""),
    templateType,
    documentType: legacyDocumentType(templateType),
    htmlContent,
    cssContent,
    sampleData,
    assignedProfileId: row.assignedProfileId || row.assigned_profile_id || getAssignedProfileId(sampleData),
    isActive: Boolean(isActive),
    isDefault: Boolean(row.is_default ?? row.isDefault),
    isAdminTemplate: Boolean(row.is_admin_template ?? row.isAdminTemplate ?? !fallback),
    createdAt,
    updatedAt: row.updated_at || row.updatedAt || createdAt,
    isFallback: fallback,

    html: htmlContent,
    css: cssContent,
    active: Boolean(isActive),
  };
};

const buildFallbackTemplates = () =>
  TEMPLATE_TYPES.map((templateType) => {
    const base = getDefaultTemplate(FALLBACK_BASE_TYPE[templateType] || "contract");
    return normalizeTemplate(
      {
        id: `fallback_${templateType}`,
        name: FALLBACK_NAMES[templateType],
        description: "სისტემური fallback შაბლონი",
        template_type: templateType,
        html_content: base?.html || "",
        css_content: base?.css || "",
        is_active: true,
        is_default: true,
        is_admin_template: false,
        created_at: nowISO(),
        updated_at: nowISO(),
      },
      { fallback: true },
    );
  });

const mergeMissingFallbackTemplates = (templates = []) => {
  const existingTypes = new Set(templates.map((template) => template.templateType));
  const missingFallbacks = buildFallbackTemplates().filter(
    (template) => !existingTypes.has(template.templateType),
  );
  return [...templates, ...missingFallbacks];
};

const toSupabasePayload = (data = {}, userId) => {
  const templateType = normalizeTemplateType(data.templateType || data.template_type || data.documentType);
  const sampleData = {
    ...(parseSampleData(data.sampleData ?? data.sample_data)),
  };
  const assignedProfileId = Object.prototype.hasOwnProperty.call(data, "assignedProfileId")
    ? data.assignedProfileId
    : data.assigned_profile_id || getAssignedProfileId(sampleData);
  if (assignedProfileId) sampleData.assignedProfileId = assignedProfileId;
  else delete sampleData.assignedProfileId;

  return {
    created_by: data.createdBy || data.created_by || userId,
    name: String(data.name || "დოკუმენტის შაბლონი").trim(),
    description: data.description || "",
    template_type: templateType,
    html_content: data.htmlContent ?? data.html_content ?? data.html ?? "",
    css_content: data.cssContent ?? data.css_content ?? data.css ?? "",
    sample_data: sampleData,
    is_active: data.isActive ?? data.is_active ?? data.active ?? true,
    is_default: data.isDefault ?? data.is_default ?? false,
    is_admin_template: data.isAdminTemplate ?? data.is_admin_template ?? true,
  };
};

const sameType = (template, type) => template.templateType === normalizeTemplateType(type);

const matchesTypeRequest = (template, requestedType) => {
  const type = normalizeTemplateType(requestedType);
  if (type === "lease_contract" && String(requestedType) === "contract") {
    return ["lease_contract", "rental_contract", "rental_car_contract"].includes(template.templateType);
  }
  return template.templateType === type;
};

export function DocumentTemplatesProvider({ children }) {
  const { user, profile } = useAuth();
  const isAdmin = Boolean(user?.isAdmin);
  const canManageTemplates = isAdmin;

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const lastFetchKeyRef = useRef(null);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const templatesRef = useRef([]);

  useEffect(() => {
    templatesRef.current = templates;
  }, [templates]);

  const loadTemplates = useCallback(async ({ force = false } = {}) => {
    if (!user?.id) {
      setTemplates([]);
      setError(null);
      setLoading(false);
      lastFetchKeyRef.current = null;
      setTemplatesLoaded(false);
      return [];
    }

    const fetchKey = `${user.id}:${isAdmin ? "admin" : "user"}`;
    if (!force && templatesLoaded && lastFetchKeyRef.current === fetchKey) {
      setLoading(false);
      return templatesRef.current;
    }

    setLoading(true);
    setError(null);

    try {
      let query = supabase
        .from("document_templates")
        .select("*")
        .order("template_type", { ascending: true })
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });

      if (!isAdmin) query = query.eq("is_active", true);

      const { data, error } = await query;
      if (error) throw error;

      const dbTemplates = Array.isArray(data) ? data.map((row) => normalizeTemplate(row)) : [];
      const visibleTemplates = isAdmin
        ? dbTemplates
        : dbTemplates.filter(
            (template) =>
              template.isActive &&
              (!template.assignedProfileId || String(template.assignedProfileId) === String(user.id)),
          );
      const normalized = visibleTemplates.length
        ? mergeMissingFallbackTemplates(visibleTemplates)
        : buildFallbackTemplates();

      setTemplates(normalized);
      lastFetchKeyRef.current = fetchKey;
      setTemplatesLoaded(true);
      return normalized;
    } catch (err) {
      console.error("Error loading document templates from Supabase:", err);
      setError("დოკუმენტის შაბლონების ჩატვირთვა ვერ მოხერხდა");
      const fallback = buildFallbackTemplates();
      setTemplates(fallback);
      return fallback;
    } finally {
      setLoading(false);
    }
  }, [isAdmin, templatesLoaded, user?.id]);

  useEffect(() => {
    if (!user?.id) {
      loadTemplates();
      return;
    }
    if (templatesLoaded) return;
    loadTemplates();
  }, [loadTemplates, templatesLoaded, user?.id]);

  const refresh = useCallback(() => loadTemplates({ force: true }), [loadTemplates]);

  const addTemplate = useCallback(
    async (data = {}) => {
      if (!user?.id || !canManageTemplates) return null;

      setSaving(true);
      setError(null);

      try {
        const payload = toSupabasePayload(
          {
            ...data,
            isAdminTemplate: isAdmin,
            assignedProfileId: isAdmin ? data.assignedProfileId : user.id,
            createdBy: user.id,
          },
          user.id,
        );

        if (payload.is_default) {
          await supabase
            .from("document_templates")
            .update({ is_default: false })
            .eq("template_type", payload.template_type);
        }

        const { data: inserted, error } = await supabase
          .from("document_templates")
          .insert(payload)
          .select("*")
          .single();

        if (error) throw error;

        const normalized = normalizeTemplate(inserted);
        setTemplates((current) => {
          const next = payload.is_default
            ? current.map((template) =>
                template.templateType === normalized.templateType
                  ? { ...template, isDefault: false }
                  : template,
              )
            : current;
          return [normalized, ...next.filter((template) => String(template.id) !== String(normalized.id))];
        });
        setTemplatesLoaded(true);
        lastFetchKeyRef.current = `${user.id}:${isAdmin ? "admin" : "user"}`;
        return normalized;
      } catch (err) {
        console.error("Error creating document template:", err);
        setError("შაბლონის შექმნა ვერ მოხერხდა");
        return null;
      } finally {
        setSaving(false);
      }
    },
    [canManageTemplates, isAdmin, user?.id],
  );

  const updateTemplate = useCallback(
    async (id, updates = {}) => {
      if (!user?.id || !canManageTemplates || !id || String(id).startsWith("fallback_")) return false;

      setSaving(true);
      setError(null);

      try {
        const current = templates.find((template) => String(template.id) === String(id));
        const assignedProfileId = Object.prototype.hasOwnProperty.call(updates, "assignedProfileId")
          ? updates.assignedProfileId
          : current?.assignedProfileId;
        const payload = toSupabasePayload({
          ...current,
          ...updates,
          assignedProfileId: isAdmin ? assignedProfileId : user.id,
          isAdminTemplate: isAdmin,
        }, user.id);
        delete payload.created_by;

        if (payload.is_default) {
          await supabase
            .from("document_templates")
            .update({ is_default: false })
            .eq("template_type", payload.template_type)
            .neq("id", id);
        }

        const { data: updated, error } = await supabase
          .from("document_templates")
          .update(payload)
          .eq("id", id)
          .select("*")
          .single();

        if (error) throw error;

        const normalized = normalizeTemplate(updated);
        setTemplates((current) =>
          current.map((template) => {
            if (payload.is_default && template.templateType === normalized.templateType) {
              return String(template.id) === String(id) ? normalized : { ...template, isDefault: false };
            }
            return String(template.id) === String(id) ? normalized : template;
          }),
        );
        return true;
      } catch (err) {
        console.error("Error updating document template:", err);
        setError("შაბლონის განახლება ვერ მოხერხდა");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [canManageTemplates, isAdmin, templates, user?.id],
  );

  const deleteTemplate = useCallback(
    async (id) => {
      if (!user?.id || !canManageTemplates || !id || String(id).startsWith("fallback_")) return false;

      setSaving(true);
      setError(null);

      try {
        const { error } = await supabase.from("document_templates").delete().eq("id", id);
        if (error) throw error;

        setTemplates((current) => current.filter((template) => String(template.id) !== String(id)));
        return true;
      } catch (err) {
        console.error("Error deleting document template:", err);
        setError("შაბლონის წაშლა ვერ მოხერხდა");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [canManageTemplates, user?.id],
  );

  const setActiveTemplate = useCallback(
    (id) => updateTemplate(id, { isActive: true, active: true }),
    [updateTemplate],
  );

  const setDefaultTemplate = useCallback(
    async (id, templateType) => {
      if (!user?.id || !id || String(id).startsWith("fallback_")) return false;
      if (!canManageTemplates) return false;

      const type = normalizeTemplateType(templateType || templates.find((template) => String(template.id) === String(id))?.templateType);
      setSaving(true);
      setError(null);

      try {
        const { error: clearError } = await supabase
          .from("document_templates")
          .update({ is_default: false })
          .eq("template_type", type);
        if (clearError) throw clearError;

        const { error: setErrorResult } = await supabase
          .from("document_templates")
          .update({ is_default: true, is_active: true })
          .eq("id", id);
        if (setErrorResult) throw setErrorResult;

        setTemplates((current) =>
          current.map((template) =>
            template.templateType === type
              ? { ...template, isDefault: String(template.id) === String(id), isActive: String(template.id) === String(id) ? true : template.isActive }
              : template,
          ),
        );
        return true;
      } catch (err) {
        console.error("Error setting default document template:", err);
        setError("default შაბლონის დაყენება ვერ მოხერხდა");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [canManageTemplates, templates, user?.id],
  );

  const getTemplatesByType = useCallback(
    (documentType) =>
      limitTemplatesForPlan(templates
        .filter((template) => matchesTypeRequest(template, documentType))
        .filter((template) => {
          if (isAdmin) return true;
          if (!template.isActive) return false;
          return !template.assignedProfileId || String(template.assignedProfileId) === String(user?.id);
        }), profile || user, normalizeTemplateType(documentType)),
    [isAdmin, profile, templates, user, user?.id],
  );

  const getActiveTemplate = useCallback(
    (documentType) => {
      const type = normalizeTemplateType(documentType);
      const candidates = limitTemplatesForPlan(templates.filter((template) => {
        if (!sameType(template, type) || !template.isActive) return false;
        if (isAdmin) return true;
        return !template.assignedProfileId || String(template.assignedProfileId) === String(user?.id);
      }), profile || user, type);
      return candidates.find((template) => template.isDefault) || candidates[0] || null;
    },
    [isAdmin, profile, templates, user, user?.id],
  );

  const getTemplatesForUser = useCallback(() => templates, [templates]);

  const getTemplatesByTypeForUser = useCallback(
    (documentType) => getTemplatesByType(documentType),
    [getTemplatesByType],
  );

  const getActiveTemplateForUser = useCallback(
    (documentType) => getActiveTemplate(documentType),
    [getActiveTemplate],
  );

  const addTemplateForUser = useCallback((ownerEmail, data = {}) => addTemplate(data), [addTemplate]);
  const updateTemplateForUser = useCallback((ownerEmail, id, updates = {}) => updateTemplate(id, updates), [updateTemplate]);
  const deleteTemplateForUser = useCallback((ownerEmail, id) => deleteTemplate(id), [deleteTemplate]);
  const setActiveTemplateForUser = useCallback((ownerEmail, id, documentType) => setActiveTemplate(id, documentType), [setActiveTemplate]);

  const value = useMemo(
    () => ({
      templates,
      loading,
      templatesLoaded,
      saving,
      error,
      addTemplate,
      updateTemplate,
      deleteTemplate,
      getTemplatesByType,
      getActiveTemplate,
      setActiveTemplate,
      setDefaultTemplate,
      getTemplatesForUser,
      getTemplatesByTypeForUser,
      getActiveTemplateForUser,
      addTemplateForUser,
      updateTemplateForUser,
      deleteTemplateForUser,
      setActiveTemplateForUser,
      refresh,
    }),
    [
      templates,
      loading,
      templatesLoaded,
      saving,
      error,
      addTemplate,
      updateTemplate,
      deleteTemplate,
      getTemplatesByType,
      getActiveTemplate,
      setActiveTemplate,
      setDefaultTemplate,
      getTemplatesForUser,
      getTemplatesByTypeForUser,
      getActiveTemplateForUser,
      addTemplateForUser,
      updateTemplateForUser,
      deleteTemplateForUser,
      setActiveTemplateForUser,
      refresh,
    ],
  );

  return (
    <DocumentTemplatesContext.Provider value={value}>
      {children}
    </DocumentTemplatesContext.Provider>
  );
}

export function useDocumentTemplates() {
  const ctx = useContext(DocumentTemplatesContext);
  if (!ctx) throw new Error("useDocumentTemplates must be used within DocumentTemplatesProvider");
  return ctx;
}
