import { X } from "lucide-react";
import { useState } from "react";
import { useClients } from "../context/ClientsContext";

export default function AddClientModal({ open, onClose }) {
  const { addClient } = useClients();
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    company: "",
    code: "",
    address: "",
    email: "",
    phone: "",
  });

  if (!open) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); // დაუშვი გვერდის განახლება

    if (!form.company || !form.code) {
      alert("ხელსაყრელი ველები აუცილებელია");
      return;
    }

    setSubmitting(true);
    try {
      await addClient(form);
      onClose();
    } catch (err) {
      console.error("Failed to add client:", err);
      alert(err?.message || "კლიენტის დამატება ვერ მოხერხდა");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-2xl border border-border p-6 w-full max-w-md relative shadow-2xl dark:shadow-none">
        <button
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-foreground transition hover:bg-surface hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          onClick={onClose}
        >
          <X size={20} />
        </button>

        <h2 className="text-xl font-semibold mb-4">ახალი კომპანია</h2>

        <form onSubmit={handleSubmit}>
          <div className="space-y-3">
            <Input
              label="კომპანიის სახელი"
              name="company"
              value={form.company}
              onChange={handleChange}
              required
            />
            <Input
              label="საიდენტიფიკაციო კოდი"
              name="code"
              value={form.code}
              onChange={handleChange}
              required
            />
            <Input
              label="მისამართი"
              name="address"
              value={form.address}
              onChange={handleChange}
            />
            <Input
              label="ელ. ფოსტა"
              name="email"
              value={form.email}
              onChange={handleChange}
              type="email"
            />
            <Input
              label="ტელეფონი"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              type="tel"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 mt-2 rounded-xl border border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/10 hover:bg-primary-hover hover:border-primary-hover transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
            >
              დამატება
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Input({ label, name, value, onChange, type = "text", required = false }) {
  return (
    <div className="space-y-1">
      <label className="text-sm text-muted-foreground">{label}</label>
      <input
        name={name}
        value={value ?? ""} // ✅ უზრუნველყოფს, რომ არ იყოს null/undefined
        onChange={onChange}
        type={type}
        required={required}
        className="w-full h-10 rounded-xl bg-input border border-border px-3 text-sm text-foreground placeholder:text-subtle focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/10"
      />
    </div>
  );
}
