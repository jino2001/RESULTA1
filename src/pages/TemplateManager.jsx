import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Edit3,
  Eye,
  FileText,
  Loader2,
  Paintbrush,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import Button from "../components/Button";
import { useAuth } from "../context/AuthContext";
import { useDocumentTemplates } from "../context/DocumentTemplatesContext";
import { supabase } from "../lib/supabaseClient";
import { buildDocumentHtml, renderTemplate } from "../utils/templateRenderer";
import { getSampleData } from "../utils/sampleTemplateData";
import { getDefaultTemplate } from "../templates/defaultDocumentTemplates";
import { canUseFeature } from "../utils/planFeatures";

const DOCUMENT_TYPES = [
  { value: "invoice", label: "ინვოისი" },
  { value: "act", label: "მიღება-ჩაბარების აქტი" },
  { value: "contract", label: "ხელშეკრულება" },
];

const TEMPLATE_TYPE_OPTIONS = [
  { value: "invoice", label: "ინვოისი" },
  { value: "acceptance_act", label: "მიღება-ჩაბარების აქტი" },
  { value: "reconciliation_act", label: "შედარების აქტი" },
  { value: "lease_contract", label: "იჯარის ხელშეკრულება" },
  { value: "rental_contract", label: "ქირავნობის ხელშეკრულება" },
  { value: "rental_car_contract", label: "მანქანის ქირავნობა" },
  { value: "salary_certificate", label: "ხელფასის ცნობა" },
  { value: "custom", label: "სხვა" },
];

const COMMON_PLACEHOLDERS = [
  "company.name",
  "company.code",
  "company.address",
  "company.email",
  "company.phone",
  "client.name",
  "client.code",
  "client.address",
  "client.email",
  "client.phone",
  "document.number",
  "document.date",
  "document.total",
  "document.totalWithPeriod",
  "document.pricePeriod",
  "document.pricePeriodLabel",
  "priceWithPeriod",
  "pricePeriodLabel",
  "items",
];

const ACCEPTANCE_ACT_PLACEHOLDERS = [
  "act_number",
  "act_date",
  "city",
  "provider_name",
  "provider_id",
  "provider_address",
  "provider_representative",
  "provider_phone",
  "provider_email",
  "receiver_name",
  "receiver_id",
  "receiver_address",
  "receiver_representative",
  "receiver_phone",
  "receiver_email",
  "items_table",
  "total_amount",
  "total_amount_words",
];

const RECONCILIATION_ACT_PLACEHOLDERS = [
  "company.name",
  "company.code",
  "company.address",
  "company.director",
  "client.name",
  "client.code",
  "client.address",
  "client.director",
  "document.number",
  "document.date",
  "document.balanceDate",
  "document.balanceDateText",
  "document.closingBalance",
  "document.closingBalanceWords",
  "document.notes",
];

const getPlaceholderHints = (templateType) =>
  templateType === "reconciliation_act"
    ? RECONCILIATION_ACT_PLACEHOLDERS
    : templateType === "acceptance_act" || templateType === "act"
    ? ACCEPTANCE_ACT_PLACEHOLDERS
    : COMMON_PLACEHOLDERS;

const emptyForm = (documentType = "invoice") => ({
  name: "",
  documentType,
  html: "",
  css: "",
  assignedProfileId: "",
});

const getFallbackBaseType = (templateType) => {
  if (templateType === "acceptance_act") return "act";
  if (templateType === "reconciliation_act") return "reconciliation_act";
  if (templateType !== "invoice") return "contract";
  return "invoice";
};

const logSupabaseError = (message, error) => {
  console.error(message, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
  });
};

const formatDate = (value) => {
  if (!value) return "";

  try {
    return new Date(value).toLocaleString("ka-GE", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(value);
  }
};

function FieldLabel({ icon: Icon, children }) {
  return (
    <label className="text-[10px] font-bold uppercase text-muted-foreground tracking-wider block mb-2 flex items-center gap-1.5">
      {Icon && <Icon size={12} />}
      {children}
    </label>
  );
}

function ErrorText({ children }) {
  if (!children) return null;
  return <p className="text-xs text-red-400 mt-1.5">{children}</p>;
}

export default function TemplateManager() {
  const { user, profile } = useAuth();
  const {
    templates,
    loading,
    saving,
    error,
    addTemplate,
    updateTemplate,
    deleteTemplate,
    getTemplatesByType,
    getActiveTemplate,
    setActiveTemplate,
    setDefaultTemplate,
    getTemplatesByTypeForUser,
    getActiveTemplateForUser,
    addTemplateForUser,
    updateTemplateForUser,
    deleteTemplateForUser,
    setActiveTemplateForUser,
  } = useDocumentTemplates();

  const [selectedType, setSelectedType] = useState("invoice");
  const [users, setUsers] = useState([]);
  const [selectedUserEmail, setSelectedUserEmail] = useState("");
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [selectedPreviewId, setSelectedPreviewId] = useState(null);
  const [templatesVersion, setTemplatesVersion] = useState(0);
  const isAdmin = Boolean(user?.isAdmin);
  const canManageTemplates = isAdmin || canUseFeature(profile || user, "templateManagement");
  const targetUserEmail = "";

  useEffect(() => {
    if (!isAdmin) {
      setUsers([]);
      return;
    }

    let cancelled = false;

    const loadActiveUsers = async () => {
      setUsersLoading(true);
      setUsersError("");

      try {
        const response = await supabase
          .from("profiles")
          .select("*")
          .eq("subscription_status", "active")
          .order("full_name", { ascending: true });

        if (response.error) throw response.error;

        if (!cancelled) setUsers(response.data || []);
      } catch (err) {
        logSupabaseError("Failed to load active profiles for template binding", err);
        if (!cancelled) {
          setUsers([]);
          setUsersError("აქტიური მომხმარებლების ჩატვირთვა ვერ მოხერხდა");
        }
      } finally {
        if (!cancelled) setUsersLoading(false);
      }
    };

    loadActiveUsers();

    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const selectedTypeLabel =
    TEMPLATE_TYPE_OPTIONS.find((type) => type.value === selectedType)?.label || "დოკუმენტი";

  const filteredTemplates = useMemo(
    () =>
      targetUserEmail
        ? getTemplatesByTypeForUser(selectedType, targetUserEmail)
        : getTemplatesByType(selectedType),
    [getTemplatesByType, getTemplatesByTypeForUser, selectedType, targetUserEmail, templates, templatesVersion]
  );

  const sampleData = useMemo(() => getSampleData(selectedType), [selectedType]);
  const defaultTemplate = useMemo(() => getDefaultTemplate(getFallbackBaseType(selectedType)), [selectedType]);
  const placeholderHints = useMemo(() => getPlaceholderHints(form?.documentType || selectedType), [form?.documentType, selectedType]);
  const activeTemplate = targetUserEmail
    ? getActiveTemplateForUser(selectedType, targetUserEmail)
    : getActiveTemplate(selectedType);

  const previewTemplate = useMemo(() => {
    if (form) return form;

    return (
      filteredTemplates.find((template) => String(template.id) === String(selectedPreviewId)) ||
      activeTemplate ||
      filteredTemplates[0] ||
      defaultTemplate
    );
  }, [activeTemplate, defaultTemplate, filteredTemplates, form, selectedPreviewId]);

  const renderedPreviewBody = useMemo(
    () => renderTemplate(previewTemplate?.html || "", sampleData),
    [previewTemplate?.html, sampleData]
  );

  const previewHtml = useMemo(
    () =>
      buildDocumentHtml({
        html: previewTemplate?.html || "",
        css: previewTemplate?.css || "",
        data: sampleData,
      }),
    [previewTemplate?.css, previewTemplate?.html, sampleData]
  );

  useEffect(() => {
    setForm((current) => (current ? { ...current, documentType: selectedType } : current));
    setFormErrors({});
    setSelectedPreviewId(null);
  }, [selectedType, targetUserEmail]);

  const startCreate = () => {
    const source = getDefaultTemplate(getFallbackBaseType(selectedType));

    setEditingId(null);
    setForm({
      ...emptyForm(selectedType),
      html: source.html,
      css: source.css,
    });
    setFormErrors({});
  };

  const startEdit = (template) => {
    setEditingId(template.id);
    setForm({
      name: template.name,
      documentType: template.templateType || template.documentType,
      html: template.html,
      css: template.css,
      assignedProfileId: template.assignedProfileId || "",
    });
    setFormErrors({});
    setSelectedPreviewId(template.id);
  };

  const cancelForm = () => {
    setForm(null);
    setEditingId(null);
    setFormErrors({});
  };

  const validate = () => {
    const nextErrors = {};

    if (!form?.name?.trim()) nextErrors.name = "შაბლონის სახელი სავალდებულოა";
    if (!form?.documentType) nextErrors.documentType = "დოკუმენტის ტიპი სავალდებულოა";
    if (!form?.html?.trim()) nextErrors.html = "HTML სავალდებულოა";

    setFormErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const saveTemplate = async () => {
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      documentType: form.documentType,
      templateType: form.documentType,
      html: form.html,
      css: form.css,
      isActive: true,
      isAdminTemplate: isAdmin,
      assignedProfileId: isAdmin ? form.assignedProfileId || "" : user?.id || "",
    };

    if (editingId) {
      const saved = await updateTemplate(editingId, payload);
      if (saved) {
        setTemplatesVersion((version) => version + 1);
        setSelectedType(payload.documentType);
        setSelectedPreviewId(editingId);
        cancelForm();
      }
      return;
    }

    const created = await addTemplate(payload);
    if (created) {
      setTemplatesVersion((version) => version + 1);
      setSelectedType(created.templateType || created.documentType);
      setSelectedPreviewId(created.id);
      cancelForm();
    }
  };

  const toggleActiveTemplate = async (template) => {
    const updated = await updateTemplate(template.id, {
      isActive: !template.isActive,
      active: !template.isActive,
    });
    if (!updated) return;
    setTemplatesVersion((version) => version + 1);
    setSelectedPreviewId(template.id);
  };

  const makeDefaultTemplate = async (template) => {
    const updated = await setDefaultTemplate(template.id, template.templateType || template.documentType);
    if (!updated) return;
    setTemplatesVersion((version) => version + 1);
    setSelectedPreviewId(template.id);
  };

  const removeTemplate = async (template) => {
    const confirmed = window.confirm("ნამდვილად გსურთ შაბლონის წაშლა?");
    if (!confirmed) return;

    const removed = await deleteTemplate(template.id);
    if (removed) setTemplatesVersion((version) => version + 1);
    if (removed && String(selectedPreviewId) === String(template.id)) {
      setSelectedPreviewId(null);
    }
    if (removed && String(editingId) === String(template.id)) {
      cancelForm();
    }
  };

  const updateForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFormErrors((current) => ({ ...current, [field]: "" }));
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!canManageTemplates) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="bg-card border border-border rounded-2xl p-8 max-w-lg text-center">
          <FileText className="mx-auto text-primary mb-4" size={34} />
          <h1 className="text-xl font-bold text-foreground">შაბლონების მართვა</h1>
          <p className="text-sm text-muted-foreground mt-2">
            ვიზუალური დოკუმენტის შაბლონებს მართავს ადმინისტრატორი. ხელშეკრულების მუხლები შეგიძლიათ მართოთ Documents გვერდიდან.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10 text-foreground">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">დოკუმენტის შაბლონები</h1>
          <p className="text-sm text-muted-foreground mt-1">
            მომხმარებლის დოკუმენტების ინდივიდუალური ვიზუალის მართვა
          </p>
        </div>

        <Button onClick={startCreate} className="flex items-center gap-2">
          <Plus size={16} />
          ახალი შაბლონი
        </Button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {isAdmin && (
        <section className="bg-card border border-border rounded-2xl p-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-foreground">მომხმარებელთან დაკავშირება</h2>
              <p className="text-xs text-muted-foreground mt-1">
                აირჩიე, რომელ საიტის მომხმარებელს მიენიჭოს და გამოუჩნდეს შაბლონი.
              </p>
            </div>
            <select
              value=""
              onChange={() => {}}
              className="w-full md:w-[320px] bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
            >
              {users.length === 0 && user?.email && (
                <option value={user.email}>{user.email}</option>
              )}
              {users.map((item) => (
                <option key={item.email} value={item.email}>
                  {item.name || item.email} — {item.email}
                </option>
              ))}
            </select>
          </div>
          {formErrors.user && <ErrorText>{formErrors.user}</ErrorText>}
        </section>
      )}

      <div className="bg-card border border-border rounded-2xl p-2 flex flex-col sm:flex-row gap-2">
        {TEMPLATE_TYPE_OPTIONS.map((type) => (
          <button
            key={type.value}
            type="button"
            onClick={() => setSelectedType(type.value)}
            className={`flex-1 rounded-xl px-4 py-3 text-sm font-bold transition ${
              selectedType === type.value
                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                : "text-muted-foreground hover:text-foreground hover:bg-surface"
            }`}
          >
            {type.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-foreground">{selectedTypeLabel}</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  დამატებული შაბლონები: {filteredTemplates.length}
                </p>
              </div>
              <FileText className="text-primary" size={18} />
            </div>

            <div className="p-4 space-y-3">
              {filteredTemplates.length === 0 ? (
                <div className="border border-dashed border-border rounded-2xl p-8 text-center">
                  <FileText className="mx-auto text-muted-foreground mb-3" size={28} />
                  <p className="text-sm font-semibold text-foreground">
                    ამ ტიპის შაბლონი ჯერ არ არის დამატებული
                  </p>
                  <Button onClick={startCreate} size="sm" className="mt-4 inline-flex gap-2">
                    <Plus size={14} />
                    ახალი შაბლონი
                  </Button>
                </div>
              ) : (
                filteredTemplates.map((template) => (
                  <article
                    key={template.id}
                    className={`border rounded-2xl p-4 transition ${
                      selectedPreviewId === template.id
                        ? "border-primary/60 bg-primary/5"
                        : "border-border bg-surface/40 hover:border-primary/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedPreviewId(template.id)}
                        className="text-left min-w-0"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-foreground truncate">
                            {template.name}
                          </h3>
                          {template.active && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-green-500/30 bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-400">
                              <CheckCircle2 size={11} />
                              აქტიური
                            </span>
                          )}
                          {template.isDefault && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                              default
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-2">
                          შექმნა: {formatDate(template.createdAt) || "—"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          განახლება: {formatDate(template.updatedAt) || "—"}
                        </p>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 mt-4">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => startEdit(template)}
                        className="gap-1.5"
                      >
                        <Edit3 size={13} />
                        რედაქტირება
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleActiveTemplate(template)}
                        disabled={saving || template.isFallback}
                        className="gap-1.5"
                      >
                        <CheckCircle2 size={13} />
                        გააქტიურება
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => makeDefaultTemplate(template)}
                        disabled={saving || template.isDefault || template.isFallback}
                        className="gap-1.5"
                      >
                        <CheckCircle2 size={13} />
                        default
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => removeTemplate(template)}
                        disabled={saving || template.isFallback}
                        className="gap-1.5"
                      >
                        <Trash2 size={13} />
                        წაშლა
                      </Button>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>

          {form && (
            <section className="bg-card border border-border rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    {editingId ? "შაბლონის რედაქტირება" : "ახალი შაბლონი"}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    HTML და CSS განახლდება preview-ში პირდაპირ
                  </p>
                </div>
                <Code2 className="text-primary" size={18} />
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <FieldLabel icon={FileText}>შაბლონის სახელი</FieldLabel>
                  <input
                    value={form.name}
                    onChange={(event) => updateForm("name", event.target.value)}
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                    placeholder="მაგ: თანამედროვე ინვოისი"
                  />
                  <ErrorText>{formErrors.name}</ErrorText>
                </div>

                <div>
                  <FieldLabel icon={FileText}>დოკუმენტის ტიპი</FieldLabel>
                  <select
                    value={form.documentType}
                    onChange={(event) => updateForm("documentType", event.target.value)}
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                  >
                    {TEMPLATE_TYPE_OPTIONS.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                  <ErrorText>{formErrors.documentType}</ErrorText>
                </div>

                {isAdmin && (
                  <div>
                    <FieldLabel icon={FileText}>მომხმარებელზე მიბმა</FieldLabel>
                    <select
                      value={form.assignedProfileId || ""}
                      onChange={(event) => updateForm("assignedProfileId", event.target.value)}
                      className="w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-sm text-foreground transition"
                      disabled={usersLoading}
                    >
                      <option value="">ყველა აქტიური მომხმარებელი</option>
                      {users.map((profile) => (
                        <option key={profile.id} value={profile.id}>
                          {profile.full_name || profile.company_name || profile.email || profile.id}
                          {profile.email ? ` — ${profile.email}` : ""}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">
                      არჩეული მომხმარებლისთვის შაბლონი ინახება Supabase-ში და refresh-ის შემდეგაც დარჩება.
                    </p>
                  </div>
                )}

                <div className="rounded-xl border border-border bg-surface/60 p-4">
                  <FieldLabel icon={Code2}>ცვლადები</FieldLabel>
                  <div className="flex flex-wrap gap-2">
                    {placeholderHints.map((placeholder) => (
                      <code
                        key={placeholder}
                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] text-muted-foreground"
                      >
                        {`{{${placeholder}}}`}
                      </code>
                    ))}
                  </div>
                </div>

                <div>
                  <FieldLabel icon={Code2}>HTML</FieldLabel>
                  <textarea
                    value={form.html}
                    onChange={(event) => updateForm("html", event.target.value)}
                    className="min-h-[260px] w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-xs text-foreground font-mono leading-relaxed transition resize-y"
                    spellCheck={false}
                    placeholder="<main>...</main>"
                  />
                  <ErrorText>{formErrors.html}</ErrorText>
                </div>

                <div>
                  <FieldLabel icon={Paintbrush}>CSS</FieldLabel>
                  <textarea
                    value={form.css}
                    onChange={(event) => updateForm("css", event.target.value)}
                    className="min-h-[190px] w-full bg-input border border-border rounded-xl px-4 py-3 outline-none focus:border-primary/40 text-xs text-foreground font-mono leading-relaxed transition resize-y"
                    spellCheck={false}
                    placeholder=".page { ... }"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button type="button" onClick={saveTemplate} disabled={saving} className="gap-2">
                    <Save size={15} />
                    შენახვა
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={cancelForm}
                    className="gap-2"
                  >
                    <X size={15} />
                    გაუქმება
                  </Button>
                </div>
              </div>
            </section>
          )}
        </div>

        <section className="bg-card border border-border rounded-2xl overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-border flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Eye size={16} className="text-primary" />
                ცოცხალი preview
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {filteredTemplates.length === 0 && !form
                  ? "ნაჩვენებია სისტემური default შაბლონი"
                  : "ნაჩვენებია არჩეული შაბლონი sample მონაცემებით"}
              </p>
            </div>
            <span className="rounded-full bg-surface border border-border px-3 py-1 text-[11px] font-bold text-muted-foreground">
              {selectedTypeLabel}
            </span>
          </div>

          <div className="p-4 md:p-5">
            {!renderedPreviewBody.trim() ? (
              <div className="h-[620px] border border-dashed border-border rounded-2xl flex items-center justify-center text-sm text-muted-foreground">
                Preview ცარიელია
              </div>
            ) : (
              <div className="bg-surface border border-border rounded-2xl overflow-hidden">
                <iframe
                  title="დოკუმენტის preview"
                  srcDoc={previewHtml}
                  sandbox=""
                  className="w-full h-[620px] bg-white"
                />
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
