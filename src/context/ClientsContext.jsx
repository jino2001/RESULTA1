import { createContext, useContext, useEffect, useState, useCallback, useMemo } from "react";
import { useAuth } from "./AuthContext";

const ClientsContext = createContext(null);

// ✅ უსაფრთხო ჰუკი კონტექსტისთვის
export function useClients() {
  const context = useContext(ClientsContext);
  if (!context) {
    throw new Error("useClients must be used within a ClientsProvider");
  }
  return context;
}

// ✅ ჰელპერი: localStorage-ის უსაფრთხო წაკითხვა
const loadClientsFromStorage = (email) => {
  try {
    const raw = localStorage.getItem("allClients");
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (e) {
    console.error("Failed to parse allClients from localStorage:", e);
    return {};
  }
};

// ✅ ჰელპერი: მონაცემების შენახვა
const saveClientsToStorage = (allClients) => {
  try {
    localStorage.setItem("allClients", JSON.stringify(allClients));
    return true;
  } catch (e) {
    console.error("Failed to save clients to localStorage:", e);
    return false;
  }
};

export function ClientsProvider({ children }) {
  const { user } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 🔁 მონაცემების ჩატვირთვა
  const loadClients = useCallback(() => {
    if (!user?.email) {
      setClients([]);
      setLoading(false);
      return;
    }

    try {
      const allClients = loadClientsFromStorage();
      const userClients = allClients[user.email] || [];
      setClients(userClients);
      setError(null);
    } catch (e) {
      console.error("Error loading clients:", e);
      setError("Failed to load clients");
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, [user?.email]);

  // 🔄 ინიციალიზაცია + ტაბებს შორის სინქრონიზაცია
  useEffect(() => {
    loadClients();

    // 📡 სინქრონიზაცია სხვა ტაბებთან
    const handleStorageChange = (e) => {
      if (e.key === "allClients" && user?.email) {
        loadClients();
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [loadClients, user?.email]);

  // ➕ ახალი კლიენტის დამატება
  const addClient = useCallback((data) => {
    if (!user?.email) return null;

    const newClient = {
      id: crypto.randomUUID?.() || String(Date.now() + Math.random()),
      ...data,
      invoices: 0,
      createdAt: new Date().toISOString(),
    };

    const allClients = loadClientsFromStorage();
    const userClients = allClients[user.email] || [];
    const updated = [...userClients, newClient];
    
    allClients[user.email] = updated;
    
    if (saveClientsToStorage(allClients)) {
      setClients(updated);
      return newClient;
    }
    return null;
  }, [user?.email]);

  // ✏️ კლიენტის განახლება
  const updateClient = useCallback((id, updates) => {
    if (!user?.email) return false;

    const allClients = loadClientsFromStorage();
    const userClients = allClients[user.email] || [];
    const updated = userClients.map(client => 
      client.id === id ? { ...client, ...updates, updatedAt: new Date().toISOString() } : client
    );

    if (updated.length === userClients.length) {
      allClients[user.email] = updated;
      if (saveClientsToStorage(allClients)) {
        setClients(updated);
        return true;
      }
    }
    return false;
  }, [user?.email]);

  // 🗑️ კლიენტის წაშლა
  const deleteClient = useCallback((id) => {
    if (!user?.email) return false;

    const allClients = loadClientsFromStorage();
    const userClients = allClients[user.email] || [];
    const filtered = userClients.filter(client => client.id !== id);

    if (filtered.length !== userClients.length) {
      allClients[user.email] = filtered;
      if (saveClientsToStorage(allClients)) {
        setClients(filtered);
        return true;
      }
    }
    return false;
  }, [user?.email]);

  // 🔍 კლიენტის მოძიება ID-ით
  const getClientById = useCallback((id) => {
    return clients.find(client => client.id === id) || null;
  }, [clients]);

  // 🧠 მემორიზებული კონტექსტის მნიშვნელობა
  const value = useMemo(() => ({
    clients,
    loading,
    error,
    addClient,
    updateClient,
    deleteClient,
    getClientById,
    refresh: loadClients, // ✅ ხელით განახლების შესაძლებლობა
  }), [clients, loading, error, addClient, updateClient, deleteClient, getClientById, loadClients]);

  return (
    <ClientsContext.Provider value={value}>
      {children}
    </ClientsContext.Provider>
  );
}