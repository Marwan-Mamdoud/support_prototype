"use client";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft,
  Building2,
  BarChart3,
  PieChart,
  Trophy,
  Package,
  TrendingUp,
  AlertTriangle,
  Clock,
  Truck,
} from "lucide-react";
import { formatDate } from "@/lib/time";
import { ORDER_STATUSES } from "@/lib/rules/constants";

interface ClientProfile {
  name: string;
  companyName: string;
  phone: string;
  email: string;
  serviceScheme: string;
  active: boolean;
  createdAt?: string;
}

interface BrandCounts {
  statusCounts: Record<string, number>;
  deliveredCount: number;
  pendingCount: number;
  processingCount: number;
  backlogCount: number;
  backlogDays: number;
  usualDailyOrders: number;
  openShipments: number;
  deliveryRate30d: number;
  deliveryTrend: number;
  returnRate30d: number;
  returnTrend: number;
  openTickets: number;
  outOfStockOrders: number;
  cancelledAfterShipment30d: number;
  avgDeliveryTimeHours: number;
  companyAvgDeliveryTimeHours: number;
  volume30d: number;
  volumePrev30d: number;
  volumeTrend: number;
  todayVolume: number;
  yesterdayVolume: number;
  todayTrend: number;
  turuqCount: number;
  integrationCount: number;
  courierDistribution: { turuq: number; bosta: number; shipblu: number; other: number };
  companyDeliveredCount: number;
  totalRevenue?: number;
  deliveredSharePct: number;
  orderTypeCounts?: Record<string, number>;
}

export default function ClientDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const { data: clientData, isLoading } = useQuery({
    queryKey: ["client", id],
    queryFn: async () => (await fetch(`/api/clients?id=${id}`)).json(),
  });
  const client = (clientData?.client ?? null) as ClientProfile | null;

  const { data: brand } = useQuery<BrandCounts>({
    queryKey: ["client-brand", id],
    queryFn: async () => (await fetch(`/api/clients/${id}/stats/brand`)).json(),
  });

  const { data: today } = useQuery({
    queryKey: ["client-today", id],
    queryFn: async () => (await fetch(`/api/clients/${id}/stats/today`)).json(),
  });

  const [from, setFrom] = useState(() => new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const { data: perf, refetch } = useQuery({
    queryKey: ["client-perf", id, from, to],
    queryFn: async () => (await fetch(`/api/clients/${id}/stats/performance?from=${from}&to=${to}&groupBy=day`)).json(),
  });

  const { data: productsData } = useQuery({
    queryKey: ["client-products", id],
    queryFn: async () => (await fetch(`/api/products?clientId=${id}&limit=100`)).json(),
  });
  const products = productsData?.items || [];

  const { data: ordersData } = useQuery({
    queryKey: ["client-orders-fin", id],
    queryFn: async () => {
      const [t, i] = await Promise.all([
        fetch(`/api/orders?model=turuq&clientId=${id}&limit=100`).then((r) => r.json()),
        fetch(`/api/orders?model=integration&clientId=${id}&limit=100`).then((r) => r.json()),
      ]);
      return [...(t?.items || []), ...(i?.items || [])];
    },
  });
  const orders = ordersData || [];

  const [statusTab, setStatusTab] = useState<"total" | "daily">("total");
  const [mainTab, setMainTab] = useState<"trends" | "products" | "financial" | "performance">("trends");

  if (isLoading) return <div className="py-8 text-center text-slate-500 font-medium uppercase">Loading...</div>;
  if (!client) return <div className="py-8 text-center text-slate-500 font-medium uppercase">Client not found</div>;

  const initials = (client.companyName || client.name)
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const dailyStatus = (today?.byStatus || {}) as Record<string, number>;
  const statusCounts = ORDER_STATUSES.map((s) => ({
    label: s.replace(/([A-Z])/g, " $1").trim(),
    value: statusTab === "total" ? brand?.statusCounts?.[s] ?? 0 : dailyStatus[s] ?? 0,
  }));

  const brandData = [
    { label: "Name", value: client.name },
    { label: "Company", value: client.companyName },
    { label: "Phone", value: client.phone },
    { label: "Email", value: client.email },
    { label: "Service Scheme", value: client.serviceScheme },
    { label: "Active", value: client.active ? "Yes" : "No" },
    { label: "Created", value: client.createdAt ? formatDate(client.createdAt) : "—" },
  ];

  // Performance helpers
  const overTime = perf?.overTime || [];
  const maxOverTime = Math.max(1, ...overTime.map((d: any) => (d.turuq || 0) + (d.integration || 0)));
  const outcome = perf?.outcome || { delivered: 0, returned: 0, cancelled: 0 };
  const maxOutcome = Math.max(1, outcome.delivered, outcome.returned, outcome.cancelled);
  const todayVol = brand?.todayVolume ?? today?.today ?? 0;
  const yesterdayVol = brand?.yesterdayVolume ?? today?.yesterday ?? 0;
  const turuqToday = brand?.turuqCount ?? today?.bySource?.turuq ?? 0;
  const intToday = brand?.integrationCount ?? today?.bySource?.integration ?? 0;
  const totalSource = turuqToday + intToday;
  const courierTotal =
    (brand?.courierDistribution.turuq ?? 0) +
    (brand?.courierDistribution.bosta ?? 0) +
    (brand?.courierDistribution.shipblu ?? 0) +
    (brand?.courierDistribution.other ?? 0);

  const Tile = ({ label, value, color = "text-slate-900" }: any) => (
    <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
      <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-sm font-semibold mt-1 ${color}`}>{value}</div>
    </div>
  );

  const ProgressBar = ({ label, value, total, color = "bg-primary" }: any) => {
    const pct = total ? Math.round((value / total) * 100) : 0;
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium uppercase">
          <span className="text-slate-700">{label}</span>
          <span className="text-slate-900 mono-num">{value} ({pct}%)</span>
        </div>
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  };

  return (
    <div className="p-8 space-y-6">
      {/* Header */}
      <header className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex items-center gap-4">
        <Button
          onClick={() => router.push("/clients")}
          variant="outline"
          className="px-3 py-2 rounded-xl border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium uppercase tracking-wider text-slate-700 flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Clients</span>
        </Button>
        <div className="h-8 w-px bg-slate-200" />
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-semibold text-sm tracking-wider">
            {initials}
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-900">{client.companyName}</h1>
            <div className="text-[11px] text-slate-500 mt-0.5">{client.email} · {client.phone}</div>
          </div>
        </div>
      </header>

      {/* Brand data + status counts */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <Building2 className="w-5 h-5 text-slate-500" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900">Brand Data</h2>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {brandData.map((item) => (
            <div key={item.label} className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{item.label}</div>
              <div className="text-sm font-semibold text-slate-900 mt-1 break-words">{item.value}</div>
            </div>
          ))}
        </div>

        <div className="px-6 py-4 border-t border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900">Order Status Counts</h2>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setStatusTab("total")}
              className={`px-3 py-1.5 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                statusTab === "total" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Total
            </button>
            <button
              type="button"
              onClick={() => setStatusTab("daily")}
              className={`px-3 py-1.5 rounded-md text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                statusTab === "daily" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Daily
            </button>
          </div>
        </div>
        <div className="p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {statusCounts.map((s) => (
            <div key={s.label} className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">{s.label}</div>
              <div className="text-2xl font-semibold text-slate-900 mono-num mt-1">{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        <button
          type="button"
          onClick={() => setMainTab("trends")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors flex items-center gap-2 ${
            mainTab === "trends" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Order Trends
        </button>
        <button
          type="button"
          onClick={() => setMainTab("products")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors flex items-center gap-2 ${
            mainTab === "products" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <Package className="w-4 h-4" />
          Products
        </button>
        <button
          type="button"
          onClick={() => setMainTab("financial")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors flex items-center gap-2 ${
            mainTab === "financial" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Financial
        </button>
        <button
          type="button"
          onClick={() => setMainTab("performance")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors flex items-center gap-2 ${
            mainTab === "performance" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Performance
        </button>
      </div>

      {/* Orders tab */}
      {mainTab === "trends" && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <TrendingUp className="w-5 h-5 text-slate-500" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900">Order Trends</h2>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-medium uppercase text-slate-500">
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-primary" /> Created</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Delivered</span>
                <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Failed</span>
              </div>
            </div>
            <div className="p-6">
              {(() => {
                const W = 720;
                const H = 200;
                const padL = 32;
                const padR = 12;
                const padT = 12;
                const padB = 28;
                const innerW = W - padL - padR;
                const innerH = H - padT - padB;
                const maxVal = Math.max(1, ...overTime.map((x: any) => Math.max(x.created || 0, x.delivered || 0, x.failed || 0)));
                const n = overTime.length;
                const xStep = n > 1 ? innerW / (n - 1) : 0;
                const toY = (v: number) => padT + innerH - (v / maxVal) * innerH;
                const toX = (i: number) => padL + i * xStep;
                function smoothPath(vals: number[]) {
                  if (vals.length === 0) return "";
                  if (vals.length === 1) return `M ${toX(0)},${toY(vals[0])}`;
                  const pts = vals.map((v, i) => ({ x: toX(i), y: toY(v) }));
                  let d = `M ${pts[0].x},${pts[0].y}`;
                  for (let i = 0; i < pts.length - 1; i++) {
                    const p0 = pts[Math.max(0, i - 1)];
                    const p1 = pts[i];
                    const p2 = pts[i + 1];
                    const p3 = pts[Math.min(pts.length - 1, i + 2)];
                    const cp1x = p1.x + (p2.x - p0.x) / 6;
                    const cp1y = p1.y + (p2.y - p0.y) / 6;
                    const cp2x = p2.x - (p3.x - p1.x) / 6;
                    const cp2y = p2.y - (p3.y - p1.y) / 6;
                    d += ` C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y}`;
                  }
                  return d;
                }
                const createdPath = smoothPath(overTime.map((d: any) => d.created || 0));
                const deliveredPath = smoothPath(overTime.map((d: any) => d.delivered || 0));
                const failedPath = smoothPath(overTime.map((d: any) => d.failed || 0));
                return (
                  <div className="w-full">
                    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-48" preserveAspectRatio="none">
                      {/* grid lines */}
                      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                        <line key={t} x1={padL} x2={W - padR} y1={padT + innerH * (1 - t)} y2={padT + innerH * (1 - t)} stroke="#e2e8f0" strokeWidth="1" />
                      ))}
                      {/* x labels */}
                      {overTime.map((d: any, i: number) => (
                        <text key={d.bucket} x={toX(i)} y={H - 6} textAnchor="middle" fontSize="9" fill="#64748b">{String(d.bucket).slice(5)}</text>
                      ))}
                      {/* y labels */}
                      {[0, 0.5, 1].map((t) => (
                        <text key={t} x={padL - 4} y={padT + innerH * (1 - t) + 3} textAnchor="end" fontSize="9" fill="#64748b">{Math.round(maxVal * t)}</text>
                      ))}
                      {overTime.length === 0 && (
                        <text x={W/2} y={H/2} textAnchor="middle" fontSize="12" fill="#94a3b8">No data for selected range</text>
                      )}
                      <path d={createdPath} fill="none" stroke="#032486" strokeWidth="2" />
                      <path d={deliveredPath} fill="none" stroke="#10b981" strokeWidth="2" />
                      <path d={failedPath} fill="none" stroke="#e11d48" strokeWidth="2" />
                      {overTime.map((d: any, i: number) => (
                        <g key={d.bucket + "-dots"}>
                          <circle cx={toX(i)} cy={toY(d.created || 0)} r="3" fill="#032486" />
                          <circle cx={toX(i)} cy={toY(d.delivered || 0)} r="3" fill="#10b981" />
                          <circle cx={toX(i)} cy={toY(d.failed || 0)} r="3" fill="#e11d48" />
                        </g>
                      ))}
                    </svg>
                  </div>
                );
              })()}
              <div className="flex flex-wrap items-center gap-3 mt-4">
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-36 h-9 bg-slate-50 border-slate-200 text-xs font-medium text-slate-700" />
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-36 h-9 bg-slate-50 border-slate-200 text-xs font-medium text-slate-700" />
                <Button onClick={() => refetch()} className="h-9 px-3 rounded-lg bg-primary hover:bg-primary/90 text-white text-xs font-medium">
                  Apply
                </Button>
              </div>
            </div>
          </div>

          {/* Totals */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Total Created</div>
              <div className="text-2xl font-semibold text-slate-900 mono-num mt-1">{overTime.reduce((s: number, d: any) => s + (d.created || 0), 0)}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Total Delivered</div>
              <div className="text-2xl font-semibold text-emerald-600 mono-num mt-1">{overTime.reduce((s: number, d: any) => s + (d.delivered || 0), 0)}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Total Failed</div>
              <div className="text-2xl font-semibold text-rose-600 mono-num mt-1">{overTime.reduce((s: number, d: any) => s + (d.failed || 0), 0)}</div>
            </div>
          </div>
        </div>
      )}

      {mainTab === "products" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Total In Stock</div>
              <div className="text-2xl font-semibold text-slate-900 mono-num mt-1">{products.reduce((s: number, p: any) => s + (p.quantity > 0 ? p.quantity : 0), 0)}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Low On Stock</div>
              <div className="text-2xl font-semibold text-amber-600 mono-num mt-1">{products.filter((p: any) => p.quantity > 0 && p.quantity <= 5).length}</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Total Out Of Stock</div>
              <div className="text-2xl font-semibold text-rose-600 mono-num mt-1">{products.filter((p: any) => (p.quantity ?? 0) <= 0).length}</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
              <Package className="w-5 h-5 text-slate-500" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900">Products</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 uppercase text-[10px] font-black tracking-wider">
                    <th className="py-3 px-4">UID</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-3">Size</th>
                    <th className="py-3 px-3">Color</th>
                    <th className="py-3 px-3">Qty</th>
                    <th className="py-3 px-3">Unit Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {products.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-slate-400">No products</td></tr>}
                  {products.map((p: any) => (
                    <tr key={p.id || p.uid} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold mono-num text-primary">{p.uid}</td>
                      <td className="py-3 px-4 font-bold uppercase text-slate-900">{p.itemDescription}</td>
                      <td className="py-3 px-3 text-slate-600">{p.size}</td>
                      <td className="py-3 px-3 text-slate-600">{p.color}</td>
                      <td className="py-3 px-3 mono-num text-slate-900">{p.quantity}</td>
                      <td className="py-3 px-3 mono-num text-slate-900">{p.unitPrice}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {mainTab === "financial" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Account Balance</div>
              <div className="text-2xl font-semibold text-slate-900 mono-num mt-1">EGP 2,116,547</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Pending Transfers</div>
              <div className="text-2xl font-semibold text-slate-900 mono-num mt-1">EGP 485,200</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Collected</div>
              <div className="text-2xl font-semibold text-slate-900 mono-num mt-1">EGP 1,240,000</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Delivered Orders Shipping</div>
              <div className="text-2xl font-semibold text-slate-900 mono-num mt-1">EGP 312,400</div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
              <div className="text-[10px] font-medium uppercase tracking-wide text-slate-500">Returned Orders Fees</div>
              <div className="text-2xl font-semibold text-slate-900 mono-num mt-1">EGP 28,900</div>
            </div>
          </div>
        </div>
      )}

      {mainTab === "performance" && (
        <div className="space-y-6">
          {/* Avg total orders count */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
              <BarChart3 className="w-5 h-5 text-slate-500" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900">Avg Order Value</h2>
            </div>
            <div className="p-6">
              <div className="text-3xl font-semibold text-slate-900 mono-num">{brand?.totalRevenue && brand?.turuqCount + brand?.integrationCount ? Math.round(brand.totalRevenue / ((brand.turuqCount ?? 0) + (brand.integrationCount ?? 0))).toLocaleString() : 0}</div>
              <div className="text-xs font-medium text-slate-500 mt-1">Average order value (all time)</div>
            </div>
          </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
{/* Order type mix (Turuq only) */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
              <PieChart className="w-5 h-5 text-slate-500" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900">Order Type Mix (Turuq only)</h2>
            </div>
            <div className="p-6 space-y-3">
              {(() => {
                const otc = brand?.orderTypeCounts || {};
                const total = Object.values(otc).reduce((s: number, n: any) => s + (n || 0), 0);
                const types = ["NORMAL", "PROMOTIONAL", "REFUND", "EXCHANGE"];
                return types.map((t) => {
                  const count = otc[t] ?? 0;
                  const pct = total ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={t} className="flex items-center gap-3">
                      <span className="w-28 text-[11px] font-medium uppercase text-slate-700">{t}</span>
                      <div className="flex-1 h-4 bg-slate-100 rounded-md overflow-hidden">
                        <div className="h-full bg-primary rounded-md" style={{ width: `${Math.max(3, pct)}%` }} />
                      </div>
                      <span className="w-16 text-right text-xs font-semibold mono-num text-slate-900">{count} ({pct}%)</span>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

            {/* Courier distribution */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
                <Truck className="w-5 h-5 text-slate-500" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900">Courier Distribution</h2>
              </div>
              <div className="p-6 space-y-3">
                <ProgressBar label="Turuq" value={brand?.courierDistribution.turuq ?? 0} total={courierTotal || 1} color="bg-primary" />
                <ProgressBar label="Bosta" value={brand?.courierDistribution.bosta ?? 0} total={courierTotal || 1} color="bg-secondary-500" />
                <ProgressBar label="Shipblu" value={brand?.courierDistribution.shipblu ?? 0} total={courierTotal || 1} color="bg-emerald-500" />
                <ProgressBar label="Other" value={brand?.courierDistribution.other ?? 0} total={courierTotal || 1} color="bg-slate-400" />
              </div>
            </div>
          </div>

          {/* Delivered share vs company */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2.5">
              <Trophy className="w-5 h-5 text-slate-500" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-900">Delivered Share vs Company</h2>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <Tile label="Brand Delivered" value={brand?.deliveredCount ?? 0} />
              <Tile label="Company Delivered" value={brand?.companyDeliveredCount ?? 0} />
              <Tile label="Share" value={`${brand?.deliveredSharePct ?? 0}%`} color="text-emerald-600" />
            </div>
            <div className="px-6 pb-6">
              <ProgressBar label="Brand share of company deliveries" value={brand?.deliveredCount ?? 0} total={brand?.companyDeliveredCount ?? 1} color="bg-emerald-500" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}