import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const formatCurrency = (value = 0) =>
  `₾ ${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export function ProductFinanceChart({ data = [], chartColors, tooltipStyle }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data.slice(0, 6)}>
        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
        <XAxis dataKey="name" fontSize={10} tick={{ fill: chartColors.text }} axisLine={false} tickLine={false} />
        <YAxis fontSize={10} tick={{ fill: chartColors.text }} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: chartColors.cursor }}
          contentStyle={tooltipStyle}
          formatter={(value) => formatCurrency(value)}
        />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 10, color: chartColors.text }} />
        <Bar dataKey="revenueValue" name="მიღება" fill="#10B981" radius={[4, 4, 0, 0]} />
        <Bar dataKey="costValue" name="შესყიდვა" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
        <Bar dataKey="netProfit" name="მოგება" fill="#F43F5E" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DailyFlowChart({ data = [], chartColors, tooltipStyle }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data}>
        <defs>
          <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10B981" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#F43F5E" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#F43F5E" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis dataKey="name" fontSize={10} tick={{ fill: chartColors.text }} axisLine={false} tickLine={false} />
        <YAxis fontSize={10} tick={{ fill: chartColors.text }} axisLine={false} tickLine={false} />
        <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} />
        <Tooltip contentStyle={tooltipStyle} formatter={(value) => formatCurrency(value)} />
        <Area
          type="monotone"
          dataKey="revenue"
          name="შემოსავალი"
          stroke="#10B981"
          fillOpacity={1}
          fill="url(#gRev)"
        />
        <Area
          type="monotone"
          dataKey="expenses"
          name="ხარჯი"
          stroke="#F43F5E"
          fillOpacity={1}
          fill="url(#gExp)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
