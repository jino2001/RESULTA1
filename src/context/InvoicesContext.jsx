import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";

const InvoicesContext = createContext();

export function InvoicesProvider({ children }) {
  const { user } = useAuth();

  const [invoices, setInvoices] = useState([]);
  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    if (!user) {
      setInvoices([]);
      setSupplier(null);
      setLoading(false);
      return;
    }

    const allInv = JSON.parse(localStorage.getItem("allInvoices") || "{}");
    setInvoices(allInv[user.email] || []);

    const allSup = JSON.parse(localStorage.getItem("allSuppliers") || "{}");

    setSupplier(
      allSup[user.email] || {
        company: "",
        address: "",
        email: user.email,
        phone: "",
        code: "",
        logo: "",
      },
    );

    setLoading(false);
  }, [user]);

  const addInvoice = (invoice) => {
    if (!user) return null;

    // ჯამის გამოთვლა პროდუქტის მიხედვით
    const total = (invoice.items || []).reduce(
      (sum, item) => sum + (item.price * item.qty || 0),
      0,
    );

    const newInvoice = {
      ...invoice,
      id: Date.now(),
      createdAt: new Date().toISOString().slice(0, 10),
      status: invoice.status || "unpaid",
      includeVat: false,
      total, // ჯამი ავტომატურად
    };

    const all = JSON.parse(localStorage.getItem("allInvoices") || "{}");
    const updated = [...invoices, newInvoice];

    all[user.email] = updated;

    localStorage.setItem("allInvoices", JSON.stringify(all));
    setInvoices(updated);

    return newInvoice;
  };

  const updateInvoice = (id, changes) => {
    const updated = invoices.map((inv) =>
      inv.id === id ? { ...inv, ...changes } : inv,
    );

    const all = JSON.parse(localStorage.getItem("allInvoices") || "{}");
    all[user.email] = updated;

    localStorage.setItem("allInvoices", JSON.stringify(all));
    setInvoices(updated);
  };

  const deleteInvoice = (id) => {
    const updated = invoices.filter((inv) => inv.id !== id);

    const all = JSON.parse(localStorage.getItem("allInvoices") || "{}");
    all[user.email] = updated;

    localStorage.setItem("allInvoices", JSON.stringify(all));
    setInvoices(updated);
  };

  return (
    <InvoicesContext.Provider
      value={{
        invoices,
        supplier,
        loading,
        addInvoice,
        updateInvoice,
        deleteInvoice,
      }}
    >
      {children}
    </InvoicesContext.Provider>
  );
}

export function useInvoices() {
  return useContext(InvoicesContext);
}
