export const PAYMENT_STATUSES = ["paid", "unpaid", "refunded", "cancelled"];

export const normalizeLinkedPaymentStatus = (status) => {
  if (PAYMENT_STATUSES.includes(status)) return status;
  return status === "payable" ? "unpaid" : "paid";
};

export async function updateLinkedPaymentStatus({ supabase, userId, type, id, status }) {
  const nextStatus = normalizeLinkedPaymentStatus(status);

  if (!supabase || !userId || !id || !["invoice", "sale"].includes(type)) {
    throw new Error("Invalid payment status sync request");
  }

  if (type === "invoice") {
    const { data: invoice, error: invoiceError } = await supabase
      .from("invoices")
      .update({ status: nextStatus })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id, sale_id, status")
      .maybeSingle();

    if (invoiceError) {
      console.error("Failed to update invoice payment status:", invoiceError);
      throw invoiceError;
    }

    if (invoice?.sale_id && ["paid", "unpaid"].includes(nextStatus)) {
      const { data: sale, error: saleFetchError } = await supabase
        .from("sales")
        .select("id, status")
        .eq("id", invoice.sale_id)
        .eq("user_id", userId)
        .maybeSingle();

      if (saleFetchError) {
        console.error("Failed to fetch linked sale for payment status sync:", saleFetchError);
        throw saleFetchError;
      }

      const shouldSyncSale =
        sale && (nextStatus === "paid" || !["refunded", "cancelled"].includes(sale.status));

      if (shouldSyncSale) {
        const { error: saleError } = await supabase
          .from("sales")
          .update({ status: nextStatus })
          .eq("id", sale.id)
          .eq("user_id", userId);

        if (saleError) {
          console.error("Failed to sync sale payment status from invoice:", saleError);
          throw saleError;
        }
      }
    }

    return invoice;
  }

  const { data: sale, error: saleError } = await supabase
    .from("sales")
    .update({ status: nextStatus })
    .eq("id", id)
    .eq("user_id", userId)
    .select("id, invoice_id, status")
    .maybeSingle();

  if (saleError) {
    console.error("Failed to update sale payment status:", saleError);
    throw saleError;
  }

  if (sale?.invoice_id && ["paid", "unpaid"].includes(nextStatus)) {
    const { error: invoiceError } = await supabase
      .from("invoices")
      .update({ status: nextStatus, sale_id: sale.id })
      .eq("id", sale.invoice_id)
      .eq("user_id", userId);

    if (invoiceError) {
      console.error("Failed to sync invoice payment status from sale:", invoiceError);
      throw invoiceError;
    }
  }

  return sale;
}
