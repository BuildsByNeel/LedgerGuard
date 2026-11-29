import { Router } from "express";

const TIMEZONE = "Asia/Kolkata";
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

interface MonthRow {
  _id: { month: number; status: "paid" | "pending" };
  total: number;
}
interface DayRow {
  _id: number;
  total: number;
}
interface ResourceRow {
  _id: string;
  total: number;
}
interface Facets {
  months: MonthRow[];
  days: DayRow[];
  resources: ResourceRow[];
}

export const analyticsRoutes = Router();

analyticsRoutes.get("/", async (_req, res) => {
  // Work out "this month" and "this year" in Indian time.
  const local = new Date(Date.now() + IST_OFFSET_MS);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth() + 1;
  const startOf = (y: number, m: number) => new Date(Date.UTC(y, m, 1) - IST_OFFSET_MS);

  const thisMonth = { createdAt: { $gte: startOf(year, month - 1), $lt: startOf(year, month) } };
  const date = { date: "$createdAt", timezone: TIMEZONE };
  const total = { $sum: "$amountPaise" };

  // One query on this company's database only, with three summaries.
  const [facets] = await res.locals.models.Invoice.aggregate<Facets>([
    { $match: { createdAt: { $gte: startOf(year, 0), $lt: startOf(year + 1, 0) } } },
    {
      $facet: {
        months: [{ $group: { _id: { month: { $month: date }, status: "$status" }, total } }],
        days: [{ $match: thisMonth }, { $group: { _id: { $dayOfMonth: date }, total } }, { $sort: { _id: 1 } }],
        resources: [
          { $match: thisMonth },
          { $group: { _id: { $ifNull: ["$resource", "API calls"] }, total } },
          { $sort: { _id: 1 } },
        ],
      },
    },
  ]);

  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, paidPaise: 0, pendingPaise: 0 }));
  for (const row of facets?.months ?? []) {
    const entry = months[row._id.month - 1];
    if (!entry) continue;
    if (row._id.status === "paid") entry.paidPaise = row.total;
    else entry.pendingPaise = row.total;
  }
  const sum = (list: typeof months) => list.reduce((s, m) => s + m.paidPaise + m.pendingPaise, 0);

  res.json({
    year,
    month,
    monthlyLimitPaise: res.locals.monthlyLimitPaise,
    monthTotalPaise: sum(months.slice(month - 1, month)),
    yearTotalPaise: sum(months),
    months,
    days: (facets?.days ?? []).map((d) => ({ day: d._id, totalPaise: d.total })),
    resources: (facets?.resources ?? []).map((r) => ({ resource: r._id, totalPaise: r.total })),
  });
});
