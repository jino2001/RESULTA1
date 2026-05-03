import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";

const InventoryContext = createContext(null);

// ✅ უსაფრთხო ჰუკი კონტექსტისთვის
export function useInventory() {
  const context = useContext(InventoryContext);
  if (!context) {
    throw new Error("useInventory must be used within an InventoryProvider");
  }
  return context;
}

// ✅ ჰელპერი: localStorage-ის უსაფრთხო წაკითხვა
const loadInventoryFromStorage = () => {
  try {
    const raw = localStorage.getItem("inventory");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error("Failed to parse inventory from localStorage:", e);
    return [];
  }
};

// ✅ ჰელპერი: მონაცემების შენახვა
const saveInventoryToStorage = (products) => {
  try {
    localStorage.setItem("inventory", JSON.stringify(products));
    return true;
  } catch (e) {
    console.error("Failed to save inventory to localStorage:", e);
    return false;
  }
};

// ✅ ჰელპერი: უნიკალური ID გენერაცია
const generateId = () => crypto.randomUUID?.() || String(Date.now() + Math.random());

export function InventoryProvider({ children }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // 🔁 ინიციალიზაცია
  useEffect(() => {
    try {
      const saved = loadInventoryFromStorage();
      setProducts(saved);
      setError(null);
    } catch (e) {
      console.error("Error loading inventory:", e);
      setError("Failed to load inventory");
    } finally {
      setLoading(false);
    }
  }, []);

  // 💾 ავტომატური შენახვა ცვლილებისას
  useEffect(() => {
    if (!loading) {
      saveInventoryToStorage(products);
    }
  }, [products, loading]);

  // 📡 ტაბებს შორის სინქრონიზაცია
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === "inventory") {
        const updated = loadInventoryFromStorage();
        setProducts(updated);
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // ➕ პროდუქტის დამატება
  const addProduct = useCallback((productData) => {
    const newProduct = {
      id: generateId(),
      ...productData,
      quantity: Number(productData.quantity) || 0,
      price: Number(productData.price) || 0,
      createdAt: new Date().toISOString(),
    };

    setProducts((prev) => {
      const updated = [...prev, newProduct];
      saveInventoryToStorage(updated);
      return updated;
    });
    
    return newProduct;
  }, []);

  // ✏️ პროდუქტის განახლება
  const updateProduct = useCallback((id, updates) => {
    let success = false;
    
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === id);
      if (!exists) return prev;
      
      success = true;
      const updated = prev.map((product) =>
        product.id === id
          ? { 
              ...product, 
              ...updates,
              quantity: updates.quantity !== undefined ? Number(updates.quantity) : product.quantity,
              price: updates.price !== undefined ? Number(updates.price) : product.price,
              updatedAt: new Date().toISOString(),
            }
          : product
      );
      
      saveInventoryToStorage(updated);
      return updated;
    });
    
    return success;
  }, []);

  // 🗑️ პროდუქტის წაშლა
  const deleteProduct = useCallback((id) => {
    let deleted = false;
    
    setProducts((prev) => {
      const filtered = prev.filter((p) => p.id !== id);
      if (filtered.length !== prev.length) {
        deleted = true;
        saveInventoryToStorage(filtered);
        return filtered;
      }
      return prev;
    });
    
    return deleted;
  }, []);

  // 🔍 პროდუქტის მოძიება ID-ით
  const getProductById = useCallback((id) => {
    return products.find((p) => p.id === id) || null;
  }, [products]);

  // 📊 სტატისტიკის მიღება (ოფციონალური, მაგრამ სასარგებლო)
  const getInventoryStats = useCallback(() => {
    const totalItems = products.reduce((sum, p) => sum + (p.quantity || 0), 0);
    const totalValue = products.reduce((sum, p) => sum + (p.price || 0) * (p.quantity || 0), 0);
    const lowStock = products.filter((p) => (p.quantity || 0) < (p.lowStockThreshold || 5));
    
    return {
      totalProducts: products.length,
      totalItems,
      totalValue: parseFloat(totalValue.toFixed(2)),
      lowStockCount: lowStock.length,
      lowStockProducts: lowStock,
    };
  }, [products]);

  // ♻️ ხელით განახლება (თუ საჭირო გახდა)
  const refresh = useCallback(() => {
    setLoading(true);
    try {
      const saved = loadInventoryFromStorage();
      setProducts(saved);
      setError(null);
    } catch (e) {
      console.error("Error refreshing inventory:", e);
      setError("Failed to refresh");
    } finally {
      setLoading(false);
    }
  }, []);

  // 🧠 მემორიზებული კონტექსტის მნიშვნელობა
  const value = useMemo(() => ({
    products,
    loading,
    error,
    addProduct,
    updateProduct,
    deleteProduct,
    getProductById,
    getInventoryStats,
    refresh,
  }), [products, loading, error, addProduct, updateProduct, deleteProduct, getProductById, getInventoryStats, refresh]);

  return (
    <InventoryContext.Provider value={value}>
      {children}
    </InventoryContext.Provider>
  );
}