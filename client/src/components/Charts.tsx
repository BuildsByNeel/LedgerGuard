import { ArcElement, BarElement, CategoryScale, Chart, Legend, LinearScale, Tooltip, type ChartOptions } from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import type { Analytics } from "../api";
import { MONTHS, rupees } from "../format";

Chart.register(ArcElement, BarElement, CategoryScale, LinearScale, Tooltip, Legend);

const barOptions: ChartOptions<"bar"> = {
  maintainAspectRatio: false,
  plugins: {
    legend: { position: "bottom" },
    tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${rupees((c.parsed.y ?? 0) * 100)}` } },
  },
  scales: {
    x: { stacked: true, grid: { display: false } },
    y: { stacked: true, beginAtZero: true, ticks: { callback: (v) => rupees(Number(v) * 100) } },
  },
};

export function YearChart({ data }: { data: Analytics }) {
  return (
    <div className="chart-box">
      <Bar
        aria-label="Paid and pending amount for each month of this year"
        options={barOptions}
        data={{
          labels: MONTHS,
          datasets: [
            { label: "Paid", data: data.months.map((m) => m.paidPaise / 100), backgroundColor: "#4f46e5", borderRadius: 6 },
            { label: "Pending", data: data.months.map((m) => m.pendingPaise / 100), backgroundColor: "#f59e0b", borderRadius: 6 },
          ],
        }}
      />
    </div>
  );
}

export function DailyChart({ data }: { data: Analytics }) {
  const length = new Date(data.year, data.month, 0).getDate();
  const byDay = new Map(data.days.map((d) => [d.day, d.totalPaise / 100]));
  return (
    <div className="chart-box">
      <Bar
        aria-label="Amount billed on each day of this month"
        options={barOptions}
        data={{
          labels: Array.from({ length }, (_, i) => String(i + 1)),
          datasets: [
            { label: "Billed", data: Array.from({ length }, (_, i) => byDay.get(i + 1) ?? 0), backgroundColor: "#06b6d4", borderRadius: 6 },
          ],
        }}
      />
    </div>
  );
}

export function ResourceChart({ data }: { data: Analytics }) {
  if (data.resources.length === 0) return <p className="text-secondary">No usage billed this month yet.</p>;
  return (
    <div className="chart-box">
      <Doughnut
        aria-label="This month's amount for each resource"
        options={{
          maintainAspectRatio: false,
          cutout: "68%",
          plugins: {
            legend: { position: "bottom" },
            tooltip: { callbacks: { label: (c) => `${c.label}: ${rupees(c.parsed * 100)}` } },
          },
        }}
        data={{
          labels: data.resources.map((r) => r.resource),
          datasets: [{ data: data.resources.map((r) => r.totalPaise / 100), backgroundColor: ["#4f46e5", "#06b6d4", "#f59e0b"] }],
        }}
      />
    </div>
  );
}
