import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";

const DocumentTemplatesContext = createContext(null);

const STORAGE_KEY = "allDocumentTemplates";
const DOCUMENT_TYPES = ["invoice", "act", "contract"];

const normalizeEmailKey = (email) => String(email || "").trim().toLowerCase();

const generateId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const nowISO = () => new Date().toISOString();

const safeParseJSON = (key, fallback = {}) => {
  try {
    if (typeof window === "undefined") return fallback;

    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : fallback;
  } catch (error) {
    console.error(`Failed to parse ${key}:`, error);
    return fallback;
  }
};

const saveToStorage = (allTemplates) => {
  try {
    if (typeof window === "undefined") return false;

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(allTemplates));
    return true;
  } catch (error) {
    console.error("Failed to save document templates:", error);
    return false;
  }
};

const normalizeDocumentType = (documentType) =>
  DOCUMENT_TYPES.includes(documentType) ? documentType : "invoice";

const normalizeTemplate = (template = {}, ownerEmail = "") => {
  const createdAt = template.createdAt || nowISO();
  const assignedUserEmail = normalizeEmailKey(template.assignedUserEmail || ownerEmail);

  return {
    id: String(template.id || generateId()),
    name: String(template.name || "დოკუმენტის შაბლონი").trim(),
    documentType: normalizeDocumentType(template.documentType),
    html: String(template.html || ""),
    css: String(template.css || ""),
    active: Boolean(template.active),
    isDefault: Boolean(template.isDefault),
    assignedUserEmail,
    createdAt,
    updatedAt: template.updatedAt || createdAt,
  };
};

const normalizeTemplateList = (templates, ownerEmail = "") => {
  if (!Array.isArray(templates)) return [];

  const activeByType = {};

  return templates.map((template) => normalizeTemplate(template, ownerEmail)).map((template) => {
    if (!template.active) return template;

    if (activeByType[template.documentType]) {
      return { ...template, active: false };
    }

    activeByType[template.documentType] = true;
    return template;
  });
};

const loadFromStorage = () => safeParseJSON(STORAGE_KEY, {});

export function DocumentTemplatesProvider({ children }) {
  const { user } = useAuth();
  const userKey = normalizeEmailKey(user?.email);

  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTemplates = useCallback(() => {
    if (!userKey) {
      setTemplates([]);
      setError(null);
      setLoading(false);
      return;
    }

    try {
      const allTemplates = loadFromStorage();
      const storedTemplates = Array.isArray(allTemplates[userKey]) ? allTemplates[userKey] : [];
      const normalized = normalizeTemplateList(storedTemplates, userKey);

      if (JSON.stringify(storedTemplates) !== JSON.stringify(normalized)) {
        allTemplates[userKey] = normalized;
        saveToStorage(allTemplates);
      }

      setTemplates(normalized);
      setError(null);
    } catch (error) {
      console.error("Error loading document templates:", error);
      setError("დოკუმენტის შაბლონების ჩატვირთვა ვერ მოხერხდა");
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, [userKey]);

  useEffect(() => {
    loadTemplates();

    const handler = (event) => {
      if (event.key === STORAGE_KEY && userKey) loadTemplates();
    };

    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [loadTemplates, userKey]);

  const updateAndPersist = useCallback(
    (updater) => {
      if (!userKey) return null;

      const allTemplates = loadFromStorage();
      const current = normalizeTemplateList(
        Array.isArray(allTemplates[userKey]) ? allTemplates[userKey] : templates,
        userKey
      );
      const next = normalizeTemplateList(updater(current), userKey);

      allTemplates[userKey] = next;
      if (!saveToStorage(allTemplates)) {
        setError("დოკუმენტის შაბლონების შენახვა ვერ მოხერხდა");
        return null;
      }

      setTemplates(next);
      setError(null);
      return next;
    },
    [templates, userKey]
  );

  const updateAndPersistForUser = useCallback(
    (ownerEmail, updater) => {
      const ownerKey = normalizeEmailKey(ownerEmail);
      if (!ownerKey) return null;

      const allTemplates = loadFromStorage();
      const current = normalizeTemplateList(
        Array.isArray(allTemplates[ownerKey]) ? allTemplates[ownerKey] : [],
        ownerKey
      );
      const next = normalizeTemplateList(updater(current), ownerKey);

      allTemplates[ownerKey] = next;
      if (!saveToStorage(allTemplates)) {
        setError("áƒ“áƒáƒ™áƒ£áƒ›áƒ”áƒœáƒ¢áƒ˜áƒ¡ áƒ¨áƒáƒ‘áƒšáƒáƒœáƒ”áƒ‘áƒ˜áƒ¡ áƒ¨áƒ”áƒœáƒáƒ®áƒ•áƒ áƒ•áƒ”áƒ  áƒ›áƒáƒ®áƒ”áƒ áƒ®áƒ“áƒ");
        return null;
      }

      if (ownerKey === userKey) setTemplates(next);
      setError(null);
      return next;
    },
    [userKey]
  );

  const addTemplate = useCallback(
    (data = {}) => {
      if (!userKey) return null;

      const createdAt = nowISO();
      const newTemplate = normalizeTemplate({
        ...data,
        id: generateId(),
        documentType: normalizeDocumentType(data.documentType),
        active: Boolean(data.active),
        isDefault: Boolean(data.isDefault),
        createdAt,
        updatedAt: createdAt,
      }, userKey);

      const next = updateAndPersist((current) => {
        const cleared = newTemplate.active
          ? current.map((template) =>
              template.documentType === newTemplate.documentType
                ? { ...template, active: false, updatedAt: nowISO() }
                : template
            )
          : current;

        return [...cleared, newTemplate];
      });

      return next ? newTemplate : null;
    },
    [updateAndPersist, userKey]
  );

  const updateTemplate = useCallback(
    (id, updates = {}) => {
      if (!userKey || !id) return false;

      const next = updateAndPersist((current) => {
        const target = current.find((template) => String(template.id) === String(id));
        const nextType = normalizeDocumentType(updates.documentType || target?.documentType);
        const willBeActive = updates.active === true || (updates.active === undefined && target?.active);

        return current.map((template) => {
          if (willBeActive && template.documentType === nextType && String(template.id) !== String(id)) {
            return { ...template, active: false, updatedAt: nowISO() };
          }

          if (String(template.id) !== String(id)) return template;

          return normalizeTemplate({
            ...template,
            ...updates,
            id: template.id,
            documentType: nextType,
            createdAt: template.createdAt,
            updatedAt: nowISO(),
          }, userKey);
        });
      });

      return Boolean(next);
    },
    [updateAndPersist, userKey]
  );

  const deleteTemplate = useCallback(
    (id) => {
      if (!userKey || !id) return false;

      const next = updateAndPersist((current) =>
        current.filter((template) => String(template.id) !== String(id))
      );

      return Boolean(next);
    },
    [updateAndPersist, userKey]
  );

  const getTemplatesByType = useCallback(
    (documentType) => {
      const type = normalizeDocumentType(documentType);
      return templates.filter((template) => template.documentType === type);
    },
    [templates]
  );

  const getActiveTemplate = useCallback(
    (documentType) => {
      const type = normalizeDocumentType(documentType);
      return (
        templates.find(
          (template) => template.documentType === type && template.active && !template.isDefault
        ) || null
      );
    },
    [templates]
  );

  const setActiveTemplate = useCallback(
    (id, documentType) => {
      if (!userKey || !id) return false;

      const type = normalizeDocumentType(documentType);
      const next = updateAndPersist((current) =>
        current.map((template) =>
          template.documentType === type
            ? {
                ...template,
                active: String(template.id) === String(id),
                updatedAt: nowISO(),
              }
            : template
        )
      );

      return Boolean(next);
    },
    [updateAndPersist, userKey]
  );

  const getTemplatesForUser = useCallback(
    (ownerEmail) => {
      const ownerKey = normalizeEmailKey(ownerEmail || userKey);
      if (!ownerKey) return [];

      if (ownerKey === userKey) return templates;

      const allTemplates = loadFromStorage();
      return normalizeTemplateList(
        Array.isArray(allTemplates[ownerKey]) ? allTemplates[ownerKey] : [],
        ownerKey
      );
    },
    [templates, userKey]
  );

  const getTemplatesByTypeForUser = useCallback(
    (documentType, ownerEmail) => {
      const type = normalizeDocumentType(documentType);
      return getTemplatesForUser(ownerEmail).filter((template) => template.documentType === type);
    },
    [getTemplatesForUser]
  );

  const getActiveTemplateForUser = useCallback(
    (documentType, ownerEmail) =>
      getTemplatesByTypeForUser(documentType, ownerEmail).find(
        (template) => template.active && !template.isDefault
      ) || null,
    [getTemplatesByTypeForUser]
  );

  const addTemplateForUser = useCallback(
    (ownerEmail, data = {}) => {
      const ownerKey = normalizeEmailKey(ownerEmail || userKey);
      if (!ownerKey) return null;

      const createdAt = nowISO();
      const newTemplate = normalizeTemplate(
        {
          ...data,
          id: generateId(),
          documentType: normalizeDocumentType(data.documentType),
          active: Boolean(data.active),
          isDefault: Boolean(data.isDefault),
          assignedUserEmail: ownerKey,
          createdAt,
          updatedAt: createdAt,
        },
        ownerKey
      );

      const next = updateAndPersistForUser(ownerKey, (current) => {
        const cleared = newTemplate.active
          ? current.map((template) =>
              template.documentType === newTemplate.documentType
                ? { ...template, active: false, updatedAt: nowISO() }
                : template
            )
          : current;

        return [...cleared, newTemplate];
      });

      return next ? newTemplate : null;
    },
    [updateAndPersistForUser, userKey]
  );

  const updateTemplateForUser = useCallback(
    (ownerEmail, id, updates = {}) => {
      const ownerKey = normalizeEmailKey(ownerEmail || userKey);
      if (!ownerKey || !id) return false;

      const next = updateAndPersistForUser(ownerKey, (current) => {
        const target = current.find((template) => String(template.id) === String(id));
        const nextType = normalizeDocumentType(updates.documentType || target?.documentType);
        const willBeActive = updates.active === true || (updates.active === undefined && target?.active);

        return current.map((template) => {
          if (willBeActive && template.documentType === nextType && String(template.id) !== String(id)) {
            return { ...template, active: false, updatedAt: nowISO() };
          }

          if (String(template.id) !== String(id)) return template;

          return normalizeTemplate(
            {
              ...template,
              ...updates,
              id: template.id,
              documentType: nextType,
              assignedUserEmail: ownerKey,
              createdAt: template.createdAt,
              updatedAt: nowISO(),
            },
            ownerKey
          );
        });
      });

      return Boolean(next);
    },
    [updateAndPersistForUser, userKey]
  );

  const deleteTemplateForUser = useCallback(
    (ownerEmail, id) => {
      const ownerKey = normalizeEmailKey(ownerEmail || userKey);
      if (!ownerKey || !id) return false;

      const next = updateAndPersistForUser(ownerKey, (current) =>
        current.filter((template) => String(template.id) !== String(id))
      );

      return Boolean(next);
    },
    [updateAndPersistForUser, userKey]
  );

  const setActiveTemplateForUser = useCallback(
    (ownerEmail, id, documentType) => {
      const ownerKey = normalizeEmailKey(ownerEmail || userKey);
      if (!ownerKey || !id) return false;

      const type = normalizeDocumentType(documentType);
      const next = updateAndPersistForUser(ownerKey, (current) =>
        current.map((template) =>
          template.documentType === type
            ? {
                ...template,
                active: String(template.id) === String(id),
                updatedAt: nowISO(),
              }
            : template
        )
      );

      return Boolean(next);
    },
    [updateAndPersistForUser, userKey]
  );

  const refresh = useCallback(() => {
    setLoading(true);
    loadTemplates();
  }, [loadTemplates]);

  const value = useMemo(
    () => ({
      templates,
      loading,
      error,
      addTemplate,
      updateTemplate,
      deleteTemplate,
      getTemplatesByType,
      getActiveTemplate,
      setActiveTemplate,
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
      error,
      addTemplate,
      updateTemplate,
      deleteTemplate,
      getTemplatesByType,
      getActiveTemplate,
      setActiveTemplate,
      getTemplatesForUser,
      getTemplatesByTypeForUser,
      getActiveTemplateForUser,
      addTemplateForUser,
      updateTemplateForUser,
      deleteTemplateForUser,
      setActiveTemplateForUser,
      refresh,
    ]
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
