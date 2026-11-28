"use client";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function AttendanceChart({ data }: { data: { label: string; rate: number }[] }) {
  return (
    <div className="h-64 w-full" role="img" aria-label="Attendance rate by section">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#e3e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#55657d" }} />
          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: "#55657d" }} unit="%" />
          <Tooltip formatter={(v) => [`${v}%`, "Attendance"]} />
          <Bar dataKey="rate" fill="#2f5bea" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
