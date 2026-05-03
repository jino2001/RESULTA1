// src/components/DataTable.jsx
export default function DataTable({ columns = [], children }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-subtle bg-surface/80 shadow-smooth">
      <div className="w-full overflow-x-auto">
        <table className="min-w-full border-collapse text-sm">
          <thead className="bg-subtle/80">
            <tr className="border-b border-subtle">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted"
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle/80 bg-surface">
            {children}
          </tbody>
        </table>
      </div>
    </div>
  );
}
