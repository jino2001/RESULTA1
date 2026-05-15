import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "./AuthContext";
import { PRODUCT_LIMIT_MESSAGE, enforceLimit, getPlanFeatures } from "../utils/planFeatures";

const InventoryContext = createContext(null);

export function useInventory() {
  const context = useContext(InventoryContext);
  if (!context) {
    throw new Error("useInventory must be used within an InventoryProvider");
  }
  return context;
}

const productSelect =
  "id, user_id, name, sku, unit, purchase_price, sale_price, stock_quantity, created_at";

const parseNumber = (value, fallback = 0) => {
  const num = typeof value === "number" ? value : parseFloat(value);
  return isNaN(num) ? fallback : num;
};

const logSupabaseError = (label, error) => {
  console.error(label, {
    message: error?.message,
    details: error?.details,
    hint: error?.hint,
    code: error?.code,
    error,
  });
};

const toSafeError = (error, fallback) => {
  const safeError = new Error(error?.message || fallback);
  safeError.details = error?.details;
  safeError.hint = error?.hint;
  safeError.code = error?.code;
  return safeError;
};

const toProductView = (product) => {
  const quantity = parseNumber(product.stock_quantity, 0);
  const purchasePrice = parseNumber(product.purchase_price, 0);
  const salePrice = parseNumber(product.sale_price, purchasePrice);

  return {
    id: product.id,
    userId: product.user_id,
    name: product.name || "",
    sku: product.sku || "",
    unit: product.unit || "ცალი",
    quantity,
    qty: quantity,
    stockQuantity: quantity,
    price: purchasePrice,
    basePrice: purchasePrice,
    costPrice: purchasePrice,
    purchasePrice,
    salePrice,
    totalValue: quantity * purchasePrice,
    totalSoldValue: 0,
    hasAdditionalCosts: false,
    lowStockThreshold: 5,
    category: "ზოგადი",
    description: "",
    createdAt: product.created_at,
    created_at: product.created_at,
    raw: product,
  };
};

const toProductRow = (data, userId) => {
  const purchasePrice = parseNumber(
    data.purchasePrice ?? data.purchase_price ?? data.costPrice ?? data.basePrice ?? data.price,
    0,
  );
  const salePrice = parseNumber(
    data.salePrice ?? data.sale_price ?? data.price ?? data.costPrice ?? data.basePrice,
    purchasePrice,
  );

  return {
    ...(userId ? { user_id: userId } : {}),
    name: data.name?.trim() || "",
    sku: data.sku?.trim() || null,
    unit: data.unit || "ცალი",
    purchase_price: purchasePrice,
    sale_price: salePrice,
    stock_quantity: parseNumber(data.stockQuantity ?? data.stock_quantity ?? data.qty ?? data.quantity, 0),
  };
};

const getErrorMessage = (error, fallback) => error?.message || fallback;

export function InventoryProvider({ children }) {
  const { user, profile, authLoading } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const hasFetchedRef = useRef(false);
  const lastUserIdRef = useRef(null);

  const loadProducts = useCallback(async (force = false) => {
    if (authLoading) {
      setLoading(true);
      return;
    }

    if (!user?.id) {
      setProducts([]);
      setLoading(false);
      setError(null);
      hasFetchedRef.current = false;
      lastUserIdRef.current = null;
      return;
    }

    if (!force && hasFetchedRef.current && lastUserIdRef.current === user.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase
        .from("products")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (fetchError) throw fetchError;
      setProducts((data || []).map(toProductView));
      hasFetchedRef.current = true;
      lastUserIdRef.current = user.id;
    } catch (err) {
      logSupabaseError("Error loading products from Supabase", err);
      setError(getErrorMessage(err, "პროდუქტების ჩატვირთვა ვერ მოხერხდა"));
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [authLoading, user?.id]);

  const refresh = useCallback(() => loadProducts(true), [loadProducts]);

  useEffect(() => {
    loadProducts(false);

    if (typeof window === "undefined") return undefined;

    const handleRefresh = () => {
      refresh();
    };

    window.addEventListener("inventory:refresh", handleRefresh);
    return () => window.removeEventListener("inventory:refresh", handleRefresh);
  }, [loadProducts, refresh]);

  const addProduct = useCallback(
    async (productData) => {
      if (!user?.id) {
        const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
        setError(authError.message);
        throw authError;
      }

      const features = getPlanFeatures(profile || user);
      enforceLimit(products.length, features?.productLimit, PRODUCT_LIMIT_MESSAGE);

      const { data, error: insertError } = await supabase
        .from("products")
        .insert(toProductRow(productData, user.id))
        .select("*")
        .single();

      if (insertError) {
        logSupabaseError("Failed to create product in Supabase", insertError);
        const safeError = toSafeError(insertError, "პროდუქტის დამატება ვერ მოხერხდა");
        setError(safeError.message);
        throw safeError;
      }

      await refresh();
      return data ? toProductView(data) : null;
    },
    [products.length, profile, refresh, user, user?.id],
  );

  const updateProduct = useCallback(
    async (id, updates) => {
      if (!user?.id) {
        const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
        setError(authError.message);
        throw authError;
      }

      const current = products.find((product) => product.id === id);
      const { error: updateError } = await supabase
        .from("products")
        .update(toProductRow({ ...(current || {}), ...updates }))
        .eq("id", id)
        .eq("user_id", user.id);

      if (updateError) {
        logSupabaseError("Failed to update product in Supabase", updateError);
        const safeError = toSafeError(updateError, "პროდუქტის განახლება ვერ მოხერხდა");
        setError(safeError.message);
        throw safeError;
      }

      await refresh();
      return true;
    },
    [products, refresh, user?.id],
  );

  const deleteProduct = useCallback(
    async (id) => {
      if (!user?.id) {
        const authError = new Error("მომხმარებელი ავტორიზებული არ არის");
        setError(authError.message);
        throw authError;
      }

      const { error: deleteError } = await supabase
        .from("products")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);

      if (deleteError) {
        logSupabaseError("Failed to delete product from Supabase", deleteError);
        const safeError = toSafeError(deleteError, "პროდუქტის წაშლა ვერ მოხერხდა");
        setError(safeError.message);
        throw safeError;
      }

      await refresh();
      return true;
    },
    [refresh, user?.id],
  );

  const getProductById = useCallback(
    (id) => products.find((product) => product.id === id) || null,
    [products],
  );

  const getInventoryStats = useCallback(() => {
    const totalItems = products.reduce((sum, product) => sum + parseNumber(product.quantity, 0), 0);
    const totalValue = products.reduce(
      (sum, product) => sum + parseNumber(product.price, 0) * parseNumber(product.quantity, 0),
      0,
    );

    return {
      totalProducts: products.length,
      totalItems,
      totalValue: parseFloat(totalValue.toFixed(2)),
      lowStockCount: 0,
      lowStockProducts: [],
    };
  }, [products]);

  const value = useMemo(
    () => ({
      products,
      loading,
      error,
      addProduct,
      updateProduct,
      deleteProduct,
      getProductById,
      getInventoryStats,
      refresh,
    }),
    [
      products,
      loading,
      error,
      addProduct,
      updateProduct,
      deleteProduct,
      getProductById,
      getInventoryStats,
      refresh,
    ],
  );

  return (
    <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>
  );
}
