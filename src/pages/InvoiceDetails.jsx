import { useState, useMemo, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  CreditCard,
  Calendar,
  FileText,
  Send,
  User,
  Building2,
  Mail,
  Phone,
  MapPin,
  Hash,
  Banknote,
  MessageSquare,
} from "lucide-react";

import { useInvoices } from "../context/InvoicesContext";
import { useSettings } from "../context/SettingsContext";
import { useDocumentTemplates } from "../context/DocumentTemplatesContext";
import { useFinancial } from "../context/FinancialContext";
import { useAuth } from "../context/AuthContext";
import Button from "../components/Button";
import { generateInvoicePDF } from "../pdf/invoicePdf";
import { generateAcceptanceActPDF } from "../pdf/acceptanceActPdf";
import { PDF_DESIGNS } from "../pdf/pdfDesigns";
import { isStarter999Plan, getUserPlan } from "../utils/planFeatures";
import { exportHtmlAsPdf } from "../utils/exportHtmlAsPdf";

/* â”€â”€â”€â”€â”€ UTILS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const formatCurrency = (v = 0) =>
  `â‚¾ ${Number(v || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (d) => {
  if (!d) return "â€”";
  const normalized = String(d).slice(0, 10);
  const [year, month, day] = normalized.split("-");
  if (!year || !month || !day) return String(d);
  return `${day}/${month}/${year}`;
};

const getLocalDateString = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const toLocalDate = (value) => {
  const [year, month, day] = String(value || "").split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

const AVATAR_COLORS = [
  { bg: "bg-primary/20", text: "text-primary" },
  { bg: "bg-blue-500/20", text: "text-blue-400" },
  { bg: "bg-green-500/20", text: "text-green-400" },
  { bg: "bg-orange-500/20", text: "text-orange-400" },
  { bg: "bg-pink-500/20", text: "text-pink-400" },
];

const getAvatarColor = (str) => {
  if (!str) return AVATAR_COLORS[0];
  return AVATAR_COLORS[str.charCodeAt(0) % AVATAR_COLORS.length];
};

const moneyValue = (value) =>
  `${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} â‚¾`;

const amountValue = (value) =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const invoiceNumber = (invoiceOrId) => {
  const raw =
    typeof invoiceOrId === "object"
      ? String(invoiceOrId?.invoiceNumber || invoiceOrId?.invoice_number || invoiceOrId?.id || "0001")
      : String(invoiceOrId || "0001");
  return raw.startsWith("INV-") ? raw : `INV-${raw}`;
};

const buildInvoiceTemplateData = ({ invoice, settings, total }) => ({
  company: {
    name: settings?.companyName || "",
    code: settings?.code || settings?.taxId || "",
    address: settings?.address || "",
    email: settings?.email || "",
    phone: settings?.phone || "",
    logo: settings?.logo || "",
  },
  client: {
    name: invoice?.client?.company || invoice?.client?.name || "",
    code: invoice?.client?.code || invoice?.client?.personalId || "",
    address: invoice?.client?.address || "",
    email: invoice?.client?.email || "",
    phone: invoice?.client?.phone || "",
  },
  document: {
    number: invoiceNumber(invoice),
    date: formatDate(invoice?.issueDate || invoice?.issue_date || invoice?.date || invoice?.createdAt),
    dueDate: formatDate(invoice?.dueDate),
    total: moneyValue(total),
    notes: invoice?.notes || "",
  },
  invoice: {
    number: invoiceNumber(invoice),
    date: formatDate(invoice?.issueDate || invoice?.issue_date || invoice?.date || invoice?.createdAt),
    total: moneyValue(total),
  },
  items: (invoice?.items || []).map((item) => ({
    description: item?.name || item?.product || item?.description || "",
    quantity: item?.qty || item?.quantity || 0,
    unitPrice: item?.price || item?.unitPrice || 0,
    total: Number(item?.qty || item?.quantity || 0) * Number(item?.price || item?.unitPrice || 0),
  })),
  notes: invoice?.notes || "",
});

const buildActTemplateData = ({ invoice, settings, total }) => {
  const base = buildInvoiceTemplateData({ invoice, settings, total });
  const invoiceId = String(invoice?.invoiceNumber || invoice?.invoice_number || invoice?.id || "draft");
  const actNo = invoiceId.split("-").pop();
  const provider = invoice?.supplier || {};
  const receiver = invoice?.client || {};
  const actDate = formatDate(invoice?.issueDate || invoice?.issue_date || invoice?.date || invoice?.createdAt);
  const normalizedItems = (invoice?.items || []).map((item) => {
    const quantity = item?.qty ?? item?.quantity ?? 0;
    const unitPrice = item?.price ?? item?.unitPrice ?? item?.unit_price ?? 0;
    const totalPrice =
      item?.totalPrice ??
      item?.total ??
      Number(quantity || 0) * Number(unitPrice || 0);

    return {
      name: item?.name || item?.product || item?.description || "",
      description: item?.name || item?.product || item?.description || "",
      quantity,
      unit: item?.unit || item?.unitName || item?.unit_name || "",
      unitPrice,
      totalPrice,
      total: totalPrice,
    };
  });

  return {
    ...base,
    placeholderFallback: "â€”",
    act_number: `ACT-${actNo}`,
    act_date: actDate,
    city: invoice?.city || settings?.city || settings?.companyCity || "",
    provider_name: provider.company || provider.name || settings?.companyName || "",
    provider_id:
      provider.code ||
      provider.identificationNumber ||
      provider.identification_number ||
      settings?.companyCode ||
      settings?.code ||
      settings?.taxId ||
      "",
    provider_address: provider.address || settings?.companyAddress || settings?.address || "",
    provider_representative:
      provider.representative ||
      provider.director ||
      settings?.director ||
      settings?.representative ||
      "",
    provider_phone: provider.phone || settings?.companyPhone || settings?.phone || "",
    provider_email: provider.email || settings?.companyEmail || settings?.email || "",
    receiver_name: receiver.company || receiver.name || "",
    receiver_id:
      receiver.code ||
      receiver.personalId ||
      receiver.personal_id ||
      receiver.identificationNumber ||
      receiver.identification_number ||
      "",
    receiver_address: receiver.address || "",
    receiver_representative: receiver.representative || receiver.director || "",
    receiver_phone: receiver.phone || "",
    receiver_email: receiver.email || "",
    total_amount: amountValue(total),
    total_amount_words: invoice?.totalAmountWords || invoice?.total_amount_words || "",
    items: normalizedItems,
    document: {
      ...base.document,
      number: `ACT-${actNo}`,
      dueDate: "",
      notes:
        invoice?.acceptanceClaim ||
        invoice?.claim ||
        invoice?.notes ||
        "áƒ›áƒ®áƒáƒ áƒ”áƒ”áƒ‘áƒ˜ áƒáƒ“áƒáƒ¡áƒ¢áƒ£áƒ áƒ”áƒ‘áƒ”áƒœ áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ˜áƒ¡ áƒ¡áƒ áƒ£áƒšáƒáƒ“ áƒ¨áƒ”áƒ¡áƒ áƒ£áƒšáƒ”áƒ‘áƒáƒ¡.",
    },
    invoice: {
      ...base.invoice,
      number: invoiceNumber(invoice),
    },
  };
};

/* â”€â”€â”€â”€â”€ STATUS PILL â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function StatusPill({ status, isOverdue, large }) {
  const base = large ? "px-4 py-1.5 text-xs" : "px-3 py-1 text-[10px]";
  if (isOverdue) {
    return (
      <span className={`inline-block ${base} rounded-full font-bold border border-red-500/30 bg-red-500/10 text-red-400`}>
        áƒ’áƒáƒ“áƒáƒªáƒ˜áƒšáƒ”áƒ‘áƒ£áƒšáƒ˜
      </span>
    );
  }
  if (status === "paid") {
    return (
      <span className={`inline-block ${base} rounded-full font-bold border border-green-500/30 bg-green-500/10 text-green-400`}>
        áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒšáƒ˜
      </span>
    );
  }
  return (
    <span className={`inline-block ${base} rounded-full font-bold border border-yellow-500/30 bg-yellow-500/10 text-yellow-400`}>
      áƒ›áƒáƒ¡áƒáƒšáƒáƒ“áƒœáƒ”áƒšáƒ˜
    </span>
  );
}

/* â”€â”€â”€â”€â”€ INFO ROW â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function InfoRow({ icon: Icon, label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-3 py-2 border-b border-border last:border-0">
      <Icon size={14} className="text-muted-foreground/60 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-0.5">{label}</p>
        <p className="text-sm text-foreground break-words">{value}</p>
      </div>
    </div>
  );
}

/* â”€â”€â”€â”€â”€ PARTY CARD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function PartyCard({ title, icon: Icon, color, data, avatarName }) {
  const avatar = getAvatarColor(avatarName);
  const colorMap = {
    purple: { bg: "bg-primary/10", text: "text-primary" },
    green:  { bg: "bg-green-500/10",  text: "text-green-400" },
  };
  const c = colorMap[color];

  return (
    <div className="bg-card border border-border rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${c.bg}`}>
            <Icon className={c.text} size={14} />
          </div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</h3>
        </div>
        {avatarName && (
          <div className={`h-8 w-8 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center text-sm font-bold`}>
            {avatarName[0]?.toUpperCase() || "?"}
          </div>
        )}
      </div>

      <div className="space-y-0">
        {data.map((item, i) => (
          <InfoRow key={i} icon={item.icon} label={item.label} value={item.value} />
        ))}
      </div>
    </div>
  );
}

/* â”€â”€â”€â”€â”€ MAIN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
export default function InvoiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { invoices, updateInvoice, getInvoiceById, loading, error } = useInvoices();
  const { refresh: refreshFinancial } = useFinancial();
  const { user, profile } = useAuth();
  const { settings } = useSettings();
  const { getTemplatesByType } = useDocumentTemplates();
  const [variant, setVariant] = useState("modern");
  const [detailLoading, setDetailLoading] = useState(false);
  const isStarterPlan = isStarter999Plan(getUserPlan(profile || user));

  const invoice = useMemo(
    () => invoices.find((i) => String(i.id) === String(id)),
    [invoices, id],
  );

  useEffect(() => {
    if (invoice || !id) return;

    let cancelled = false;
    setDetailLoading(true);

    getInvoiceById(id)
      .catch((err) => {
        if (!cancelled) console.error("Failed to load invoice details:", err);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [getInvoiceById, id, invoice]);

  const invoiceTemplates = useMemo(
    () => {
      if (isStarterPlan) return [];
      return getTemplatesByType("invoice").filter(
        (template) => template.html && template.isActive !== false
      );
    },
    [getTemplatesByType, isStarterPlan]
  );

  const actTemplates = useMemo(
    () => {
      if (isStarterPlan) return [];
      return getTemplatesByType("act").filter(
        (template) => template.html && template.isActive !== false
      );
    },
    [getTemplatesByType, isStarterPlan]
  );

  const selectedCustomInvoiceTemplate = useMemo(() => {
    if (!String(variant).startsWith("template:invoice:")) return null;

    const templateId = String(variant).replace("template:invoice:", "");
    return invoiceTemplates.find((template) => String(template.id) === String(templateId)) || null;
  }, [invoiceTemplates, variant]);

  const selectedCustomActTemplate = useMemo(() => {
    if (!String(variant).startsWith("template:act:")) return null;

    const templateId = String(variant).replace("template:act:", "");
    return actTemplates.find((template) => String(template.id) === String(templateId)) || null;
  }, [actTemplates, variant]);

  useEffect(() => {
    if (isStarterPlan) return;
    if (!invoice?.documentTemplateId) return;
    if (String(variant).startsWith("template:")) return;

    const exists = invoiceTemplates.some(
      (template) => String(template.id) === String(invoice.documentTemplateId)
    );
    if (exists) setVariant(`template:invoice:${invoice.documentTemplateId}`);
  }, [invoice?.documentTemplateId, invoiceTemplates, isStarterPlan, variant]);

  useEffect(() => {
    if (isStarterPlan && variant !== "minimal_indigo") {
      setVariant("minimal_indigo");
    }
  }, [isStarterPlan, variant]);

  if (loading || detailLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-foreground">
        <Clock size={42} className="text-primary/50 mb-4 animate-spin" />
        <p className="text-sm text-muted-foreground">áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜ áƒ˜áƒ¢áƒ•áƒ˜áƒ áƒ—áƒ”áƒ‘áƒ...</p>
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-foreground">
        <XCircle size={48} className="text-red-500/30 mb-4" />
        <p className="text-xl font-bold text-muted-foreground">{error || "áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜ áƒ•áƒ”áƒ  áƒ›áƒáƒ˜áƒ«áƒ”áƒ‘áƒœáƒ"}</p>
        <Button
          onClick={() => navigate("/invoices")}
          className="mt-4 bg-primary hover:bg-primary-hover"
        >
          áƒ£áƒ™áƒáƒœ áƒ“áƒáƒ‘áƒ áƒ£áƒœáƒ”áƒ‘áƒ
        </Button>
      </div>
    );
  }

  const {
    items = [],
    createdAt,
    date,
    status,
    client = {},
    subtotal = 0,
    dueDate,
    paymentMethod,
    notes,
  } = invoice;

  const today = getLocalDateString();
  const isOverdue = status !== "paid" && dueDate && dueDate < today;
  const computedSubtotal = subtotal || items.reduce((s, i) => s + (Number(i.qty || 0) * Number(i.price || 0)), 0);
  const computedTotal = computedSubtotal;
  const displayUnitPrice = (price) => Number(price || 0);
  const operationDate = date || createdAt;
  const dueDateObject = toLocalDate(dueDate);
  const todayObject = toLocalDate(today);
  const daysUntilDue =
    dueDateObject && todayObject
      ? Math.ceil((dueDateObject - todayObject) / (1000 * 60 * 60 * 24))
      : null;

  const handleStatusToggle = async () => {
    const newStatus = status === "paid" ? "unpaid" : "paid";
    await updateInvoice(invoice.id, { ...invoice, status: newStatus });
    await refreshFinancial?.();
  };

  const variants = isStarterPlan
    ? PDF_DESIGNS.filter((item) => item.id === "minimal_indigo")
    : PDF_DESIGNS;
  const builtInVariant = variants.some((item) => item.id === variant)
    ? variant
    : isStarterPlan
      ? "minimal_indigo"
      : "modern";

  const handleInvoiceExport = async () => {
    const exportTemplate = selectedCustomInvoiceTemplate;

    if (!exportTemplate?.html) {
      generateInvoicePDF(invoice, settings, builtInVariant);
      return;
    }

    try {
      const { prepareRenderedDocumentForExport } = await import(
        "../utils/getDocumentTemplateForExport"
      );
      const data = buildInvoiceTemplateData({
        invoice,
        settings,
        total: computedTotal,
      });
      const result = prepareRenderedDocumentForExport({
        documentType: "invoice",
        customTemplate: exportTemplate,
        data,
      });

      if (!result?.fullHtml) {
        generateInvoicePDF(invoice, settings, builtInVariant);
        return;
      }

      await exportHtmlAsPdf(result.fullHtml, `${invoiceNumber(invoice)}.pdf`);
    } catch (error) {
      console.error("Custom invoice template export failed:", error);
      generateInvoicePDF(invoice, settings, builtInVariant);
    }
  };

  const handleActExport = async () => {
    const exportTemplate = selectedCustomActTemplate;

    if (!exportTemplate?.html) {
      generateAcceptanceActPDF(invoice, settings, builtInVariant);
      return;
    }

    try {
      const { prepareRenderedDocumentForExport } = await import(
        "../utils/getDocumentTemplateForExport"
      );
      const data = buildActTemplateData({
        invoice,
        settings,
        total: computedTotal,
      });
      const result = prepareRenderedDocumentForExport({
        documentType: "act",
        customTemplate: exportTemplate,
        data,
      });

      if (!result?.fullHtml) {
        generateAcceptanceActPDF(invoice, settings, builtInVariant);
        return;
      }

      await exportHtmlAsPdf(result.fullHtml, `Act_${invoiceNumber(invoice)}.pdf`);
    } catch (error) {
      console.error("Custom act template export failed:", error);
      generateAcceptanceActPDF(invoice, settings, builtInVariant);
    }
  };

  const supplierData = [
    { icon: Building2, label: "áƒ™áƒáƒ›áƒžáƒáƒœáƒ˜áƒ", value: settings.companyName },
    { icon: Hash, label: "áƒ¡áƒáƒ˜áƒ“áƒ”áƒœáƒ¢. áƒ™áƒáƒ“áƒ˜", value: settings.taxId || settings.code },
    { icon: MapPin, label: "áƒ›áƒ˜áƒ¡áƒáƒ›áƒáƒ áƒ—áƒ˜", value: settings.address },
    { icon: Mail, label: "áƒ”áƒš-áƒ¤áƒáƒ¡áƒ¢áƒ", value: settings.email },
    { icon: Phone, label: "áƒ¢áƒ”áƒšáƒ”áƒ¤áƒáƒœáƒ˜", value: settings.phone },
    { icon: Banknote, label: "áƒ‘áƒáƒœáƒ™áƒ˜", value: settings.bankName },
    { icon: Banknote, label: "IBAN", value: settings.bankAccount || settings.bank },
  ].filter((d) => d.value);

  const clientData = [
    { icon: Building2, label: "áƒ™áƒáƒ›áƒžáƒáƒœáƒ˜áƒ", value: client.company },
    { icon: Hash, label: "áƒ¡áƒáƒ˜áƒ“áƒ”áƒœáƒ¢. áƒ™áƒáƒ“áƒ˜", value: client.code },
    { icon: MapPin, label: "áƒ›áƒ˜áƒ¡áƒáƒ›áƒáƒ áƒ—áƒ˜", value: client.address },
    { icon: Mail, label: "áƒ”áƒš-áƒ¤áƒáƒ¡áƒ¢áƒ", value: client.email },
    { icon: Phone, label: "áƒ¢áƒ”áƒšáƒ”áƒ¤áƒáƒœáƒ˜", value: client.phone },
  ].filter((d) => d.value);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-10 text-foreground">

      {/* â”€â”€â”€â”€â”€ HEADER â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/invoices")}
            className="p-2 bg-card border border-border rounded-xl hover:bg-surface transition"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold tracking-tight">
                áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜{" "}
                <span className="text-primary font-mono">
                  #{invoiceNumber(invoice)}
                </span>
              </h1>
              <StatusPill status={status} isOverdue={isOverdue} large />
            </div>
            <p className="text-sm text-muted-foreground mt-1">
              áƒ¨áƒ”áƒ¥áƒ›áƒœáƒ˜áƒ¡ áƒ—áƒáƒ áƒ˜áƒ¦áƒ˜: {formatDate(operationDate)}
            </p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <select
            value={variant}
            onChange={(e) => setVariant(e.target.value)}
            className="bg-card border border-border rounded-xl px-3 py-2 text-xs outline-none focus:border-primary/40 cursor-pointer"
          >
            {variants.map((v) => (
              <option key={v.id} value={v.id} className="bg-slate-900">
                {v.label}
              </option>
            ))}
            {invoiceTemplates.length > 0 && (
              <optgroup label="áƒ©áƒ”áƒ›áƒ˜ áƒ˜áƒœáƒ•áƒáƒ˜áƒ¡áƒ˜áƒ¡ áƒ¨áƒáƒ‘áƒšáƒáƒœáƒ”áƒ‘áƒ˜" className="bg-slate-900">
                {invoiceTemplates.map((template) => (
                  <option
                    key={template.id}
                    value={`template:invoice:${template.id}`}
                    className="bg-slate-900"
                  >
                    {template.name}
                  </option>
                ))}
              </optgroup>
            )}
            {actTemplates.length > 0 && (
              <optgroup label="áƒ©áƒ”áƒ›áƒ˜ áƒáƒ¥áƒ¢áƒ˜áƒ¡ áƒ¨áƒáƒ‘áƒšáƒáƒœáƒ”áƒ‘áƒ˜" className="bg-slate-900">
                {actTemplates.map((template) => (
                  <option
                    key={template.id}
                    value={`template:act:${template.id}`}
                    className="bg-slate-900"
                  >
                    {template.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <Button
            onClick={handleActExport}
            className="bg-card border border-border hover:bg-border text-foreground flex items-center gap-2"
          >
            <FileText size={14} /> áƒ›áƒ˜áƒ¦áƒ”áƒ‘áƒ-áƒ©áƒáƒ‘áƒáƒ áƒ”áƒ‘áƒ˜áƒ¡ áƒáƒ¥áƒ¢áƒ˜
          </Button>
          <Button
            onClick={handleInvoiceExport}
            className="bg-primary hover:bg-primary-hover text-primary-foreground flex items-center gap-2"
          >
            <Download size={14} /> áƒ”áƒ¥áƒ¡áƒžáƒáƒ áƒ¢áƒ˜
          </Button>
        </div>
      </div>

      {/* â”€â”€â”€â”€â”€ TOP SUMMARY CARDS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total */}
        <div className={`rounded-2xl p-5 border ${
          isOverdue
            ? "bg-red-500/5 border-red-500/20"
            : status === "paid"
            ? "bg-green-500/5 border-green-500/20"
            : "bg-card border-border"
        }`}>
          <div className="flex items-start justify-between mb-3">
            <div className={`p-2 rounded-xl ${
              status === "paid"
                ? "bg-green-500/10 text-green-400"
                : isOverdue
                ? "bg-red-500/10 text-red-400"
                : "bg-primary/10 text-primary"
            }`}>
              <Banknote size={16} />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">
            áƒ¯áƒáƒ›áƒ£áƒ áƒ˜ áƒ—áƒáƒœáƒ®áƒ
          </p>
          <h3 className={`text-2xl font-black font-mono ${
            status === "paid"
              ? "text-green-400"
              : isOverdue
              ? "text-red-400"
              : "text-foreground"
          }`}>
            {formatCurrency(computedTotal)}
          </h3>
          <p className="text-[10px] text-muted-foreground mt-1">
            {items.length} áƒžáƒáƒ–áƒ˜áƒªáƒ˜áƒ
          </p>
        </div>

        {/* Due Date */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-start justify-between mb-3">
            <div className={`p-2 rounded-xl ${
              isOverdue ? "bg-red-500/10 text-red-400" : "bg-surface text-foreground"
            }`}>
              <Calendar size={16} />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">
            áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒ¡ áƒ•áƒáƒ“áƒ
          </p>
          <h3 className={`text-lg font-bold ${
            isOverdue ? "text-red-400" : "text-foreground"
          }`}>
            {formatDate(dueDate)}
          </h3>
          {daysUntilDue !== null && status !== "paid" && (
            <p className={`text-[10px] mt-1 font-bold ${
              daysUntilDue < 0
                ? "text-red-400"
                : daysUntilDue <= 7
                ? "text-yellow-400"
                : "text-muted-foreground"
            }`}>
              {daysUntilDue < 0
                ? `${Math.abs(daysUntilDue)} áƒ“áƒ¦áƒ” áƒ’áƒáƒ“áƒáƒªáƒ˜áƒšáƒ”áƒ‘áƒ£áƒšáƒ˜`
                : daysUntilDue === 0
                ? "áƒ“áƒ¦áƒ”áƒ¡"
                : `${daysUntilDue} áƒ“áƒ¦áƒ”áƒ¨áƒ˜`}
            </p>
          )}
        </div>

        {/* Payment Method */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-start justify-between mb-3">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <CreditCard size={16} />
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">
            áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ˜áƒ¡ áƒ›áƒ”áƒ—áƒáƒ“áƒ˜
          </p>
          <h3 className="text-lg font-bold text-foreground">
            {paymentMethod || "áƒ’áƒáƒ“áƒáƒ áƒ˜áƒªáƒ®áƒ•áƒ"}
          </h3>
        </div>
      </div>

      {/* â”€â”€â”€â”€â”€ STATUS TOGGLE BUTTON â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <button
        onClick={handleStatusToggle}
        className={`w-full py-4 rounded-2xl font-bold text-sm transition-all active:scale-[0.995] flex items-center justify-center gap-2 ${
          status === "paid"
            ? "bg-surface border border-border text-foreground hover:bg-border"
            : "bg-success hover:bg-success/90 text-primary-foreground shadow-lg shadow-green-500/20"
        }`}
      >
        {status === "paid" ? (
          <>
            <Clock size={16} /> áƒ›áƒáƒœáƒ˜áƒ¨áƒœáƒ” áƒ’áƒáƒ“áƒáƒ£áƒ®áƒ“áƒ”áƒšáƒáƒ“
          </>
        ) : (
          <>
            <CheckCircle2 size={16} /> áƒ“áƒáƒáƒ“áƒáƒ¡áƒ¢áƒ£áƒ áƒ” áƒ’áƒáƒ“áƒáƒ®áƒ“áƒ
          </>
        )}
      </button>

      {/* â”€â”€â”€â”€â”€ PARTIES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <PartyCard
          title="áƒ’áƒáƒ›áƒáƒ›áƒ’áƒ–áƒáƒ•áƒœáƒ˜ (áƒ—áƒ¥áƒ•áƒ”áƒœ)"
          icon={User}
          color="purple"
          data={supplierData}
          avatarName={settings.companyName}
        />
        <PartyCard
          title="áƒ›áƒ˜áƒ›áƒ¦áƒ”áƒ‘áƒ˜ (áƒ™áƒšáƒ˜áƒ”áƒœáƒ¢áƒ˜)"
          icon={Building2}
          color="green"
          data={clientData}
          avatarName={client.company}
        />
      </div>

      {/* â”€â”€â”€â”€â”€ ITEMS TABLE â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h3 className="text-sm font-bold">áƒ›áƒáƒ›áƒ¡áƒáƒ®áƒ£áƒ áƒ”áƒ‘áƒ˜áƒ¡ áƒ áƒ”áƒ”áƒ¡áƒ¢áƒ áƒ˜</h3>
          <span className="text-xs text-muted-foreground font-mono">
            {items.length} áƒžáƒáƒ–áƒ˜áƒªáƒ˜áƒ
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-surface border-b border-border">
              <tr>
                <th className="px-6 py-3 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ“áƒáƒ¡áƒáƒ®áƒ”áƒšáƒ”áƒ‘áƒ
                </th>
                <th className="px-6 py-3 text-center text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ áƒáƒáƒ“áƒ”áƒœáƒáƒ‘áƒ
                </th>
                <th className="px-6 py-3 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ”áƒ áƒ—. áƒ¤áƒáƒ¡áƒ˜
                </th>
                <th className="px-6 py-3 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                  áƒ¯áƒáƒ›áƒ˜
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center text-muted-foreground text-sm">
                    áƒžáƒáƒ–áƒ˜áƒªáƒ˜áƒ áƒáƒ  áƒáƒ áƒ˜áƒ¡
                  </td>
                </tr>
              ) : (
                items.map((item, i) => (
                  <tr key={i} className="hover:bg-surface/50 transition">
                    <td className="px-6 py-4">
                      <p className="text-sm font-medium text-foreground">
                        {item.name || item.product || "â€”"}
                      </p>
                      {item.unit && (
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          áƒ”áƒ áƒ—áƒ”áƒ£áƒšáƒ˜: {item.unit}
                        </p>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-block bg-surface px-2.5 py-1 rounded-lg font-mono text-xs text-foreground">
                        {item.qty}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right text-sm text-muted-foreground font-mono">
                      {formatCurrency(displayUnitPrice(item.price))}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <span className="text-sm font-bold text-foreground font-mono">
                        {formatCurrency(Number(item.qty || 0) * displayUnitPrice(item.price))}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="border-t border-border px-6 py-5 bg-surface">
          <div className="flex flex-col items-end gap-3">
            <div className="flex justify-between w-full md:w-64 items-center">
              <span className="text-xs uppercase tracking-wider text-muted-foreground">
                áƒ¡áƒ£áƒš áƒ’áƒáƒ“áƒáƒ¡áƒáƒ®áƒ“áƒ”áƒšáƒ˜:
              </span>
              <span className="text-2xl font-black text-primary font-mono">
                {formatCurrency(computedTotal)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* â”€â”€â”€â”€â”€ NOTES â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {notes && (
        <div className="bg-card border border-border rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1.5 rounded-lg bg-yellow-500/10">
              <MessageSquare className="text-yellow-400" size={14} />
            </div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              áƒ¨áƒ”áƒœáƒ˜áƒ¨áƒ•áƒœáƒ
            </h3>
          </div>
          <p className="text-sm text-white/80 leading-relaxed pl-9 border-l-2 border-yellow-500/20 py-1">
            {notes}
          </p>
        </div>
      )}
    </div>
  );
}
