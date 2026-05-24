// ===================== Documents.jsx (Redesigned) =====================
import { useState, useEffect, useMemo } from "react";
import Button from "../components/Button";
import ContractBuilder from "../components/contracts/ContractBuilder";

import { generateSalaryPDF } from "../pdf/salaryCertificatePdf";
import { generateRentalPDF } from "../pdf/rentalContractPdf";
import { generateRentalCarPDF } from "../pdf/rentalCarContractPdf";
import { generateLeaseContractPDF } from "../pdf/leaseContractPdf";
import { generateReconciliationActPDF } from "../pdf/reconciliationActPdf";
import { generateAcceptanceActPDF } from "../pdf/acceptanceActPdf";
import { PDF_DESIGNS } from "../pdf/pdfDesigns";
import { useDocumentTemplates } from "../context/DocumentTemplatesContext";
import { useAuth } from "../context/AuthContext";
import { exportHtmlAsPdf } from "../utils/exportHtmlAsPdf";

import {
  Trash2,
  FileText,
  Briefcase,
  Home,
  Car,
  Plus,
  ChevronRight,
  Eye,
  Download,
  Clock,
  CheckCircle2,
  Sparkles,
  ArrowLeft,
} from "lucide-react";
import { useSettings } from "../context/SettingsContext";
import {
  DOC_TYPE_TO_CONTRACT_LIBRARY_TYPE,
  createEmptyContractArticle,
  normalizeContractArticles,
  toPdfContractArticles,
} from "../utils/contractArticles";

/* ───── UTILS ───────────────────────────────────────────── */
const formatDate = (d) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleString("ka-GE", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch {
    return String(d);
  }
};

const moneyValue = (value) => `${Number(value || 0).toFixed(2)} ₾`;
const amountValue = (value) => Number(value || 0).toFixed(2);
const RENT_PRICE_PERIOD_OPTIONS = [
  { value: "monthly", label: "თვიურად" },
  { value: "daily", label: "დღიურად" },
];

const getRentPricePeriodLabel = (period) =>
  RENT_PRICE_PERIOD_OPTIONS.find((option) => option.value === period)?.label ||
  RENT_PRICE_PERIOD_OPTIONS[0].label;

const formatReconciliationDateText = (value) => {
  if (!value) return "20__ წლის __/__";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()} წლის ${day}/${month}`;
};

const createAcceptanceItem = () => ({
  id: crypto.randomUUID?.() || Date.now(),
  name: "",
  quantity: 1,
  unit: "ცალი",
  unitPrice: "",
});

const calculateAcceptanceItemTotal = (item = {}) =>
  Number(item.quantity || 0) * Number(item.unitPrice || 0);

const formatClauseNotes = (clauses = []) =>
  clauses
    .map((clause) => {
      const subClauses = (clause.clauses || clause.subClauses || [])
        .map((subClause, subIndex) => `  ${subIndex + 1}. ${subClause.text || subClause.content || ""}`)
        .join("\n");
      return [`${clause.title}:`, subClauses].filter(Boolean).join("\n");
    })
    .join("\n\n");

const buildContractTemplateData = ({ data = {}, settings = {}, clauses = [], type = "rental" }) => {
  const isCar = type === "rentalCar";
  const isLease = type === "lease";
  const subject = isCar ? data.carInfo : data.propertyAddress;
  const title = isCar
    ? "ავტომობილის ქირავნობა"
    : isLease
      ? "იჯარის ხელშეკრულება"
      : "უძრავი ქონების ქირავნობა";
  const pricePeriod = data.pricePeriod || "monthly";
  const pricePeriodLabel = getRentPricePeriodLabel(pricePeriod);
  const priceWithPeriod = `${moneyValue(data.price)} ${pricePeriodLabel}`;

  return {
    company: {
      name: settings.companyName || data.landlordName || data.lessorName || "",
      code: settings.code || settings.taxId || data.landlordId || data.lessorId || "",
      address: settings.address || data.landlordAddress || data.lessorAddress || "",
      email: settings.email || "",
      phone: settings.phone || "",
      logo: settings.logo || "",
    },
    client: {
      name: data.tenantName || data.lesseeName || "",
      code: data.tenantId || data.lesseeId || "",
      address: data.tenantAddress || data.lesseeAddress || "",
      email: "",
      phone: "",
    },
    document: {
      number: `CON-${Date.now()}`,
      date: new Date().toLocaleDateString("ka-GE"),
      dueDate: data.duration || "",
      total: moneyValue(data.price),
      totalWithPeriod: priceWithPeriod,
      pricePeriod,
      pricePeriodLabel,
      notes: formatClauseNotes(clauses),
    },
    invoice: {
      number: "",
      date: "",
      total: moneyValue(data.price),
      totalWithPeriod: priceWithPeriod,
      pricePeriod,
      pricePeriodLabel,
    },
    items: [
      {
        description: `${title}${subject ? ` - ${subject}` : ""}`,
        quantity: 1,
        unitPrice: Number(data.price || 0),
        total: Number(data.price || 0),
        pricePeriod,
        pricePeriodLabel,
      },
    ],
    pricePeriod,
    pricePeriodLabel,
    priceWithPeriod,
    notes: formatClauseNotes(clauses),
    clauses,
  };
};

const buildSalaryTemplateData = ({ data = {}, settings = {} }) => ({
  company: {
    name: settings.companyName || "",
    code: settings.companyCode || settings.code || settings.taxId || "",
    address: settings.companyAddress || settings.address || "",
    email: settings.companyEmail || settings.email || "",
    phone: settings.companyPhone || settings.phone || "",
  },
  client: {
    name: data.fullName || "",
    code: data.personalId || "",
    address: "",
    email: "",
    phone: "",
  },
  document: {
    number: `SAL-${Date.now()}`,
    date: new Date().toLocaleDateString("ka-GE"),
    total: moneyValue(data.salary),
    totalWords: data.salaryWords || "",
    salaryWords: data.salaryWords || "",
    notes: "",
  },
  invoice: {
    number: "",
    date: new Date().toLocaleDateString("ka-GE"),
    total: moneyValue(data.salary),
    totalWords: data.salaryWords || "",
  },
  items: [
    {
      description: `${data.position || "თანამშრომელი"} - ${data.fullName || ""}`,
      quantity: 1,
      unitPrice: Number(data.salary || 0),
      total: Number(data.salary || 0),
    },
  ],
});

const buildReconciliationTemplateData = ({ data = {}, settings = {} }) => ({
  company: {
    name: data.partyAName || data.companyName || settings.companyName || "",
    code: data.partyACode || settings.companyCode || settings.code || settings.taxId || "",
    address: data.partyAAddress || settings.companyAddress || settings.address || "",
    email: settings.companyEmail || settings.email || "",
    phone: settings.companyPhone || settings.phone || "",
    director: data.partyADirector || settings.director || settings.representative || "",
  },
  client: {
    name: data.partyBName || data.counterpartyName || data.clientName || "",
    code: data.partyBCode || data.counterpartyCode || data.clientCode || "",
    address: data.partyBAddress || data.counterpartyAddress || "",
    email: "",
    phone: "",
    director: data.partyBDirector || "",
  },
  document: {
    number: `REC-${Date.now()}`,
    date: new Date().toLocaleDateString("ka-GE"),
    total: moneyValue(data.closingBalance || data.balance || data.amount),
    notes: data.notes || "",
    balanceDate: data.balanceDate || data.periodEnd || data.periodStart || "",
    balanceDateText: formatReconciliationDateText(data.balanceDate || data.periodEnd || data.periodStart),
    periodStart: data.periodStart || data.balanceDate || "",
    periodEnd: data.periodEnd || data.balanceDate || "",
    openingBalance: moneyValue(data.openingBalance),
    debitTurnover: moneyValue(data.debitTurnover),
    creditTurnover: moneyValue(data.creditTurnover),
    closingBalance: moneyValue(data.closingBalance || data.balance || data.amount),
    closingBalanceWords: data.closingBalanceWords || data.amountWords || "__________",
  },
  invoice: {
    number: "",
    date: new Date().toLocaleDateString("ka-GE"),
    total: moneyValue(data.closingBalance || data.balance || data.amount),
    totalWords: data.closingBalanceWords || data.amountWords || "",
  },
  items: [
    {
      description: data.description || "შედარების აქტით დადასტურებული დავალიანება",
      quantity: 1,
      unitPrice: Number(data.closingBalance || data.balance || data.amount || 0),
      total: Number(data.closingBalance || data.balance || data.amount || 0),
    },
  ],
});

const buildAcceptanceTemplateData = ({ data = {}, settings = {} }) => {
  const items = (data.items || []).map((item) => {
    const totalPrice = calculateAcceptanceItemTotal(item);

    return {
      name: item.name || "",
      description: item.name || "",
      quantity: item.quantity || "",
      unit: item.unit || "",
      unitPrice: item.unitPrice || "",
      totalPrice,
      total: totalPrice,
    };
  });
  const total = items.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0);
  const actNumber = data.actNumber || `ACT-${Date.now()}`;
  const actDate = data.actDate || new Date().toLocaleDateString("ka-GE");

  return {
    placeholderFallback: "—",
    act_number: actNumber,
    act_date: actDate,
    city: data.city || settings.city || settings.companyCity || "",
    provider_name: data.providerName || settings.companyName || "",
    provider_id: data.providerId || settings.companyCode || settings.code || settings.taxId || "",
    provider_address: data.providerAddress || settings.companyAddress || settings.address || "",
    provider_representative: data.providerRepresentative || settings.director || settings.representative || "",
    provider_phone: data.providerPhone || settings.companyPhone || settings.phone || "",
    provider_email: data.providerEmail || settings.companyEmail || settings.email || "",
    receiver_name: data.receiverName || "",
    receiver_id: data.receiverId || "",
    receiver_address: data.receiverAddress || "",
    receiver_representative: data.receiverRepresentative || "",
    receiver_phone: data.receiverPhone || "",
    receiver_email: data.receiverEmail || "",
    total_amount: amountValue(total),
    total_amount_words: data.totalAmountWords || "",
    company: {
      name: data.providerName || settings.companyName || "",
      code: data.providerId || settings.companyCode || settings.code || settings.taxId || "",
      address: data.providerAddress || settings.companyAddress || settings.address || "",
      email: data.providerEmail || settings.companyEmail || settings.email || "",
      phone: data.providerPhone || settings.companyPhone || settings.phone || "",
      director: data.providerRepresentative || settings.director || settings.representative || "",
    },
    client: {
      name: data.receiverName || "",
      code: data.receiverId || "",
      address: data.receiverAddress || "",
      email: data.receiverEmail || "",
      phone: data.receiverPhone || "",
      director: data.receiverRepresentative || "",
    },
    document: {
      number: actNumber,
      date: actDate,
      total: moneyValue(total),
      notes: "",
    },
    invoice: {
      number: actNumber,
      date: actDate,
      total: moneyValue(total),
    },
    items,
  };
};

const DOC_TEMPLATES = [
  {
    type: "acceptance",
    title: "მიღება-ჩაბარების აქტი",
    description: "საქონლის, მომსახურების ან შესრულებული სამუშაოს ჩაბარების პროფესიული აქტი",
    icon: FileText,
    color: "green",
  },
  {
    type: "salary",
    title: "ხელფასის ცნობა",
    description: "თანამშრომლის ხელფასის დამადასტურებელი ცნობა",
    icon: Briefcase,
    color: "purple",
  },
  {
    type: "rental",
    title: "უძრავი ქონების ქირავნობა",
    description: "ბინის, სახლის ან კომერციული ფართის ქირავნობის ხელშეკრულება",
    icon: Home,
    color: "blue",
  },
  {
    type: "rentalCar",
    title: "მანქანის ქირავნობა",
    description: "სატრანსპორტო საშუალების ქირავნობის ხელშეკრულება",
    icon: Car,
    color: "green",
  },
  {
    type: "lease",
    title: "იჯარის ხელშეკრულება",
    description: "კომერციული ფართის ან სხვა ქონების იჯარის პირველადი ხელშეკრულება",
    icon: Home,
    color: "orange",
  },
  {
    type: "reconciliation",
    title: "შედარების აქტი",
    description: "მხარეებს შორის ბრუნვების და ნაშთების შედარების აქტი",
    icon: FileText,
    color: "blue",
  },
];

const DOC_LABELS = {
  acceptance: "მიღება-ჩაბარების აქტი",
  salary: "ხელფასის ცნობა",
  rental: "უძრავი ქონების ქირავნობა",
  rentalCar: "მანქანის ქირავნობა",
  lease: "იჯარის ხელშეკრულება",
  reconciliation: "შედარების აქტი",
};

const DOCUMENT_TYPE_TO_TEMPLATE_TYPE = {
  acceptance: "acceptance_act",
  salary: "salary_certificate",
  rental: "rental_contract",
  rentalCar: "rental_car_contract",
  lease: "lease_contract",
  reconciliation: "reconciliation_act",
};

const TEMPLATE_TYPE_TO_DOCUMENT_TYPE = Object.entries(DOCUMENT_TYPE_TO_TEMPLATE_TYPE).reduce(
  (acc, [documentType, templateType]) => ({
    ...acc,
    [templateType]: documentType,
  }),
  {},
);

const documentsStorageKey = (userId) => `documents:${userId}`;

const safeParseDocuments = (value) => {
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const getStoredDocuments = (userId) => {
  if (!userId) return [];
  return safeParseDocuments(localStorage.getItem(documentsStorageKey(userId)));
};

const getDocHistoryType = (doc = {}) => {
  const rawType =
    doc.type ||
    doc.document_type ||
    doc.documentType ||
    doc.document_key ||
    doc.documentKey ||
    doc.template_type ||
    doc.templateType ||
    "";

  return TEMPLATE_TYPE_TO_DOCUMENT_TYPE[rawType] || rawType;
};

const COLOR_MAP = {
  purple: { bg: "bg-primary/10", border: "border-primary/30", text: "text-primary", gradient: "from-primary/20 to-purple-500/5" },
  blue:   { bg: "bg-blue-500/10",   border: "border-blue-500/30",   text: "text-blue-400",   gradient: "from-blue-500/20 to-blue-500/5" },
  green:  { bg: "bg-green-500/10",  border: "border-green-500/30",  text: "text-green-400",  gradient: "from-green-500/20 to-green-500/5" },
  orange: { bg: "bg-orange-500/10", border: "border-orange-500/30", text: "text-orange-400", gradient: "from-orange-500/20 to-orange-500/5" },
};

/* ───── KPI CARD ────────────────────────────────────────── */
function KpiCard({ title, value, subtitle, icon: Icon, color = "purple" }) {
  const c = COLOR_MAP[color];
  return (
    <div className="bg-card border border-border rounded-2xl p-5 hover:border-border transition-all">
      <div className="flex items-start justify-between mb-4">
        <div className={`p-3 rounded-xl ${c.bg}`}>
          <Icon className={c.text} size={18} />
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider mb-1">{title}</p>
      <h3 className={`text-3xl font-black ${c.text}`}>{value}</h3>
      {subtitle && (
        <p className="text-[10px] text-muted-foreground mt-1">{subtitle}</p>
      )}
    </div>
  );
}

/* ───── TEMPLATE CARD ───────────────────────────────────── */
function TemplateCard({ template, onClick }) {
  const { icon: Icon, title, description, color } = template;
  const c = COLOR_MAP[color];

  return (
    <button
      onClick={onClick}
      className={`text-left bg-card border ${c.border} border-opacity-40 rounded-2xl p-5 hover:border-opacity-100 hover:bg-gradient-to-br ${c.gradient} transition-all group`}
    >
      <div className="flex items-start justify-between mb-4">
        <div className={`p-3 rounded-xl ${c.bg}`}>
          <Icon className={c.text} size={22} />
        </div>
      </div>
      <h3 className="text-base font-bold text-foreground mb-1">{title}</h3>
      <p className="text-xs text-muted-foreground mb-4 line-clamp-2">{description}</p>
      <div className={`flex items-center gap-1 ${c.text} text-xs font-bold group-hover:gap-2 transition-all`}>
        შექმნა <ChevronRight size={14} />
      </div>
    </button>
  );
}

/* ───── MAIN ────────────────────────────────────────────── */
export default function Documents() {
  const { settings } = useSettings();
  const { user } = useAuth();
  const { getTemplatesByType, getActiveTemplate } = useDocumentTemplates();

  const [docType, setDocType] = useState("");
  const [documents, setDocuments] = useState([]);
  const [pdfVariant, setPdfVariant] = useState("modern");

  const contractTemplates = useMemo(
    () => {
      const templateType = DOCUMENT_TYPE_TO_TEMPLATE_TYPE[docType];
      if (!templateType) return [];

      return getTemplatesByType(templateType).filter(
        (template) =>
          template.html &&
          template.isActive !== false
      );
    },
    [docType, getTemplatesByType]
  );

  const selectedContractTemplate = useMemo(() => {
    const activeTemplate = getActiveTemplate?.(DOCUMENT_TYPE_TO_TEMPLATE_TYPE[docType]);
    if (!String(pdfVariant).startsWith("template:document:")) {
      if (docType === "acceptance") return activeTemplate?.html ? activeTemplate : null;
      return ["rental", "rentalCar", "lease"].includes(docType) && activeTemplate?.html && !activeTemplate.isFallback
        ? activeTemplate
        : null;
    }

    const templateId = String(pdfVariant).replace("template:document:", "");
    return (
      contractTemplates.find((template) => String(template.id) === String(templateId)) || null
    );
  }, [contractTemplates, docType, getActiveTemplate, pdfVariant]);

  const builtInPdfVariant = PDF_DESIGNS.some((design) => design.id === pdfVariant)
    ? pdfVariant
    : "modern";

  useEffect(() => {
    if (String(pdfVariant).startsWith("template:document:") && !selectedContractTemplate) {
      setPdfVariant("modern");
    }
  }, [docType, pdfVariant, selectedContractTemplate]);

  const [salaryForm, setSalaryForm] = useState({
    fullName: "", personalId: "", position: "", salary: "", salaryWords: "",
  });

  const [acceptanceForm, setAcceptanceForm] = useState({
    actNumber: `ACT-${new Date().getFullYear()}-001`,
    actDate: new Date().toISOString().slice(0, 10),
    city: "თბილისი",
    providerName: "",
    providerId: "",
    providerAddress: "",
    providerRepresentative: "",
    providerPhone: "",
    providerEmail: "",
    receiverName: "",
    receiverId: "",
    receiverAddress: "",
    receiverRepresentative: "",
    receiverPhone: "",
    receiverEmail: "",
    totalAmountWords: "",
    items: [createAcceptanceItem()],
  });

  const [rentalForm, setRentalForm] = useState({
    landlordName: "", landlordId: "", landlordAddress: "",
    tenantName: "", tenantId: "", tenantAddress: "",
    propertyAddress: "", startDate: "", duration: "", price: "", pricePeriod: "monthly",
  });

  const [rentalCarForm, setRentalCarForm] = useState({
    landlordName: "", landlordId: "", landlordAddress: "",
    tenantName: "", tenantId: "", tenantAddress: "",
    carInfo: "", startDate: "", duration: "", price: "", pricePeriod: "monthly",
  });

  const [leaseForm, setLeaseForm] = useState({
    lessorName: "", lessorId: "", lessorAddress: "",
    lesseeName: "", lesseeId: "", lesseeAddress: "",
    propertyAddress: "", purpose: "", duration: "",
    price: "", pricePeriod: "monthly", paymentDay: "", deposit: "",
  });

  const [reconciliationForm, setReconciliationForm] = useState({
    partyAName: "", partyACode: "", partyAAddress: "", partyADirector: "",
    partyBName: "", partyBCode: "", partyBAddress: "", partyBDirector: "",
    balanceDate: "", periodStart: "", periodEnd: "",
    openingBalance: "", debitTurnover: "", creditTurnover: "", closingBalance: "", closingBalanceWords: "",
    notes: "",
  });

  const defaultRentalClauses = useMemo(
    () => [
      { id: Date.now() + 1, title: "ხელშეკრულების საგანი", content: "გამქირავებელი გადასცემს დამქირავებელს სარგებლობაში ხელშეკრულებით განსაზღვრულ ქონებას და დამქირავებელი იღებს ვალდებულებას გადაიხადოს ქირავნობის თანხა შეთანხმებული პირობებით." },
      { id: Date.now() + 2, title: "ვადა", content: "ხელშეკრულება ძალაში შედის ხელმოწერის დღიდან და მოქმედებს მხარეთა მიერ შეთანხმებული ვადით. ვადის გასვლის შემდეგ შესაძლებელია გაგრძელება მხარეთა წერილობითი შეთანხმებით." },
      { id: Date.now() + 3, title: "გადასახდელები და გადახდის წესი", content: "დამქირავებელი იხდის ქირავნობის თანხას შეთანხმებული პერიოდულობით. გადახდა წარმოებს ნაღდი ანგარიშსწორებით ან საბანკო გადარიცხვით, მხარეთა შეთანხმების შესაბამისად." },
      { id: Date.now() + 4, title: "მხარეთა უფლებები და ვალდებულებები", content: "მხარეები ვალდებულნი არიან დაიცვან ხელშეკრულებით გათვალისწინებული პირობები, უზრუნველყონ ქონების მიზნობრივი გამოყენება და თავი შეიკავონ ისეთი ქმედებებისგან, რაც გამოიწვევს ზიანს." },
      { id: Date.now() + 5, title: "დავების გადაწყვეტა", content: "მხარეთა შორის წარმოშობილი დავა გადაწყდება მოლაპარაკების გზით. შეთანხმების მიუღწევლობის შემთხვევაში დავა განიხილება საქართველოს მოქმედი კანონმდებლობით დადგენილი წესით." },
    ],
    [],
  );

  const defaultRentalCarClauses = useMemo(
    () => [
      { id: Date.now() + 11, title: "ხელშეკრულების საგანი", content: "გამქირავებელი გადასცემს დამქირავებელს დროებით სარგებლობაში სატრანსპორტო საშუალებას, ხოლო დამქირავებელი იღებს ვალდებულებას გამოიყენოს იგი დანიშნულებისამებრ და გადაიხადოს ქირავნობის საფასური." },
      { id: Date.now() + 12, title: "მანქანის გამოყენების წესები", content: "დამქირავებელი ვალდებულია დაიცვას საგზაო მოძრაობის წესები, არ გადასცეს მანქანა მესამე პირს გამქირავებლის წერილობითი თანხმობის გარეშე და უზრუნველყოს მანქანის სათანადო მოვლა." },
      { id: Date.now() + 13, title: "ვადა და დაბრუნება", content: "ქირავნობის ვადის დასრულებისთანავე დამქირავებელი აბრუნებს მანქანას გამქირავებელს შეთანხმებულ ადგილზე და მდგომარეობაში, ბუნებრივი ცვეთის გათვალისწინებით." },
      { id: Date.now() + 14, title: "გადასახდელები", content: "დამქირავებელი იხდის ქირავნობის საფასურს შეთანხმებული პირობებით. დამატებითი ხარჯები (ჯარიმა, პარკირება და სხვა) ეკისრება დამქირავებელს, თუ სხვა რამ არ არის შეთანხმებული." },
      { id: Date.now() + 15, title: "დავების გადაწყვეტა", content: "დავა გადაწყდება მოლაპარაკებით; შეთანხმების მიუღწევლობის შემთხვევაში — საქართველოს კანონმდებლობის შესაბამისად." },
    ],
    [],
  );

  const refinedRentalClauses = useMemo(
    () => [
      {
        id: Date.now() + 201,
        title: "ხელშეკრულების საგანი",
        content:
          "გამქირავებელი გადასცემს დამქირავებელს დროებით სარგებლობაში ხელშეკრულებაში მითითებულ ქონებას, ხოლო დამქირავებელი იღებს ვალდებულებას გამოიყენოს ქონება დანიშნულებისამებრ და გადაიხადოს შეთანხმებული ქირა დადგენილი წესით.",
      },
      {
        id: Date.now() + 202,
        title: "ქირავნობის ვადა",
        content:
          "ხელშეკრულება ძალაში შედის მხარეთა ხელმოწერის დღიდან და მოქმედებს მხარეთა მიერ შეთანხმებული ვადით. ვადის გაგრძელება ან პირობების შეცვლა დასაშვებია მხოლოდ მხარეთა შეთანხმებით.",
      },
      {
        id: Date.now() + 203,
        title: "ქირა და ანგარიშსწორება",
        content:
          "დამქირავებელი ვალდებულია გადაიხადოს ქირა შეთანხმებული ოდენობითა და პერიოდულობით. ანგარიშსწორება ხორციელდება ნაღდი ანგარიშსწორებით ან საბანკო გადარიცხვით, მხარეთა შეთანხმების შესაბამისად.",
      },
      {
        id: Date.now() + 204,
        title: "მხარეთა ვალდებულებები",
        content:
          "დამქირავებელი ვალდებულია გაუფრთხილდეს ქონებას, არ შეცვალოს მისი დანიშნულება გამქირავებლის თანხმობის გარეშე და დაუყოვნებლივ აცნობოს გამქირავებელს დაზიანების ან სხვა მნიშვნელოვანი გარემოების შესახებ.",
      },
      {
        id: Date.now() + 205,
        title: "დავის გადაწყვეტა",
        content:
          "ხელშეკრულებიდან გამომდინარე დავა მხარეებმა უნდა სცადონ მოლაპარაკების გზით. შეთანხმების მიუღწევლობის შემთხვევაში დავა განიხილება საქართველოს მოქმედი კანონმდებლობით დადგენილი წესით.",
      },
    ],
    [],
  );

  const refinedRentalCarClauses = useMemo(
    () => [
      {
        id: Date.now() + 211,
        title: "ხელშეკრულების საგანი",
        content:
          "გამქირავებელი გადასცემს დამქირავებელს დროებით სარგებლობაში სატრანსპორტო საშუალებას, ხოლო დამქირავებელი იღებს ვალდებულებას გამოიყენოს იგი დანიშნულებისამებრ, დაიცვას ხელშეკრულების პირობები და გადაიხადოს ქირავნობის საფასური.",
      },
      {
        id: Date.now() + 212,
        title: "სატრანსპორტო საშუალების გამოყენება",
        content:
          "დამქირავებელი ვალდებულია დაიცვას საგზაო მოძრაობის წესები, გაუფრთხილდეს სატრანსპორტო საშუალებას და არ გადასცეს იგი მესამე პირს გამქირავებლის წინასწარი თანხმობის გარეშე.",
      },
      {
        id: Date.now() + 213,
        title: "ვადა და დაბრუნება",
        content:
          "ქირავნობის ვადის დასრულებისთანავე დამქირავებელი აბრუნებს სატრანსპორტო საშუალებას შეთანხმებულ ადგილზე, იმავე მდგომარეობაში, ბუნებრივი ცვეთის გათვალისწინებით.",
      },
      {
        id: Date.now() + 214,
        title: "ხარჯები და პასუხისმგებლობა",
        content:
          "ქირავნობის საფასური გადაიხდება შეთანხმებული პირობებით. საწვავის, ჯარიმების, პარკირების და სხვა დამატებითი ხარჯების ანაზღაურება ეკისრება დამქირავებელს, თუ მხარეები სხვაგვარად არ შეთანხმდებიან.",
      },
      {
        id: Date.now() + 215,
        title: "დავის გადაწყვეტა",
        content:
          "ხელშეკრულებიდან წარმოშობილი დავა მხარეთა შორის პირველ რიგში გადაწყდება მოლაპარაკებით, ხოლო შეთანხმების მიუღწევლობის შემთხვევაში საქართველოს კანონმდებლობით დადგენილი წესით.",
      },
    ],
    [],
  );

  const [rentalClauses, setRentalClauses] = useState([createEmptyContractArticle()]);
  const [rentalCarClauses, setRentalCarClauses] = useState([createEmptyContractArticle()]);
  const [leaseClauses, setLeaseClauses] = useState(normalizeContractArticles([
    {
      id: Date.now() + 301,
      title: "ხელშეკრულების საგანი",
      content:
        "მეიჯარე გადასცემს მოიჯარეს ხელშეკრულებით განსაზღვრულ ქონებას დროებით სარგებლობაში, ხოლო მოიჯარე იღებს ვალდებულებას გამოიყენოს ქონება შეთანხმებული დანიშნულებით და გადაიხადოს საიჯარო თანხა.",
    },
    {
      id: Date.now() + 302,
      title: "იჯარის ვადა",
      content:
        "ხელშეკრულება ძალაში შედის მხარეთა ხელმოწერის დღიდან და მოქმედებს მხარეთა მიერ შეთანხმებული ვადით. ვადის გაგრძელება შესაძლებელია მხარეთა წერილობითი შეთანხმებით.",
    },
    {
      id: Date.now() + 303,
      title: "საიჯარო თანხა და ანგარიშსწორება",
      content:
        "მოიჯარე ვალდებულია გადაიხადოს საიჯარო თანხა დადგენილი ოდენობითა და პერიოდულობით. ანგარიშსწორება ხორციელდება ნაღდი ან უნაღდო ანგარიშსწორებით, მხარეთა შეთანხმების შესაბამისად.",
    },
    {
      id: Date.now() + 304,
      title: "მხარეთა პასუხისმგებლობა",
      content:
        "მხარეები პასუხისმგებელნი არიან ხელშეკრულებით ნაკისრი ვალდებულებების დროულად და სათანადოდ შესრულებაზე საქართველოს მოქმედი კანონმდებლობის შესაბამისად.",
    },
  ]));

  useEffect(() => {
    if (!user?.id) {
      setDocuments([]);
      return;
    }

    setDocuments(getStoredDocuments(user.id));
  }, [user?.id]);

  useEffect(() => {
    if (!settings) return;

    setAcceptanceForm((current) => {
      const hasProviderData =
        current.providerName ||
        current.providerId ||
        current.providerAddress ||
        current.providerPhone ||
        current.providerEmail;
      if (hasProviderData) return current;

      return {
        ...current,
        providerName: settings.companyName || "",
        providerId: settings.companyCode || settings.code || settings.taxId || "",
        providerAddress: settings.companyAddress || settings.address || "",
        providerRepresentative: settings.director || settings.representative || "",
        providerPhone: settings.companyPhone || settings.phone || "",
        providerEmail: settings.companyEmail || settings.email || "",
      };
    });
  }, [settings]);

  const saveDocuments = (list) => {
    if (!user?.id) {
      setDocuments([]);
      return;
    }

    localStorage.setItem(documentsStorageKey(user.id), JSON.stringify(list));
    setDocuments(list);
  };

  const deleteDoc = (id) => {
    const filtered = documents.filter((d) => d.id !== id);
    saveDocuments(filtered);
  };

  const updateAcceptanceField = (field, value) => {
    setAcceptanceForm((current) => ({ ...current, [field]: value }));
  };

  const updateAcceptanceItem = (id, field, value) => {
    setAcceptanceForm((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    }));
  };

  const addAcceptanceItem = () => {
    setAcceptanceForm((current) => ({
      ...current,
      items: [...current.items, createAcceptanceItem()],
    }));
  };

  const removeAcceptanceItem = (id) => {
    setAcceptanceForm((current) => ({
      ...current,
      items:
        current.items.length > 1
          ? current.items.filter((item) => item.id !== id)
          : [createAcceptanceItem()],
    }));
  };

  useEffect(() => {
    if (docType === "rental") {
      const firstClauseText = rentalClauses[0]?.clauses?.[0]?.text || rentalClauses[0]?.content || "";
      const isBlank = rentalClauses.length === 1 && rentalClauses[0].title.trim() === "" && firstClauseText.trim() === "";
      if (isBlank) setRentalClauses(normalizeContractArticles(refinedRentalClauses));
    }
    if (docType === "rentalCar") {
      const firstClauseText = rentalCarClauses[0]?.clauses?.[0]?.text || rentalCarClauses[0]?.content || "";
      const isBlank = rentalCarClauses.length === 1 && rentalCarClauses[0].title.trim() === "" && firstClauseText.trim() === "";
      if (isBlank) setRentalCarClauses(normalizeContractArticles(refinedRentalCarClauses));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docType]);

  const exportSelectedTemplate = async ({ data, filename }) => {
    if (!selectedContractTemplate?.html) return false;

    const { prepareRenderedDocumentForExport } = await import("../utils/getDocumentTemplateForExport");
    const result = prepareRenderedDocumentForExport({
      documentType: selectedContractTemplate.templateType || selectedContractTemplate.documentType,
      customTemplate: selectedContractTemplate,
      data,
    });

    if (!result?.fullHtml) return false;
    await exportHtmlAsPdf(result.fullHtml, filename);
    return true;
  };

  const createSalaryDoc = async () => {
    const newDoc = {
      id: Date.now(),
      userId: user?.id || null,
      user_id: user?.id || null,
      type: "salary",
      document_type: "salary",
      document_key: "salary",
      template_type: DOCUMENT_TYPE_TO_TEMPLATE_TYPE.salary,
      template_id: selectedContractTemplate?.id || null,
      data: salaryForm,
      createdAt: new Date().toISOString(),
    };
    saveDocuments([...documents, newDoc]);
    if (selectedContractTemplate?.html) {
      const exported = await exportSelectedTemplate({
        data: buildSalaryTemplateData({ data: salaryForm, settings }),
        filename: `Salary_Certificate_${Date.now()}.pdf`,
      });
      if (exported) {
        setDocType("");
        return;
      }
    }
    generateSalaryPDF(salaryForm, settings, builtInPdfVariant);
    setDocType(""); // ბრუნდება ტემპლეიტების არჩევის ეკრანზე
  };

  const createAcceptanceDoc = async () => {
    const templateData = buildAcceptanceTemplateData({ data: acceptanceForm, settings });
    const newDoc = {
      id: Date.now(),
      userId: user?.id || null,
      user_id: user?.id || null,
      type: "acceptance",
      document_type: "acceptance",
      document_key: "acceptance",
      template_type: DOCUMENT_TYPE_TO_TEMPLATE_TYPE.acceptance,
      template_id: selectedContractTemplate?.id || null,
      documentTemplateId: selectedContractTemplate?.id || null,
      documentTemplateName: selectedContractTemplate?.name || null,
      data: acceptanceForm,
      createdAt: new Date().toISOString(),
    };
    saveDocuments([...documents, newDoc]);

    if (selectedContractTemplate?.html) {
      const exported = await exportSelectedTemplate({
        data: templateData,
        filename: `Acceptance_Act_${Date.now()}.pdf`,
      });
      if (exported) {
        setDocType("");
        return;
      }
    }

    generateAcceptanceActPDF(
      {
        invoiceNumber: templateData.act_number,
        issueDate: acceptanceForm.actDate,
        supplier: {
          company: templateData.provider_name,
          code: templateData.provider_id,
          address: templateData.provider_address,
          representative: templateData.provider_representative,
          phone: templateData.provider_phone,
          email: templateData.provider_email,
        },
        client: {
          company: templateData.receiver_name,
          code: templateData.receiver_id,
          address: templateData.receiver_address,
          representative: templateData.receiver_representative,
          phone: templateData.receiver_phone,
          email: templateData.receiver_email,
        },
        items: templateData.items.map((item) => ({
          name: item.name,
          qty: item.quantity,
          unit: item.unit,
          price: item.unitPrice,
        })),
        totalAmount: Number(templateData.total_amount || 0),
      },
      settings,
      builtInPdfVariant,
    );
    setDocType("");
  };

  const exportCustomContract = async ({ data, clauses, type }) => {
    return exportSelectedTemplate({
      data: buildContractTemplateData({ data, settings, clauses, type }),
      filename: `${type === "rentalCar" ? "Car_Contract" : type === "lease" ? "Lease_Contract" : "Contract"}_${Date.now()}.pdf`,
    });
  };

  const createRentalDoc = async () => {
    const cleanedClauses = normalizeContractArticles(rentalClauses);
    const pdfClauses = toPdfContractArticles(cleanedClauses);
    const newDoc = {
      id: Date.now(),
      userId: user?.id || null,
      user_id: user?.id || null,
      type: "rental",
      document_type: "rental",
      document_key: "rental",
      template_type: DOCUMENT_TYPE_TO_TEMPLATE_TYPE.rental,
      data: rentalForm,
      clauses: cleanedClauses,
      template_id: selectedContractTemplate?.id || null,
      documentTemplateId: selectedContractTemplate?.id || null,
      documentTemplateName: selectedContractTemplate?.name || null,
      createdAt: new Date().toISOString(),
    };
    saveDocuments([...documents, newDoc]);
    if (selectedContractTemplate?.html) {
      const exported = await exportCustomContract({
        data: rentalForm,
        clauses: cleanedClauses,
        type: "rental",
      });
      if (exported) {
        setDocType("");
        return;
      }
    }

    generateRentalPDF(rentalForm, pdfClauses, settings, builtInPdfVariant);
    setDocType("");
  };

  const createRentalCarDoc = async () => {
    const cleanedClauses = normalizeContractArticles(rentalCarClauses);
    const pdfClauses = toPdfContractArticles(cleanedClauses);
    const newDoc = {
      id: Date.now(),
      userId: user?.id || null,
      user_id: user?.id || null,
      type: "rentalCar",
      document_type: "rentalCar",
      document_key: "rentalCar",
      template_type: DOCUMENT_TYPE_TO_TEMPLATE_TYPE.rentalCar,
      data: rentalCarForm,
      clauses: cleanedClauses,
      template_id: selectedContractTemplate?.id || null,
      documentTemplateId: selectedContractTemplate?.id || null,
      documentTemplateName: selectedContractTemplate?.name || null,
      createdAt: new Date().toISOString(),
    };
    saveDocuments([...documents, newDoc]);
    if (selectedContractTemplate?.html) {
      const exported = await exportCustomContract({
        data: rentalCarForm,
        clauses: cleanedClauses,
        type: "rentalCar",
      });
      if (exported) {
        setDocType("");
        return;
      }
    }

    generateRentalCarPDF(rentalCarForm, pdfClauses, settings, builtInPdfVariant);
    setDocType("");
  };

  const createLeaseDoc = async () => {
    const cleanedClauses = normalizeContractArticles(leaseClauses);
    const pdfClauses = toPdfContractArticles(cleanedClauses);
    const newDoc = {
      id: Date.now(),
      userId: user?.id || null,
      user_id: user?.id || null,
      type: "lease",
      document_type: "lease",
      document_key: "lease",
      template_type: DOCUMENT_TYPE_TO_TEMPLATE_TYPE.lease,
      data: leaseForm,
      clauses: cleanedClauses,
      template_id: selectedContractTemplate?.id || null,
      documentTemplateId: selectedContractTemplate?.id || null,
      documentTemplateName: selectedContractTemplate?.name || null,
      createdAt: new Date().toISOString(),
    };
    saveDocuments([...documents, newDoc]);

    if (selectedContractTemplate?.html) {
      const exported = await exportCustomContract({
        data: leaseForm,
        clauses: cleanedClauses,
        type: "lease",
      });
      if (exported) {
        setDocType("");
        return;
      }
    }

    generateLeaseContractPDF(leaseForm, pdfClauses, settings, builtInPdfVariant);
    setDocType("");
  };

  const createReconciliationDoc = async () => {
    const newDoc = {
      id: Date.now(),
      userId: user?.id || null,
      user_id: user?.id || null,
      type: "reconciliation",
      document_type: "reconciliation",
      document_key: "reconciliation",
      template_type: DOCUMENT_TYPE_TO_TEMPLATE_TYPE.reconciliation,
      template_id: selectedContractTemplate?.id || null,
      data: reconciliationForm,
      createdAt: new Date().toISOString(),
    };
    saveDocuments([...documents, newDoc]);
    if (selectedContractTemplate?.html) {
      const exported = await exportSelectedTemplate({
        data: buildReconciliationTemplateData({ data: reconciliationForm, settings }),
        filename: `Reconciliation_Act_${Date.now()}.pdf`,
      });
      if (exported) {
        setDocType("");
        return;
      }
    }
    generateReconciliationActPDF(reconciliationForm, settings, builtInPdfVariant);
    setDocType("");
  };

  /* ───── STATS ─────────────────────────────────────────── */
  const stats = useMemo(() => {
    const total = documents.length;
    const last7Days = documents.filter((d) => {
      const created = new Date(d.createdAt);
      const now = new Date();
      const diff = (now - created) / (1000 * 60 * 60 * 24);
      return diff <= 7;
    }).length;
    const byType = documents.reduce((acc, d) => {
      acc[d.type] = (acc[d.type] || 0) + 1;
      return acc;
    }, {});
    return { total, last7Days, byType, templates: DOC_TEMPLATES.length };
  }, [documents]);

  const currentTemplate = DOC_TEMPLATES.find((t) => t.type === docType);
  const historyDocuments = useMemo(() => {
    const userDocuments = documents.filter(
      (doc) =>
        !user?.id ||
        doc.user_id === user.id ||
        doc.userId === user.id ||
        (!doc.user_id && !doc.userId),
    );

    if (!docType) return userDocuments;

    return userDocuments.filter((doc) => getDocHistoryType(doc) === docType);
  }, [docType, documents, user?.id]);

  return (
    <div className="space-y-6 pb-10 text-foreground">

      {/* ───── HEADER ─────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">დოკუმენტების გენერაცია</h1>
          <p className="text-sm text-muted-foreground mt-1">
            აირჩიეთ შაბლონი, შეავსეთ საჭირო ინფორმაცია და მიიღეთ PDF დოკუმენტი ერთ წამში.
          </p>
        </div>
      </div>

      {/* ───── KPI CARDS ──────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          title="აქტიური შაბლონი"
          value={stats.templates}
          subtitle="ხელმისაწვდომი შაბლონი"
          icon={FileText}
          color="purple"
        />
        <KpiCard
          title="ბოლო გენერაცია"
          value={stats.last7Days}
          subtitle="ბოლო 7 დღის განმავლობაში"
          icon={Clock}
          color="blue"
        />
        <KpiCard
          title="PDF ექსპორტი"
          value={stats.total}
          subtitle="სულ გენერირებული PDF"
          icon={Download}
          color="green"
        />
        <KpiCard
          title="წარმატებით გამოშვებული"
          value={stats.total > 0 ? "100%" : "—"}
          subtitle="წარმატებული გენერაცია"
          icon={CheckCircle2}
          color="orange"
        />
      </div>

      {/* ───── TEMPLATE GRID or FORM ──────────────────────── */}
      {!docType ? (
        <div className="space-y-4">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="text-primary" size={18} />
            <h2 className="text-lg font-bold">აირჩიე დოკუმენტის შაბლონი</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DOC_TEMPLATES.map((tpl) => (
              <TemplateCard
                key={tpl.type}
                template={tpl}
                onClick={() => setDocType(tpl.type)}
              />
            ))}
          </div>
        </div>
      ) : (
        /* ───── FORM SECTION ─────────────────────────────── */
        <div className="bg-card border border-border rounded-2xl p-6">
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setDocType("")}
                className="p-2 rounded-xl bg-surface hover:bg-border transition"
              >
                <ArrowLeft size={16} />
              </button>
              <div className="flex items-center gap-2">
                {currentTemplate && (
                  <div className={`p-2 rounded-xl ${COLOR_MAP[currentTemplate.color].bg}`}>
                    <currentTemplate.icon className={COLOR_MAP[currentTemplate.color].text} size={16} />
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold">{currentTemplate?.title}</h2>
                  <p className="text-xs text-muted-foreground">{currentTemplate?.description}</p>
                </div>
              </div>
            </div>
            <select
              value={pdfVariant}
              onChange={(e) => setPdfVariant(e.target.value)}
              className="bg-card border border-border rounded-xl px-3 py-2 text-xs outline-none focus:border-primary/40 cursor-pointer"
            >
              {PDF_DESIGNS.map((design) => (
                <option key={design.id} value={design.id} className="bg-card text-foreground">
                  {design.label}
                </option>
              ))}
              {contractTemplates.length > 0 && (
                <optgroup label="ჩემი დოკუმენტის შაბლონები" className="bg-card text-foreground">
                  {contractTemplates.map((template) => (
                    <option
                      key={template.id}
                      value={`template:document:${template.id}`}
                      className="bg-card text-foreground"
                    >
                      {template.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* SALARY FORM */}
          {docType === "salary" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="სახელი და გვარი" value={salaryForm.fullName}
                  onChange={(e) => setSalaryForm({ ...salaryForm, fullName: e.target.value })} />
                <Input label="პირადი ნომერი" value={salaryForm.personalId}
                  onChange={(e) => setSalaryForm({ ...salaryForm, personalId: e.target.value })} />
                <Input label="თანამდებობა" value={salaryForm.position}
                  onChange={(e) => setSalaryForm({ ...salaryForm, position: e.target.value })} />
                <Input label="ხელფასი" value={salaryForm.salary}
                  onChange={(e) => setSalaryForm({ ...salaryForm, salary: e.target.value })} />
                <Input label="ხელფასი სიტყვიერად" value={salaryForm.salaryWords}
                  onChange={(e) => setSalaryForm({ ...salaryForm, salaryWords: e.target.value })} />
              </div>
              <GenerateButton onClick={createSalaryDoc} label="ცნობის შექმნა + PDF" />
            </div>
          )}

          {/* ACCEPTANCE ACT FORM */}
          {docType === "acceptance" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input label="აქტის ნომერი" value={acceptanceForm.actNumber}
                  onChange={(e) => updateAcceptanceField("actNumber", e.target.value)} />
                <Input label="თარიღი" type="date" value={acceptanceForm.actDate}
                  onChange={(e) => updateAcceptanceField("actDate", e.target.value)} />
                <Input label="ქალაქი" value={acceptanceForm.city}
                  onChange={(e) => updateAcceptanceField("city", e.target.value)} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-4">
                  <h3 className="text-sm font-bold text-foreground">ჩამბარებელი</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input label="დასახელება/სახელი" value={acceptanceForm.providerName}
                      onChange={(e) => updateAcceptanceField("providerName", e.target.value)} />
                    <Input label="ს/ნ ან პ/ნ" value={acceptanceForm.providerId}
                      onChange={(e) => updateAcceptanceField("providerId", e.target.value)} />
                    <Input label="მისამართი" value={acceptanceForm.providerAddress}
                      onChange={(e) => updateAcceptanceField("providerAddress", e.target.value)} />
                    <Input label="წარმომადგენელი" value={acceptanceForm.providerRepresentative}
                      onChange={(e) => updateAcceptanceField("providerRepresentative", e.target.value)} />
                    <Input label="ტელეფონი" value={acceptanceForm.providerPhone}
                      onChange={(e) => updateAcceptanceField("providerPhone", e.target.value)} />
                    <Input label="ელ. ფოსტა" value={acceptanceForm.providerEmail}
                      onChange={(e) => updateAcceptanceField("providerEmail", e.target.value)} />
                  </div>
                </section>

                <section className="rounded-xl border border-border bg-surface/40 p-4 space-y-4">
                  <h3 className="text-sm font-bold text-foreground">მიმღები</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input label="დასახელება/სახელი" value={acceptanceForm.receiverName}
                      onChange={(e) => updateAcceptanceField("receiverName", e.target.value)} />
                    <Input label="ს/ნ ან პ/ნ" value={acceptanceForm.receiverId}
                      onChange={(e) => updateAcceptanceField("receiverId", e.target.value)} />
                    <Input label="მისამართი" value={acceptanceForm.receiverAddress}
                      onChange={(e) => updateAcceptanceField("receiverAddress", e.target.value)} />
                    <Input label="წარმომადგენელი" value={acceptanceForm.receiverRepresentative}
                      onChange={(e) => updateAcceptanceField("receiverRepresentative", e.target.value)} />
                    <Input label="ტელეფონი" value={acceptanceForm.receiverPhone}
                      onChange={(e) => updateAcceptanceField("receiverPhone", e.target.value)} />
                    <Input label="ელ. ფოსტა" value={acceptanceForm.receiverEmail}
                      onChange={(e) => updateAcceptanceField("receiverEmail", e.target.value)} />
                  </div>
                </section>
              </div>

              <AcceptanceItemsEditor
                items={acceptanceForm.items}
                onAdd={addAcceptanceItem}
                onRemove={removeAcceptanceItem}
                onUpdate={updateAcceptanceItem}
              />

              <Input label="სულ თანხა სიტყვიერად" value={acceptanceForm.totalAmountWords}
                onChange={(e) => updateAcceptanceField("totalAmountWords", e.target.value)} />

              <GenerateButton onClick={createAcceptanceDoc} label="მიღება-ჩაბარების აქტი + PDF" />
            </div>
          )}

          {/* RENTAL FORM */}
          {docType === "rental" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="გამქირავებელი" value={rentalForm.landlordName}
                  onChange={(e) => setRentalForm({ ...rentalForm, landlordName: e.target.value })} />
                <Input label="გამქირავებლის ს/ნ" value={rentalForm.landlordId}
                  onChange={(e) => setRentalForm({ ...rentalForm, landlordId: e.target.value })} />
                <Input label="გამქირავებლის მისამართი" value={rentalForm.landlordAddress}
                  onChange={(e) => setRentalForm({ ...rentalForm, landlordAddress: e.target.value })} />
                <Input label="დამქირავებელი" value={rentalForm.tenantName}
                  onChange={(e) => setRentalForm({ ...rentalForm, tenantName: e.target.value })} />
                <Input label="დამქირავებლის ს/ნ" value={rentalForm.tenantId}
                  onChange={(e) => setRentalForm({ ...rentalForm, tenantId: e.target.value })} />
                <Input label="დამქირავებლის მისამართი" value={rentalForm.tenantAddress}
                  onChange={(e) => setRentalForm({ ...rentalForm, tenantAddress: e.target.value })} />
                <Input label="ქონების მისამართი" value={rentalForm.propertyAddress}
                  onChange={(e) => setRentalForm({ ...rentalForm, propertyAddress: e.target.value })} />
                <Input label="ვადა" value={rentalForm.duration}
                  onChange={(e) => setRentalForm({ ...rentalForm, duration: e.target.value })} />
                <PriceInputWithPeriod
                  label="ქირავნობის თანხა"
                  value={rentalForm.price}
                  period={rentalForm.pricePeriod}
                  onPriceChange={(e) => setRentalForm({ ...rentalForm, price: e.target.value })}
                  onPeriodChange={(pricePeriod) => setRentalForm({ ...rentalForm, pricePeriod })}
                />
              </div>
              <ContractBuilder
                title="ხელშეკრულების მუხლები"
                documentType={DOC_TYPE_TO_CONTRACT_LIBRARY_TYPE.rental}
                articles={rentalClauses}
                setArticles={setRentalClauses}
              />
              <GenerateButton onClick={createRentalDoc} label="ხელშეკრულება + PDF" />
            </div>
          )}

          {/* CAR RENTAL FORM */}
          {docType === "rentalCar" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="გამქირავებელი" value={rentalCarForm.landlordName}
                  onChange={(e) => setRentalCarForm({ ...rentalCarForm, landlordName: e.target.value })} />
                <Input label="გამქირავებლის ს/ნ" value={rentalCarForm.landlordId}
                  onChange={(e) => setRentalCarForm({ ...rentalCarForm, landlordId: e.target.value })} />
                <Input label="გამქირავებლის მისამართი" value={rentalCarForm.landlordAddress}
                  onChange={(e) => setRentalCarForm({ ...rentalCarForm, landlordAddress: e.target.value })} />
                <Input label="დამქირავებელი" value={rentalCarForm.tenantName}
                  onChange={(e) => setRentalCarForm({ ...rentalCarForm, tenantName: e.target.value })} />
                <Input label="დამქირავებლის ს/ნ" value={rentalCarForm.tenantId}
                  onChange={(e) => setRentalCarForm({ ...rentalCarForm, tenantId: e.target.value })} />
                <Input label="დამქირავებლის მისამართი" value={rentalCarForm.tenantAddress}
                  onChange={(e) => setRentalCarForm({ ...rentalCarForm, tenantAddress: e.target.value })} />
                <Input label="მანქანის აღწერა / მოდელი" value={rentalCarForm.carInfo}
                  onChange={(e) => setRentalCarForm({ ...rentalCarForm, carInfo: e.target.value })} />
                <Input label="ვადა" value={rentalCarForm.duration}
                  onChange={(e) => setRentalCarForm({ ...rentalCarForm, duration: e.target.value })} />
                <PriceInputWithPeriod
                  label="ქირავნობის ფასი"
                  value={rentalCarForm.price}
                  period={rentalCarForm.pricePeriod}
                  onPriceChange={(e) => setRentalCarForm({ ...rentalCarForm, price: e.target.value })}
                  onPeriodChange={(pricePeriod) => setRentalCarForm({ ...rentalCarForm, pricePeriod })}
                />
              </div>
              <ContractBuilder
                title="ხელშეკრულების მუხლები"
                documentType={DOC_TYPE_TO_CONTRACT_LIBRARY_TYPE.rentalCar}
                articles={rentalCarClauses}
                setArticles={setRentalCarClauses}
              />
              <GenerateButton onClick={createRentalCarDoc} label="მანქანის ხელშეკრულება + PDF" />
            </div>
          )}

          {/* LEASE FORM */}
          {docType === "lease" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="მეიჯარე" value={leaseForm.lessorName}
                  onChange={(e) => setLeaseForm({ ...leaseForm, lessorName: e.target.value })} />
                <Input label="მეიჯარის ს/ნ" value={leaseForm.lessorId}
                  onChange={(e) => setLeaseForm({ ...leaseForm, lessorId: e.target.value })} />
                <Input label="მეიჯარის მისამართი" value={leaseForm.lessorAddress}
                  onChange={(e) => setLeaseForm({ ...leaseForm, lessorAddress: e.target.value })} />
                <Input label="მოიჯარე" value={leaseForm.lesseeName}
                  onChange={(e) => setLeaseForm({ ...leaseForm, lesseeName: e.target.value })} />
                <Input label="მოიჯარის ს/ნ" value={leaseForm.lesseeId}
                  onChange={(e) => setLeaseForm({ ...leaseForm, lesseeId: e.target.value })} />
                <Input label="მოიჯარის მისამართი" value={leaseForm.lesseeAddress}
                  onChange={(e) => setLeaseForm({ ...leaseForm, lesseeAddress: e.target.value })} />
                <Input label="იჯარის ობიექტი / მისამართი" value={leaseForm.propertyAddress}
                  onChange={(e) => setLeaseForm({ ...leaseForm, propertyAddress: e.target.value })} />
                <Input label="გამოყენების მიზანი" value={leaseForm.purpose}
                  onChange={(e) => setLeaseForm({ ...leaseForm, purpose: e.target.value })} />
                <Input label="ვადა" value={leaseForm.duration}
                  onChange={(e) => setLeaseForm({ ...leaseForm, duration: e.target.value })} />
                <PriceInputWithPeriod
                  label="საიჯარო თანხა"
                  value={leaseForm.price}
                  period={leaseForm.pricePeriod}
                  onPriceChange={(e) => setLeaseForm({ ...leaseForm, price: e.target.value })}
                  onPeriodChange={(pricePeriod) => setLeaseForm({ ...leaseForm, pricePeriod })}
                />
                <Input label="გადახდის დღე" value={leaseForm.paymentDay}
                  onChange={(e) => setLeaseForm({ ...leaseForm, paymentDay: e.target.value })} />
                <Input label="დეპოზიტი" value={leaseForm.deposit}
                  onChange={(e) => setLeaseForm({ ...leaseForm, deposit: e.target.value })} />
              </div>
              <ContractBuilder
                title="იჯარის ხელშეკრულების მუხლები"
                documentType={DOC_TYPE_TO_CONTRACT_LIBRARY_TYPE.lease}
                articles={leaseClauses}
                setArticles={setLeaseClauses}
              />
              <GenerateButton onClick={createLeaseDoc} label="იჯარის ხელშეკრულება + PDF" />
            </div>
          )}

          {/* RECONCILIATION FORM */}
          {docType === "reconciliation" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input label="მიმწოდებელი" value={reconciliationForm.partyAName}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, partyAName: e.target.value })} />
                <Input label="მიმწოდებლის ს/კ" value={reconciliationForm.partyACode}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, partyACode: e.target.value })} />
                <Input label="მიმწოდებლის დირექტორი" value={reconciliationForm.partyADirector}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, partyADirector: e.target.value })} />
                <Input label="მიმწოდებლის მისამართი" value={reconciliationForm.partyAAddress}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, partyAAddress: e.target.value })} />
                <Input label="მყიდველი" value={reconciliationForm.partyBName}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, partyBName: e.target.value })} />
                <Input label="მყიდველის ს/კ" value={reconciliationForm.partyBCode}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, partyBCode: e.target.value })} />
                <Input label="მყიდველის დირექტორი" value={reconciliationForm.partyBDirector}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, partyBDirector: e.target.value })} />
                <Input label="მყიდველის მისამართი" value={reconciliationForm.partyBAddress}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, partyBAddress: e.target.value })} />
                <Input label="მდგომარეობით თარიღი" type="date" value={reconciliationForm.balanceDate}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, balanceDate: e.target.value, periodEnd: e.target.value })} />
                <Input label="დავალიანების თანხა" value={reconciliationForm.closingBalance}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, closingBalance: e.target.value })} />
                <Input label="თანხა სიტყვიერად" value={reconciliationForm.closingBalanceWords}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, closingBalanceWords: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  შენიშვნა
                </label>
                <textarea
                  className="w-full min-h-[90px] rounded-xl bg-input border border-border p-3 text-sm text-foreground outline-none focus:border-primary/40 transition resize-y"
                  value={reconciliationForm.notes}
                  onChange={(e) => setReconciliationForm({ ...reconciliationForm, notes: e.target.value })}
                  placeholder="შედარების აქტის დამატებითი შენიშვნა..."
                />
              </div>
              <GenerateButton onClick={createReconciliationDoc} label="შედარების აქტი + PDF" />
            </div>
          )}
        </div>
      )}

      {/* ───── DOCUMENTS LIST (TABLE) ─────────────────────── */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <FileText className="text-primary" size={16} />
            <h3 className="text-sm font-bold">ბოლო დოკუმენტები</h3>
          </div>
          <span className="text-xs text-muted-foreground">{historyDocuments.length} სულ</span>
        </div>

        {historyDocuments.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">დოკუმენტები ჯერ არ არსებობს</p>
            <p className="text-xs text-muted-foreground/60 mt-1">
              აირჩიეთ შაბლონი ზემოთ და გენერირეთ PDF ერთ წამში
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-surface border-b border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                    დოკუმენტი
                  </th>
                  <th className="px-6 py-3 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                    შაბლონი
                  </th>
                  <th className="px-6 py-3 text-left text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                    თარიღი
                  </th>
                  <th className="px-6 py-3 text-right text-[11px] uppercase font-bold text-muted-foreground tracking-widest">
                    მოქმედება
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {historyDocuments.slice().reverse().map((doc) => {
                  const historyType = getDocHistoryType(doc);
                  const tpl = DOC_TEMPLATES.find((t) => t.type === historyType);
                  const c = tpl ? COLOR_MAP[tpl.color] : COLOR_MAP.purple;
                  const Icon = tpl?.icon || FileText;
                  return (
                    <tr key={doc.id} className="group hover:bg-surface/50 transition">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-lg ${c.bg}`}>
                            <Icon className={c.text} size={14} />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {DOC_LABELS[historyType] || "დოკუმენტი"}
                            </p>
                            <p className="text-[10px] text-muted-foreground font-mono">
                              DOC-{String(doc.id).slice(-6)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {DOC_LABELS[historyType] || historyType}
                      </td>
                      <td className="px-6 py-4 text-xs font-mono text-muted-foreground">
                        {formatDate(doc.createdAt)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end items-center gap-1 opacity-0 group-hover:opacity-100 transition">
                          <button
                            onClick={() => deleteDoc(doc.id)}
                            className="p-2 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                            title="წაშლა"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───── Reusable Components ─────────────────────────────── */

function AcceptanceItemsEditor({ items, onAdd, onRemove, onUpdate }) {
  const total = items.reduce((sum, item) => sum + calculateAcceptanceItemTotal(item), 0);

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-foreground">საქონელი / მომსახურება / სამუშაო</h3>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-bold text-foreground hover:bg-border transition"
        >
          <Plus size={13} /> დამატება
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-surface border-b border-border">
            <tr>
              <th className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">№</th>
              <th className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">დასახელება</th>
              <th className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">რაოდენობა</th>
              <th className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">ერთეული</th>
              <th className="px-3 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-muted-foreground">ერთეულის ფასი</th>
              <th className="px-3 py-3 text-right text-[11px] font-bold uppercase tracking-wider text-muted-foreground">ჯამი</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {items.map((item, index) => (
              <tr key={item.id}>
                <td className="px-3 py-3 text-xs text-muted-foreground">{index + 1}</td>
                <td className="px-3 py-3">
                  <input
                    value={item.name}
                    onChange={(e) => onUpdate(item.id, "name", e.target.value)}
                    className="w-full rounded-lg bg-input border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40 transition"
                  />
                </td>
                <td className="px-3 py-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.quantity}
                    onChange={(e) => onUpdate(item.id, "quantity", e.target.value)}
                    className="w-24 rounded-lg bg-input border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40 transition"
                  />
                </td>
                <td className="px-3 py-3">
                  <input
                    value={item.unit}
                    onChange={(e) => onUpdate(item.id, "unit", e.target.value)}
                    className="w-28 rounded-lg bg-input border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40 transition"
                  />
                </td>
                <td className="px-3 py-3">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unitPrice}
                    onChange={(e) => onUpdate(item.id, "unitPrice", e.target.value)}
                    className="w-32 rounded-lg bg-input border border-border px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40 transition"
                  />
                </td>
                <td className="px-3 py-3 text-right text-sm font-bold text-foreground">
                  {amountValue(calculateAcceptanceItemTotal(item))}
                </td>
                <td className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    className="p-2 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-lg transition"
                    title="წაშლა"
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-surface border-t border-border">
            <tr>
              <td colSpan={5} className="px-3 py-3 text-right text-xs font-bold uppercase tracking-wider text-muted-foreground">
                სულ
              </td>
              <td className="px-3 py-3 text-right text-sm font-bold text-foreground">{amountValue(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

function PriceInputWithPeriod({ label, value, period = "monthly", onPriceChange, onPeriodChange }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
          {label}
        </label>
        <div className="inline-flex shrink-0 rounded-lg border border-border bg-input p-0.5">
          {RENT_PRICE_PERIOD_OPTIONS.map((option) => {
            const isActive = option.value === period;

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onPeriodChange(option.value)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-bold transition ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
      <input
        value={value}
        onChange={onPriceChange}
        className="w-full h-10 rounded-xl bg-input border border-border px-3 text-sm text-foreground outline-none focus:border-primary/40 transition"
      />
    </div>
  );
}

function Input({ label, ...props }) {
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
        {label}
      </label>
      <input
        {...props}
        className="w-full h-10 rounded-xl bg-input border border-border px-3 text-sm text-foreground outline-none focus:border-primary/40 transition"
      />
    </div>
  );
}

function GenerateButton({ onClick, label }) {
  return (
    <button
      onClick={onClick}
      className="w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-purple-500 hover:from-primary hover:to-purple-400 text-foreground font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-lg shadow-purple-500/20"
    >
      <Download size={16} /> {label}
    </button>
  );
}

function ClauseBuilder({ title, clauses, setClauses }) {
  useEffect(() => {
    let changed = false;
    const nextClauses = clauses.map((clause) => {
      const content = String(clause.content || "").trim();
      const subClauses = clause.subClauses || [];

      if (!content || subClauses.length > 0) return clause;

      changed = true;
      return {
        ...clause,
        content: "",
        subClauses: [
          {
            id: `${clause.id}_default_subclause`,
            content,
          },
        ],
      };
    });

    if (changed) setClauses(nextClauses);
  }, [clauses, setClauses]);

  const addClause = () => {
    setClauses([...clauses, { id: Date.now(), title: "", content: "", subClauses: [] }]);
  };

  const removeClause = (id) => {
    if (clauses.length <= 1) {
      setClauses([{ id: Date.now(), title: "", content: "", subClauses: [] }]);
      return;
    }
    setClauses(clauses.filter((c) => c.id !== id));
  };

  const updateClause = (index, patch) => {
    const updated = [...clauses];
    updated[index] = { ...updated[index], ...patch };
    setClauses(updated);
  };

  const resetAll = () => {
    setClauses([{ id: Date.now(), title: "", content: "", subClauses: [] }]);
  };

  const addSubClause = (index) => {
    const current = clauses[index] || {};
    const subClauses = current.subClauses || [];
    updateClause(index, {
      subClauses: [...subClauses, { id: Date.now(), content: "" }],
    });
  };

  const updateSubClause = (clauseIndex, subIndex, patch) => {
    const current = clauses[clauseIndex] || {};
    const subClauses = [...(current.subClauses || [])];
    subClauses[subIndex] = { ...subClauses[subIndex], ...patch };
    updateClause(clauseIndex, { subClauses });
  };

  const removeSubClause = (clauseIndex, subId) => {
    const current = clauses[clauseIndex] || {};
    updateClause(clauseIndex, {
      subClauses: (current.subClauses || []).filter((subClause) => subClause.id !== subId),
    });
  };

  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex items-center justify-between">
        <h4 className="text-sm font-bold">{title}</h4>
        <div className="flex items-center gap-2">
          <button
            onClick={resetAll}
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 transition"
          >
            Reset
          </button>
          <button
            onClick={addClause}
            type="button"
            className="text-xs text-primary hover:text-purple-300 flex items-center gap-1 px-2 py-1"
          >
            <Plus size={12} /> მუხლის დამატება
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {clauses.map((clause, index) => (
          <div
            key={clause.id}
            className="p-4 rounded-xl border border-border bg-surface space-y-3 flex flex-col"
          >
            <Input
              label={`მუხლი ${index + 1} — სათაური`}
              value={clause.title}
              onChange={(e) => updateClause(index, { title: e.target.value })}
            />
            <div className="space-y-2 rounded-xl border border-border/70 bg-card/40 p-3 order-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  ქვეთავები
                </p>
                <button
                  type="button"
                  onClick={() => addSubClause(index)}
                  className="text-xs text-primary hover:text-purple-300 flex items-center gap-1 px-2 py-1"
                >
                  <Plus size={12} /> ქვეთავის დამატება
                </button>
              </div>

              {(clause.subClauses || []).length === 0 ? (
                <p className="text-[11px] text-muted-foreground">
                  ქვეთავი ჯერ არ არის დამატებული
                </p>
              ) : (
                <div className="space-y-2">
                  {(clause.subClauses || []).map((subClause, subIndex) => (
                    <div key={subClause.id} className="rounded-xl border border-border bg-surface p-3 space-y-2">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                        {`${index + 1}.${subIndex + 1}`}
                      </p>
                      <textarea
                        className="w-full min-h-[70px] rounded-xl bg-input border border-border p-3 text-sm text-foreground outline-none focus:border-primary/40 transition resize-y"
                        placeholder="ქვეთავის ტექსტი..."
                        value={subClause.content}
                        onChange={(e) =>
                          updateSubClause(index, subIndex, { content: e.target.value })
                        }
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeSubClause(index, subClause.id)}
                          className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 px-2 py-1"
                        >
                          <Trash2 size={12} /> ქვეთავის წაშლა
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end order-4">
              <button
                type="button"
                onClick={() => removeClause(clause.id)}
                className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 px-2 py-1"
              >
                <Trash2 size={12} /> მუხლის წაშლა
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───── Helpers ─────────────────────────────────────────── */
function normalizeClauses(clauses) {
  return (clauses || [])
    .map((c) => {
      const content = String(c.content ?? "").trim();
      const subClauses = (c.subClauses || [])
        .map((subClause) => ({
          id: subClause.id ?? Date.now(),
          content: String(subClause.content ?? "").trim(),
        }))
        .filter((subClause) => subClause.content.length > 0);

      return {
        id: c.id ?? Date.now(),
        title: String(c.title ?? "").trim(),
        content: "",
        subClauses:
          subClauses.length > 0 || !content
            ? subClauses
            : [{ id: `${c.id ?? Date.now()}_default_subclause`, content }],
      };
    })
    .filter((c) => c.title.length > 0 || c.content.length > 0 || c.subClauses.length > 0);
}
