import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  User,
  Building2,
  Receipt,
  ChevronRight,
  ChevronLeft,
  Save,
  FileText,
  CheckCircle2,
  Calendar,
  AlertCircle,
  Trash2,
  Plus,
} from "lucide-react";

import Card from "../components/Card";
import Button from "../components/Button";

import { useInvoices } from "../context/InvoicesContext";
import { useClients } from "../context/ClientsContext";
import { useSettings } from "../context/SettingsContext";
import { useFinancial } from "../context/FinancialContext";
import { useInventory } from "../context/InventoryContext";
import { useDocumentTemplates } from "../context/DocumentTemplatesContext";

const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

const formatDateReadable = (dateStr) => {
  if (!dateStr) return "—";
  const normalized = String(dateStr).slice(0, 10);
  const [year, month, day] = normalized.split("-");
  if (!year || !month || !day) return String(dateStr);
  return `${day}/${month}/${year}`;
};

const getLocalDateString = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const isServiceItem = (item = {}) => {
  const unit = String(item.unit || item.unitName || "").trim().toLowerCase();
  const type = String(item.type || item.productType || item.product_type || "").trim().toLowerCase();
  return unit === "მომსახურება" || type === "service" || type === "მომსახურება";
};

const itemQuantity = (item = {}) => (isServiceItem(item) ? 1 : parseNumber(item.qty ?? item.quantity, 0));

const itemTotal = (item = {}) => itemQuantity(item) * parseNumber(item.price ?? item.unitPrice ?? item.unit_price, 0);

export default function NewInvoice() {
  const navigate = useNavigate();

  const { addInvoice } = useInvoices();
  const { clients } = useClients();
  const { settings } = useSettings();
  const { inventory } = useFinancial();
  const { products: supabaseProducts = [] } = useInventory();
  const { getTemplatesByType } = useDocumentTemplates();

  const [step, setStep] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [selectedClientId, setSelectedClientId] = useState("");

  const [operationDate, setOperationDate] = useState(
    getLocalDateString()
  );
  const [dueDate, setDueDate] = useState("");

  const [items, setItems] = useState([
    { id: crypto.randomUUID?.() || Date.now(), name: "", qty: 1, price: 0, unit: "" },
  ]);

  const [supplier, setSupplier] = useState({
    company: "", code: "", address: "", email: "", phone: "", bankName: "", iban: "",
  });

  const [client, setClient] = useState({
    clientId: "", client_id: "", company: "", name: "", code: "", identificationNumber: "", address: "", email: "", phone: "",
  });

  const invoiceTemplates = useMemo(() => getTemplatesByType("invoice"), [getTemplatesByType]);
  const productOptions = useMemo(
    () => (supabaseProducts.length ? supabaseProducts : inventory).map((product) => ({
      id: product.id,
      name: product.name,
      sku: product.sku,
      unit: product.unit || "ცალი",
      type: product.type || product.productType || product.product_type || "",
      productType: product.productType || product.product_type || product.type || "",
      product_type: product.product_type || product.productType || product.type || "",
      purchasePrice: parseNumber(product.purchasePrice ?? product.purchase_price ?? 0),
      salePrice: parseNumber(product.salePrice ?? product.sale_price ?? product.price ?? 0),
      stockQuantity: parseNumber(product.stockQuantity ?? product.stock_quantity ?? product.qty ?? product.quantity, 0),
      createdAt: product.createdAt ?? product.created_at,
    })),
    [inventory, supabaseProducts]
  );
  const selectedTemplate = useMemo(
    () =>
      invoiceTemplates.find((template) => String(template.id) === String(selectedTemplateId)) ||
      null,
    [invoiceTemplates, selectedTemplateId]
  );

  /* LOAD SUPPLIER FROM SETTINGS */
  useEffect(() => {
    if (!settings) return;
    const providerSettings = {
      company: settings.companyName || settings.company || "",
      code:
        settings.companyCode ||
        settings.identificationNumber ||
        settings.identification_number ||
        settings.taxId ||
        settings.code ||
        "",
      address: settings.companyAddress || settings.address || "",
      email: settings.companyEmail || settings.email || "",
      phone: settings.companyPhone || settings.phone || "",
      bankName: settings.bankName || "",
      iban: settings.iban || settings.bankAccount || settings.bank || "",
    };

    console.log("provider/company settings used", providerSettings);
    setSupplier(providerSettings);
  }, [settings]);

  /* CLIENT SELECTION */
  const handleClientSelect = (selectedClientId) => {
    const selectedClient = clients.find(
      (client) => String(client.id) === String(selectedClientId)
    );

    console.log("selectedClientId", selectedClientId);
    console.log("selectedClient", selectedClient);
    setSelectedClientId(selectedClientId);

    if (!selectedClientId) {
      setClient({
        clientId: "",
        client_id: "",
        company: "",
        name: "",
        code: "",
        identificationNumber: "",
        address: "",
        email: "",
        phone: "",
      });
      return;
    }

    if (!selectedClient) return;

    const identificationNumber =
      selectedClient.identification_number ??
      selectedClient.identificationNumber ??
      selectedClient.raw?.identification_number ??
      "";

    setClient({
      clientId: selectedClient.id,
      client_id: selectedClient.id,
      company: selectedClient.name || "",
      name: selectedClient.name || "",
      code: identificationNumber,
      identificationNumber,
      address: selectedClient.address || "",
      email: selectedClient.email || "",
      phone: selectedClient.phone || "",
    });
  };

  /* PRODUCT SELECTION */
  const handleProductSelect = (index, selectedProductId) => {
    const selectedProduct = productOptions.find(
      (product) => String(product.id) === String(selectedProductId)
    );

    console.log("selectedProductId", selectedProductId);
    console.log("selectedProduct", selectedProduct);

    const copy = [...items];
    if (!selectedProduct) {
      copy[index] = {
        ...copy[index],
        productId: "",
        product_id: "",
        description: "",
        name: "",
        unit: "",
        type: "",
        productType: "",
        product_type: "",
        unitPrice: 0,
        unit_price: 0,
        price: 0,
        total: 0,
      };
    } else {
      const unitPrice = Number(
        selectedProduct.salePrice ??
          selectedProduct.sale_price ??
          selectedProduct.price ??
          0
      );
      const quantity = parseNumber(copy[index].quantity ?? copy[index].qty, 1) || 1;
      const isService = isServiceItem(selectedProduct);
      const finalQuantity = isService ? 1 : quantity;
      copy[index] = {
        ...copy[index],
        productId: selectedProduct.id,
        product_id: selectedProduct.id,
        description: selectedProduct.name,
        name: selectedProduct.name,
        unit: selectedProduct.unit || "ცალი",
        type: selectedProduct.type || selectedProduct.productType || selectedProduct.product_type || "",
        productType: selectedProduct.productType || selectedProduct.product_type || selectedProduct.type || "",
        product_type: selectedProduct.product_type || selectedProduct.productType || selectedProduct.type || "",
        unitPrice,
        unit_price: unitPrice,
        price: unitPrice,
        quantity: finalQuantity,
        qty: finalQuantity,
        total: finalQuantity * unitPrice,
      };
    }
    setItems(copy);
  };

  const getStockWarning = (item) => {
    const selectedProduct = productOptions.find(
      (product) => String(product.id) === String(item.productId || item.product_id)
    );
    if (!selectedProduct) return "";
    if (isServiceItem(item)) return "";
    const stockQuantity = parseNumber(selectedProduct.stockQuantity, 0);
    if (stockQuantity <= 0) return "პროდუქტი მარაგში არ არის";
    if (parseNumber(item.qty ?? item.quantity, 0) > stockQuantity) return "მითითებული რაოდენობა აღემატება მარაგს";
    return "";
  };

  const updateItem = (index, field, value) => {
    const copy = [...items];
    copy[index] = { ...copy[index], [field]: value };
    if (field === "qty" || field === "quantity") {
      if (isServiceItem(copy[index])) {
        const unitPrice = parseNumber(copy[index].unitPrice ?? copy[index].price, 0);
        copy[index] = {
          ...copy[index],
          qty: 1,
          quantity: 1,
          total: unitPrice,
        };
        setItems(copy);
        return;
      }
      const quantity = parseNumber(value, 0);
      const unitPrice = parseNumber(copy[index].unitPrice ?? copy[index].price, 0);
      copy[index] = {
        ...copy[index],
        qty: quantity,
        quantity,
        total: quantity * unitPrice,
      };
    }
    if (field === "price" || field === "unitPrice" || field === "unit_price") {
      const unitPrice = parseNumber(value, 0);
      const quantity = itemQuantity(copy[index]);
      copy[index] = {
        ...copy[index],
        price: unitPrice,
        unitPrice,
        unit_price: unitPrice,
        total: quantity * unitPrice,
      };
    }
    setItems(copy);
  };

  const addItem = () => {
    setItems([
      ...items,
      { id: crypto.randomUUID?.() || Date.now(), name: "", qty: 1, price: 0, unit: "" },
    ]);
  };

  const removeItem = (index) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  /* CALCULATIONS */
  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + itemTotal(i), 0),
    [items]
  );

  /* VALIDATION */
  const validateStep = (stepNum) => {
    const errs = {};
    if (stepNum >= 1) {
      if (!supplier.company?.trim()) errs.supplier = "მიმწოდებლის სახელი აუცილებელია";
      if (!client.company?.trim()) errs.client = "კლიენტის სახელი აუცილებელია";
      if (client.company?.trim() && !(client.clientId || client.client_id)) {
        errs.client = "აირჩიეთ კლიენტი სიიდან";
      }
    }
    if (stepNum >= 2) {
      const valid = items.filter(
        (i) =>
          i.name?.trim() &&
          (i.productId || i.product_id) &&
          itemQuantity(i) > 0 &&
          parseNumber(i.price) >= 0
      );
      if (valid.length === 0) errs.items = "აირჩიეთ მინიმუმ ერთი პროდუქტი სიიდან";
    }
    return errs;
  };

  const handleNext = () => {
    const errs = validateStep(step);
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setStep(step + 1);
  };

  const handleBack = () => {
    setErrors({});
    setStep(step - 1);
  };

  /* SAVE INVOICE */
  const saveInvoice = async () => {
    const errs = { ...validateStep(1), ...validateStep(2) };
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      setStep(errs.supplier || errs.client ? 1 : 2);
      return;
    }

    setIsSaving(true);
    setSaveError("");

    const invoiceId = Math.floor(100000 + Math.random() * 900000).toString();
    const now = new Date().toISOString();

    try {
      const savedInvoice = await addInvoice({
        id: invoiceId,
        invoiceNumber: invoiceId,
        supplier,
        client,
        clientId: client.clientId || client.client_id,
        client_id: client.client_id || client.clientId,
        items,
        issueDate: operationDate,
        issue_date: operationDate,
        dueDate: dueDate || null,
        due_date: dueDate || null,
        date: operationDate,
        createdAt: now,
        status: "unpaid",
        subtotal,
        taxAmount: 0,
        tax_amount: 0,
        totalAmount: subtotal,
        total_amount: subtotal,
        notes: "",
        documentTemplateId: selectedTemplate?.id || null,
        documentTemplateName: selectedTemplate?.name || "",
      });

      setTimeout(() => {
        navigate(savedInvoice?.id ? `/invoices/${savedInvoice.id}` : "/invoices");
      }, 900);
    } catch (err) {
      console.error("Failed to save invoice:", err);
      setSaveError(err?.message || "ინვოისის შენახვა ვერ მოხერხდა");
      setIsSaving(false);
    }
  };

  const steps = [
    { id: 1, title: "კონტრაგენტები", icon: <Building2 size={18} /> },
    { id: 2, title: "პროდუქტები", icon: <User size={18} /> },
    { id: 3, title: "დასრულება", icon: <Receipt size={18} /> },
  ];

  /* Reusable input/select classes — theme-aware */
  const inputClass = "w-full h-12 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors";
  const selectClass = "w-full bg-input border border-border rounded-xl px-3 py-2 text-sm text-foreground outline-none focus:border-primary/40 transition-colors cursor-pointer";

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-32 animate-fade-in text-foreground relative">
      {/* SUCCESS OVERLAY */}
      <AnimatePresence>
        {isSaving && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-[100] bg-background/90 backdrop-blur-sm flex items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-card border border-border p-10 rounded-3xl flex flex-col items-center gap-4 shadow-2xl"
            >
              <div className="h-20 w-20 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mb-2">
                <CheckCircle2 size={48} />
              </div>
              <h2 className="text-2xl font-black text-foreground">წარმატებით შეიქმნა!</h2>
              <p className="text-muted-foreground text-sm">მონაცემები აისახა ინვოისებში და ფინანსებში</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* HEADER */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">ახალი ინვოისი</h1>
        <p className="text-sm text-muted-foreground mt-1">
          შექმენი ინვოისი 3 ნაბიჯში
        </p>
      </div>

      {saveError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300 flex items-center gap-2">
          <AlertCircle size={16} /> {saveError}
        </div>
      )}

      {/* STEPPER */}
      <div className="flex items-center justify-center gap-4 mb-10 flex-wrap">
        {steps.map((s) => (
          <div key={s.id} className="flex items-center gap-2">
            <div
              className={`h-10 w-10 flex items-center justify-center rounded-full border-2 transition-all ${
                step >= s.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground"
              }`}
            >
              {s.icon}
            </div>
            <span className={`text-sm font-bold ${step >= s.id ? "text-foreground" : "text-muted-foreground"}`}>
              {s.title}
            </span>
            {s.id !== 3 && (
              <div className={`h-px w-12 mx-2 ${step > s.id ? "bg-primary" : "bg-border"}`} />
            )}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* STEP 1 */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <Card title="ოპერაციის თარიღი" icon={<Calendar size={18} />}>
              <input
                type="date"
                value={operationDate}
                onChange={(e) => setOperationDate(e.target.value)}
                className={inputClass}
              />
              <p className="text-[11px] text-muted-foreground mt-2">
                თვითღირებულება დაითვლება ამ თარიღის მიხედვით (WAC ქრონოლოგიურად)
              </p>
            </Card>

            <Card title="გადახდის ვადა" icon={<Calendar size={18} />}>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={inputClass}
              />
              <p className="text-[11px] text-muted-foreground mt-2">
                სურვილისამებრ. ცარიელი ვადა არ მოინიშნება გადაცილებულად.
              </p>
            </Card>

            <Card title="ინვოისის შაბლონი" icon={<FileText size={18} />}>
              <select
                className={`${selectClass} h-12`}
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
              >
                <option value="">სისტემური სტანდარტული შაბლონი</option>
                {invoiceTemplates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                    {template.active ? " — აქტიური" : ""}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground mt-2">
                არჩეული შაბლონი გამოყენებული იქნება ამ ინვოისის ექსპორტისას.
              </p>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              <Card title="მიმწოდებელი (თქვენ)" icon={<User size={18} />}>
                <FormBlock
                  data={supplier}
                  onChange={(f, v) => setSupplier((p) => ({ ...p, [f]: v }))}
                />
                {errors.supplier && (
                  <p className="text-[11px] text-red-400 mt-2 flex items-center gap-1">
                    <AlertCircle size={12} /> {errors.supplier}
                  </p>
                )}
              </Card>

              <Card title="კლიენტი" icon={<Building2 size={18} />}>
                {clients.length > 0 && (
                  <select
                    className={`mb-4 ${selectClass} h-12`}
                    value={selectedClientId}
                    onChange={(e) => handleClientSelect(e.target.value)}
                  >
                    <option value="">— აირჩიე კლიენტი სიიდან —</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.company || c.companyName || c.name || "უცნობი"}
                      </option>
                    ))}
                  </select>
                )}
                <FormBlock
                  data={client}
                  onChange={(f, v) => setClient((p) => ({ ...p, [f]: v }))}
                />
                {errors.client && (
                  <p className="text-[11px] text-red-400 mt-2 flex items-center gap-1">
                    <AlertCircle size={12} /> {errors.client}
                  </p>
                )}
              </Card>
            </div>
          </motion.div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <Card title="პროდუქტები" icon={<User size={18} />}>
              {/* Headers */}
              <div className="hidden md:grid grid-cols-12 gap-2 mb-2 px-3 text-[10px] uppercase text-muted-foreground font-bold tracking-widest">
                <div className="col-span-5">პროდუქტი</div>
                <div className="col-span-2 text-center">რაოდ.</div>
                <div className="col-span-2 text-right">ფასი</div>
                <div className="col-span-1 text-center">ერთ.</div>
                <div className="col-span-2 text-right">ჯამი</div>
              </div>

              {items.map((item, index) => (
                <div
                  key={item.id || index}
                  className="grid grid-cols-12 gap-2 items-center mb-2 p-3 rounded-xl bg-surface border border-border hover:border-border-strong transition"
                >
                  <select
                    className={`col-span-5 ${selectClass}`}
                    value={item.productId || item.product_id || ""}
                    onChange={(e) => handleProductSelect(index, e.target.value)}
                  >
                    <option value="">— აირჩიე პროდუქტი —</option>
                    {productOptions.map((p) => {
                      const displayPrice = p.salePrice ?? p.sale_price ?? p.price ?? 0;
                      return (
                        <option key={p.id} value={p.id}>
                          {p.name} — ₾{parseNumber(displayPrice, 0).toFixed(2)}
                        </option>
                      );
                    })}
                  </select>
                  {getStockWarning(item) && (
                    <p className="col-span-12 text-[11px] text-yellow-400 -mt-1">
                      {getStockWarning(item)}
                    </p>
                  )}

                  {!isServiceItem(item) && (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className="col-span-2 bg-input border border-border rounded-xl px-2 py-2 text-center text-sm font-mono text-foreground outline-none focus:border-primary/40 transition-colors"
                      value={item.qty}
                      onChange={(e) => updateItem(index, "qty", parseNumber(e.target.value, 0))}
                    />
                  )}

                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className={`${isServiceItem(item) ? "col-span-4" : "col-span-2"} bg-input border border-border rounded-xl px-2 py-2 text-right text-sm font-mono text-foreground outline-none focus:border-primary/40 transition-colors`}
                    value={item.price}
                    onChange={(e) => updateItem(index, "price", parseNumber(e.target.value, 0))}
                  />

                  <span className="col-span-1 text-center text-xs text-muted-foreground">{item.unit || "—"}</span>

                  <div className="col-span-2 flex items-center justify-end gap-2">
                    <span className="font-mono text-sm text-green-400 flex-1 text-right">
                      ₾ {itemTotal(item).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      className="text-red-500/50 hover:text-red-500 disabled:opacity-30"
                      onClick={() => removeItem(index)}
                      disabled={items.length <= 1}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}

              <Button onClick={addItem} variant="outline" className="mt-3 w-full flex items-center justify-center gap-2">
                <Plus size={16} /> ახალი პროდუქტი
              </Button>

              {errors.items && (
                <p className="text-[11px] text-red-400 mt-3 flex items-center gap-1">
                  <AlertCircle size={12} /> {errors.items}
                </p>
              )}

              <div className="border-t border-border mt-6 pt-6 flex justify-between items-center">
                <span className="text-xs uppercase text-muted-foreground tracking-widest">სულ</span>
                <span className="text-3xl font-black text-primary font-mono">
                  ₾ {subtotal.toFixed(2)}
                </span>
              </div>
            </Card>
          </motion.div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="space-y-6"
          >
            <div className="grid gap-6 md:grid-cols-2">
              <Card title="მიმწოდებელი" icon={<User size={18} />}>
                <PartyPreview data={supplier} />
              </Card>
              <Card title="კლიენტი" icon={<Building2 size={18} />}>
                <PartyPreview data={client} />
              </Card>
            </div>

            <Card title="ოპერაციის თარიღი" icon={<Calendar size={18} />}>
              <div className="text-lg font-mono text-foreground">{formatDateReadable(operationDate)}</div>
            </Card>

            <Card title="გადახდის ვადა" icon={<Calendar size={18} />}>
              <div className="text-lg font-mono text-foreground">{formatDateReadable(dueDate)}</div>
            </Card>

            <Card title="ინვოისის შაბლონი" icon={<FileText size={18} />}>
              <div className="text-sm font-bold text-foreground">
                {selectedTemplate?.name || "სისტემური სტანდარტული შაბლონი"}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                ეს ვიზუალი შეინახება ინვოისთან ერთად.
              </p>
            </Card>

            <Card title="ინვოისის შეჯამება" icon={<FileText size={18} />}>
              <div className="space-y-2">
                {items
                  .filter((i) => i.name?.trim())
                  .map((i, idx) => (
                    <div
                      key={i.id || idx}
                      className="flex justify-between items-center text-sm border-b border-border pb-2"
                    >
                      <div className="flex-1">
                        <span className="font-bold text-foreground">{i.name}</span>
                        <span className="text-muted-foreground ml-2">
                          {isServiceItem(i)
                            ? `₾${parseNumber(i.price).toFixed(2)}`
                            : `${parseNumber(i.qty)} ${i.unit} × ₾${parseNumber(i.price).toFixed(2)}`}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-green-400">
                        ₾ {itemTotal(i).toFixed(2)}
                      </span>
                    </div>
                  ))}
              </div>
              <div className="mt-6 pt-4 border-t border-border flex justify-between items-center">
                <span className="text-xs uppercase text-muted-foreground tracking-widest">სულ გადასახდელი</span>
                <span className="text-3xl font-black text-primary font-mono">
                  ₾ {subtotal.toFixed(2)}
                </span>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ACTION BAR */}
      <div className="fixed inset-x-0 bottom-8 flex justify-center z-50">
        <div className="bg-card/90 border border-border p-2 rounded-2xl flex gap-3 backdrop-blur-md shadow-lg">
          {step > 1 && (
            <Button variant="secondary" onClick={handleBack}>
              <ChevronLeft size={16} /> უკან
            </Button>
          )}
          {step < 3 ? (
            <Button onClick={handleNext}>
              გაგრძელება <ChevronRight size={16} />
            </Button>
          ) : (
            <Button onClick={saveInvoice} className="bg-green-500 hover:bg-green-600 text-white border-green-500" disabled={isSaving}>
              <Save size={16} /> დასრულება
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* FORM COMPONENTS */
const FIELD_LABELS = {
  company: "კომპანია / სახელი",
  name: "კომპანია / სახელი",
  code: "საიდენტიფიკაციო კოდი",
  identificationNumber: "საიდენტიფიკაციო კოდი",
  address: "მისამართი",
  email: "ელ-ფოსტა",
  phone: "ტელეფონი",
  bankName: "ბანკი",
  iban: "IBAN",
};

const HIDDEN_FORM_FIELDS = new Set(["clientId", "client_id"]);
const DUPLICATE_FORM_FIELDS = new Set(["name", "identificationNumber"]);

function FormBlock({ data, onChange }) {
  return (
    <div className="grid gap-4">
      {Object.keys(data)
        .filter((key) => !HIDDEN_FORM_FIELDS.has(key) && !DUPLICATE_FORM_FIELDS.has(key))
        .map((key) => (
          <FloatingInput
            key={key}
            label={FIELD_LABELS[key] || key}
            value={data[key]}
            onChange={(v) => onChange(key, v)}
          />
        ))}
    </div>
  );
}

function FloatingInput({ label, value, onChange }) {
  return (
    <input
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      placeholder={label}
      className="w-full h-12 rounded-xl bg-input border border-border px-4 text-sm text-foreground outline-none focus:border-primary/40 transition-colors"
    />
  );
}

function PartyPreview({ data }) {
  const hasData = Object.values(data).some((v) => v?.trim?.());
  if (!hasData) {
    return <p className="text-muted-foreground text-sm italic">ინფო არ არის შევსებული</p>;
  }
  return (
    <div className="space-y-2 text-sm">
      {data.company && (
        <div className="flex justify-between">
          <span className="text-muted-foreground">კომპანია:</span>
          <span className="font-bold text-foreground">{data.company}</span>
        </div>
      )}
      {data.code && (
        <div className="flex justify-between">
          <span className="text-muted-foreground">კოდი:</span>
          <span className="font-mono text-foreground">{data.code}</span>
        </div>
      )}
      {data.address && (
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">მისამართი:</span>
          <span className="text-right text-xs text-foreground">{data.address}</span>
        </div>
      )}
      {data.email && (
        <div className="flex justify-between">
          <span className="text-muted-foreground">Email:</span>
          <span className="text-xs text-foreground">{data.email}</span>
        </div>
      )}
      {data.phone && (
        <div className="flex justify-between">
          <span className="text-muted-foreground">ტელ:</span>
          <span className="font-mono text-xs text-foreground">{data.phone}</span>
        </div>
      )}
    </div>
  );
}
