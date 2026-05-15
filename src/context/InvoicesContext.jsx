import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import { useFinancial } from "./FinancialContext";
import { useClients } from "./ClientsContext";
import { useInventory } from "./InventoryContext";
import { useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { updateLinkedPaymentStatus } from "../utils/paymentStatusSync";
import {
  DOCUMENT_LIMIT_MESSAGE,
  enforceLimit,
  getPlanFeatures,
  isInCurrentMonth,
} from "../utils/planFeatures";

const InvoicesContext = createContext();

const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

const getLocalDateString = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
};

const invoiceSelect =
  "id, user_id, client_id, sale_id, invoice_number, issue_date, due_date, status, subtotal, tax_amount, total_amount, notes, created_at";

const itemSelect =
  "id, invoice_id, product_id, description, quantity, unit_price, total, created_at";

const toClientView = (client) => {
  if (!client) return {};
  const identificationNumber =
    client.identification_number ?? client.identificationNumber ?? client.code ?? "";

  return {
    clientId: client.id || client.clientId || client.client_id || "",
    client_id: client.id || client.clientId || client.client_id || "",
    company: client.name || client.company || "",
    name: client.name || client.company || "",
    code: identificationNumber,
    identificationNumber,
    address: client.address || "",
    email: client.email || "",
    phone: client.phone || "",
  };
};

const toInvoiceItemView = (item, product = null) => {
  const quantity = parseNumber(item.quantity ?? item.qty, 0);
  const unitPrice = parseNumber(item.unit_price ?? item.unitPrice ?? item.price, 0);
  const description = item.description || product?.name || "";

  return {
    id: item.id,
    invoiceId: item.invoice_id,
    invoice_id: item.invoice_id,
    productId: item.product_id,
    product_id: item.product_id,
    description,
    name: description,
    product: description,
    unit: item.unit || product?.unit || "",
    quantity,
    qty: quantity,
    unitPrice,
    unit_price: unitPrice,
    price: unitPrice,
    total: parseNumber(item.total, quantity * unitPrice),
    createdAt: item.created_at,
    created_at: item.created_at,
  };
};

const toInvoiceView = (invoice, items = [], client = null) => {
  const mappedItems = items.map(toInvoiceItemView);
  const subtotal = parseNumber(invoice.subtotal, 0);
  const taxAmount = parseNumber(invoice.tax_amount, 0);
  const totalAmount = parseNumber(invoice.total_amount, subtotal + taxAmount);

  return {
    id: invoice.id,
    userId: invoice.user_id,
    user_id: invoice.user_id,
    clientId: invoice.client_id,
    client_id: invoice.client_id,
    saleId: invoice.sale_id,
    sale_id: invoice.sale_id,
    invoiceNumber: invoice.invoice_number || "",
    invoice_number: invoice.invoice_number || "",
    issueDate: invoice.issue_date,
    issue_date: invoice.issue_date,
    dueDate: invoice.due_date,
    due_date: invoice.due_date,
    date: invoice.issue_date,
    status: invoice.status || "unpaid",
    subtotal,
    taxAmount,
    tax_amount: taxAmount,
    totalAmount,
    total_amount: totalAmount,
    total: totalAmount,
    notes: invoice.notes || "",
    createdAt: invoice.created_at,
    created_at: invoice.created_at,
    client: toClientView(client),
    items: mappedItems,
  };
};

const toInvoiceRow = (invoice, userId) => {
  const subtotal = parseNumber(invoice.subtotal ?? invoice.total, 0);
  const taxAmount = parseNumber(invoice.taxAmount ?? invoice.tax_amount, 0);
  const totalAmount = parseNumber(
    invoice.totalAmount ?? invoice.total_amount,
    subtotal + taxAmount,
  );

  return {
    user_id: userId,
    client_id: invoice.clientId || invoice.client_id || invoice.client?.clientId || invoice.client?.client_id || null,
    sale_id: invoice.saleId || invoice.sale_id || null,
    invoice_number: invoice.invoiceNumber || invoice.invoice_number || String(invoice.id || ""),
    issue_date: invoice.issueDate || invoice.issue_date || invoice.date || getLocalDateString(),
    due_date: invoice.dueDate || invoice.due_date || null,
    status: invoice.status || "unpaid",
    subtotal,
    tax_amount: taxAmount,
    total_amount: totalAmount,
    notes: invoice.notes || "",
  };
};

const toInvoiceItemRow = (invoiceId, item) => {
  const quantity = parseNumber(item.quantity ?? item.qty, 0);
  const unitPrice = parseNumber(item.unitPrice ?? item.unit_price ?? item.price, 0);

  return {
    invoice_id: invoiceId,
    product_id: item.productId || item.product_id || null,
    description: item.description || item.name || item.product || "",
    quantity,
    unit_price: unitPrice,
    total: parseNumber(item.total, quantity * unitPrice),
  };
};

const getErrorMessage = (error, fallback) => error?.message || fallback;

const invoiceSaleNote = (invoiceNumber, notes = "") => {
  const sourceNote = `ინვოისიდან გენერირებული: INV-${invoiceNumber || ""}`;
  return notes ? `${sourceNote}. ${notes}` : sourceNote;
};

const syncProductSalePrices = async (items = [], userId) => {
  if (!userId) return;

  const latestPrices = new Map();
  (items || []).forEach((item) => {
    const productId = item.productId || item.product_id;
    if (!productId) return;
    const price = parseNumber(item.unitPrice ?? item.unit_price ?? item.price, 0);
    if (price <= 0) return;
    latestPrices.set(String(productId), { productId, price });
  });

  await Promise.all([...latestPrices.values()].map(async ({ productId, price }) => {
    const { error } = await supabase
      .from("products")
      .update({ sale_price: price })
      .eq("id", productId)
      .eq("user_id", userId);

    if (error) {
      console.error("Failed to sync product sale_price from invoice:", {
        message: error?.message,
        details: error?.details,
        hint: error?.hint,
        code: error?.code,
        error,
      });
      throw error;
    }
  }));

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("inventory:refresh"));
  }
};

export function InvoicesProvider({ children }) {
  const { user, profile } = useAuth();
  const { addSale, refresh: refreshFinancial } = useFinancial();
  const { clients: contextClients = [] } = useClients();
  const { products: contextProducts = [] } = useInventory();
  const location = useLocation();

  const [invoices, setInvoices] = useState([]);
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasFetchedRef = useRef(false);
  const lastUserIdRef = useRef(null);
  const invoicesRef = useRef([]);
  const clientsRef = useRef([]);
  const productsRef = useRef([]);

  useEffect(() => {
    invoicesRef.current = invoices;
  }, [invoices]);

  useEffect(() => {
    clientsRef.current = contextClients;
  }, [contextClients]);

  useEffect(() => {
    productsRef.current = contextProducts;
  }, [contextProducts]);

  const loadInvoices = useCallback(async (force = true) => {
    if (!user?.id) {
      setInvoices([]);
      setSupplier(null);
      setError(null);
      setLoading(false);
      hasFetchedRef.current = false;
      lastUserIdRef.current = null;
      return [];
    }

    if (!force && hasFetchedRef.current && lastUserIdRef.current === user.id) {
      setLoading(false);
      return invoicesRef.current;
    }

    const pathname = location.pathname || "";
    const shouldLoad =
      pathname.startsWith("/dashboard") ||
      pathname.startsWith("/invoices") ||
      pathname.startsWith("/sales");

    if (!force && !shouldLoad) {
      setLoading(false);
      return invoicesRef.current;
    }

    setLoading(true);
    setError(null);

    try {
      const { data: invoiceRows, error: invoicesError } = await supabase
        .from("invoices")
        .select(invoiceSelect)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (invoicesError) throw invoicesError;

      const rows = invoiceRows || [];
      const invoiceIds = rows.map((invoice) => invoice.id);
      const clientIds = [...new Set(rows.map((invoice) => invoice.client_id).filter(Boolean))];

      const availableClients = clientsRef.current || [];
      const availableProducts = productsRef.current || [];

      const clientLookup = availableClients.length
        ? {
            data: availableClients
              .filter((client) => clientIds.map(String).includes(String(client.id)))
              .map((client) => client.raw || {
                id: client.id,
                name: client.name || client.company,
                identification_number: client.identificationNumber || client.code,
                email: client.email,
                phone: client.phone,
                address: client.address,
              }),
            error: null,
          }
        : clientIds.length
          ? supabase
              .from("clients")
              .select("id, name, identification_number, email, phone, address")
              .in("id", clientIds)
              .eq("user_id", user.id)
          : Promise.resolve({ data: [], error: null });

      const [
        { data: itemRows, error: itemsError },
        { data: clientRows, error: clientsError },
      ] =
        await Promise.all([
          invoiceIds.length
            ? supabase.from("invoice_items").select(itemSelect).in("invoice_id", invoiceIds)
            : Promise.resolve({ data: [], error: null }),
          clientLookup,
        ]);

      if (itemsError) throw itemsError;
      if (clientsError) throw clientsError;

      const productIds = [
        ...new Set((itemRows || []).map((item) => item.product_id).filter(Boolean)),
      ];
      const productLookup = availableProducts.length
        ? {
            data: availableProducts
              .filter((product) => productIds.map(String).includes(String(product.id)))
              .map((product) => ({
                id: product.id,
                name: product.name,
                unit: product.unit,
              })),
            error: null,
          }
        : productIds.length
          ? await supabase
              .from("products")
              .select("id, name, unit")
              .in("id", productIds)
              .eq("user_id", user.id)
          : { data: [], error: null };
      const { data: productRows, error: productsError } = productLookup;

      if (productsError) throw productsError;

      const itemsByInvoice = (itemRows || []).reduce((acc, item) => {
        acc[item.invoice_id] = [...(acc[item.invoice_id] || []), item];
        return acc;
      }, {});
      const clientsById = (clientRows || []).reduce((acc, client) => {
        acc[client.id] = client;
        return acc;
      }, {});
      const productsById = (productRows || []).reduce((acc, product) => {
        acc[product.id] = product;
        return acc;
      }, {});

      const mapped = rows.map((invoice) =>
        toInvoiceView(
          invoice,
          (itemsByInvoice[invoice.id] || []).map((item) =>
            toInvoiceItemView(item, productsById[item.product_id]),
          ),
          clientsById[invoice.client_id],
        ),
      );

      setInvoices(mapped);
      setSupplier({
        company: "",
        address: "",
        email: user.email || "",
        phone: "",
        code: "",
        logo: "",
      });
      hasFetchedRef.current = true;
      lastUserIdRef.current = user.id;
      return mapped;
    } catch (err) {
      console.error("Error loading invoices from Supabase:", err);
      setError(getErrorMessage(err, "ინვოისების ჩატვირთვა ვერ მოხერხდა"));
      setInvoices([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, [location.pathname, user?.email, user?.id]);

  useEffect(() => {
    loadInvoices(false);
  }, [loadInvoices]);

  const addInvoice = useCallback(
    async (invoice) => {
      if (!user?.id) {
        const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
        setError(authError.message);
        throw authError;
      }

      const validItems = (invoice.items || []).filter(
        (item) =>
          (item.description || item.name || item.product)?.trim?.() &&
          (item.productId || item.product_id),
      );
      const subtotal = validItems.reduce(
        (sum, item) =>
          sum +
          parseNumber(item.quantity ?? item.qty, 0) *
            parseNumber(item.unitPrice ?? item.unit_price ?? item.price, 0),
        0,
      );
      const invoiceData = {
        ...invoice,
        subtotal,
        taxAmount: parseNumber(invoice.taxAmount ?? invoice.tax_amount, 0),
        totalAmount: parseNumber(invoice.totalAmount ?? invoice.total_amount, subtotal),
      };

      setError(null);

      const features = getPlanFeatures(profile || user);
      enforceLimit(
        invoicesRef.current.filter((item) =>
          isInCurrentMonth(item.createdAt || item.created_at || item.issueDate || item.issue_date || item.date),
        ).length,
        features?.documentLimitPerMonth,
        DOCUMENT_LIMIT_MESSAGE,
      );

      const { data: insertedInvoice, error: insertError } = await supabase
        .from("invoices")
        .insert(toInvoiceRow(invoiceData, user.id))
        .select(invoiceSelect)
        .single();

      if (insertError) {
        console.error("Failed to create invoice in Supabase:", insertError);
        setError(getErrorMessage(insertError, "ინვოისის შექმნა ვერ მოხერხდა"));
        throw insertError;
      }

      const itemRows = validItems.map((item) => toInvoiceItemRow(insertedInvoice.id, item));
      let insertedItems = [];

      if (itemRows.length > 0) {
        const { data, error: itemsError } = await supabase
          .from("invoice_items")
          .insert(itemRows)
          .select(itemSelect);

        if (itemsError) {
          console.error("Failed to create invoice items in Supabase:", itemsError);
          await supabase
            .from("invoices")
            .delete()
            .eq("id", insertedInvoice.id)
            .eq("user_id", user.id);
          setError(getErrorMessage(itemsError, "ინვოისის პოზიციების შენახვა ვერ მოხერხდა"));
          throw itemsError;
        }

        insertedItems = data || [];
      }

      await syncProductSalePrices(insertedItems, user.id);

      let linkedSale = null;
      try {
        linkedSale = await addSale({
          invoiceId: insertedInvoice.id,
          invoice_id: insertedInvoice.id,
          invoiceNumber: insertedInvoice.invoice_number,
          invoice_number: insertedInvoice.invoice_number,
          client: invoice.client?.company || invoice.client?.name || "",
          clientId: insertedInvoice.client_id,
          client_id: insertedInvoice.client_id,
          date: insertedInvoice.issue_date,
          saleDate: insertedInvoice.issue_date,
          sale_date: insertedInvoice.issue_date,
          status: insertedInvoice.status || "unpaid",
          paymentStatus: insertedInvoice.status || "unpaid",
          subtotal: insertedInvoice.subtotal,
          taxAmount: insertedInvoice.tax_amount,
          tax_amount: insertedInvoice.tax_amount,
          totalAmount: insertedInvoice.total_amount,
          total_amount: insertedInvoice.total_amount,
          amount: insertedInvoice.total_amount,
          notes: invoiceSaleNote(insertedInvoice.invoice_number, insertedInvoice.notes),
          comment: invoiceSaleNote(insertedInvoice.invoice_number, insertedInvoice.notes),
          items: insertedItems.map(toInvoiceItemView),
        });
        await refreshFinancial?.();
      } catch (saleError) {
        console.error("Failed to create linked sale for invoice:", saleError);
        throw saleError;
      }

      const newInvoice = toInvoiceView(
        { ...insertedInvoice, sale_id: linkedSale?.id || insertedInvoice.sale_id },
        insertedItems.map((item) =>
          toInvoiceItemView(
            item,
            (invoice.items || []).find(
              (sourceItem) => String(sourceItem.productId || sourceItem.product_id) === String(item.product_id),
            ),
          ),
        ),
        invoice.client,
      );
      setInvoices((current) => [newInvoice, ...current]);
      return newInvoice;
    },
    [addSale, profile, refreshFinancial, user, user?.id],
  );

  const updateInvoice = useCallback(
    async (id, changes) => {
      if (!user?.id) return false;

      setError(null);
      const { data, error: updateError } = await supabase
        .from("invoices")
        .update(toInvoiceRow(changes, user.id))
        .eq("id", id)
        .eq("user_id", user.id)
        .select(invoiceSelect)
        .maybeSingle();

      if (updateError) {
        console.error("Failed to update invoice in Supabase:", updateError);
        setError(getErrorMessage(updateError, "ინვოისის განახლება ვერ მოხერხდა"));
        throw updateError;
      }

      if (!data) return false;

      if (["paid", "unpaid"].includes(data.status)) {
        await updateLinkedPaymentStatus({
          supabase,
          userId: user.id,
          type: "invoice",
          id,
          status: data.status,
        });
      }

      setInvoices((current) =>
        current.map((invoice) =>
          String(invoice.id) === String(id)
            ? toInvoiceView(data, invoice.items || [], invoice.client)
            : invoice,
        ),
      );
      return true;
    },
    [user?.id],
  );

  const deleteInvoice = useCallback(
    async (id) => {
      if (!user?.id) return false;

      setError(null);
      const { error: deleteError } = await supabase
        .from("invoices")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (deleteError) {
        console.error("Failed to delete invoice from Supabase:", deleteError);
        setError(getErrorMessage(deleteError, "ინვოისის წაშლა ვერ მოხერხდა"));
        throw deleteError;
      }

      setInvoices((current) => current.filter((invoice) => String(invoice.id) !== String(id)));
      return true;
    },
    [user?.id],
  );

  const getInvoiceById = useCallback(
    async (id) => {
      if (!user?.id || !id) return null;

      setError(null);
      const { data: invoiceRow, error: invoiceError } = await supabase
        .from("invoices")
        .select(invoiceSelect)
        .eq("id", id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (invoiceError) {
        console.error("Failed to fetch invoice from Supabase:", invoiceError);
        setError(getErrorMessage(invoiceError, "ინვოისის ჩატვირთვა ვერ მოხერხდა"));
        throw invoiceError;
      }

      if (!invoiceRow) return null;

      const [{ data: itemRows, error: itemsError }, { data: clientRow, error: clientError }] =
        await Promise.all([
          supabase.from("invoice_items").select(itemSelect).eq("invoice_id", invoiceRow.id),
          invoiceRow.client_id
            ? supabase
                .from("clients")
                .select("id, name, identification_number, email, phone, address")
                .eq("id", invoiceRow.client_id)
                .eq("user_id", user.id)
                .maybeSingle()
            : Promise.resolve({ data: null, error: null }),
        ]);

      if (itemsError) throw itemsError;
      if (clientError) throw clientError;

      const productIds = [
        ...new Set((itemRows || []).map((item) => item.product_id).filter(Boolean)),
      ];
      const { data: productRows, error: productsError } = productIds.length
        ? await supabase
            .from("products")
            .select("id, name, unit")
            .in("id", productIds)
            .eq("user_id", user.id)
        : { data: [], error: null };

      if (productsError) throw productsError;

      const productsById = (productRows || []).reduce((acc, product) => {
        acc[product.id] = product;
        return acc;
      }, {});
      const mapped = toInvoiceView(
        invoiceRow,
        (itemRows || []).map((item) => toInvoiceItemView(item, productsById[item.product_id])),
        clientRow,
      );
      setInvoices((current) => {
        const exists = current.some((invoice) => String(invoice.id) === String(mapped.id));
        return exists
          ? current.map((invoice) => (String(invoice.id) === String(mapped.id) ? mapped : invoice))
          : [mapped, ...current];
      });
      return mapped;
    },
    [user?.id],
  );

  const value = useMemo(
    () => ({
      invoices,
      supplier,
      loading,
      error,
      addInvoice,
      updateInvoice,
      deleteInvoice,
      getInvoiceById,
      refresh: loadInvoices,
    }),
    [
      invoices,
      supplier,
      loading,
      error,
      addInvoice,
      updateInvoice,
      deleteInvoice,
      getInvoiceById,
      loadInvoices,
    ],
  );

  return <InvoicesContext.Provider value={value}>{children}</InvoicesContext.Provider>;
}

export function useInvoices() {
  return useContext(InvoicesContext);
}
