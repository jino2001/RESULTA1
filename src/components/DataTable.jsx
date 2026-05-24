// src/components/DataTable.jsx
export default function DataTable({ columns = [], children }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm shadow-black/5 dark:shadow-none">
      <div className="w-full overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <thead className="bg-surface">
            <tr className="border-b border-border">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {children}
          </tbody>
        </table>
      </div>
    </div>
  );
}
