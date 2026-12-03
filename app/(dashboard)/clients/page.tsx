"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Search, RefreshCw, Plus, ArrowRight, Building2, ArrowUp, ArrowDown, Minus } from "lucide-react";

type Brand = {
  id: string;
  name: string;
  serviceScheme: string;
  active: boolean;
  statusCounts: Record<string, number>;
  governorateCounts: Record<string, number>;
  pendingCount: number;
  processingCount: number;
  outForDeliveryCount: number;
  deliveredCount: number;
  cancelledCount: number;
  returnedCount: number;
  backlogCount: number;
  backlogDays: number;
  usualDailyOrders: number;
  onHoldCount: number;
  openShipments: number;
  oldestShipmentAgeHours: number;
  deliveryRate30d: number;
  deliveryTrend: number;
  returnRate30d: number;
  returnTrend: number;
  openTickets: number;
  oldestOpenIssueAgeHours: number;
  unprocessedDropoffs: number;
  restricted: boolean;
};

function ActivitySection({ clientId }: { clientId: string }) {
  const now = new Date();
  const firstOfLastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const lastOfLastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const [from, setFrom] = useState(() => fmt(firstOfLastMonth));
  const [to, setTo] = useState(() => fmt(lastOfLastMonth));

  const { data } = useQuery({
    queryKey: ["client-activity", clientId, from, to],
    queryFn: async () => (await fetch(`/api/clients/${clientId}/stats/activity?from=${from}&to=${to}`)).json(),
  });

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">LAST MONTH ACTIVITY</span>
        <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-black uppercase mono-num text-slate-900">TOTAL ORDERS: {data?.total ?? 0}</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
          <span className="text-[9px] font-black uppercase text-slate-500">FROM</span>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-full bg-transparent text-[10px] font-bold mono-num text-slate-700 focus:outline-none" />
        </label>
        <label className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
          <span className="text-[9px] font-black uppercase text-slate-500">TO</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-full bg-transparent text-[10px] font-bold mono-num text-slate-700 focus:outline-none" />
        </label>
      </div>

      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
        <div className="bg-rose-300 h-full" style={{ width: `${data?.failedPct ?? 0}%` }} />
        <div className="bg-primary h-full" style={{ width: `${data?.inProgressPct ?? 0}%`, opacity: 0.65 }} />
        <div className="bg-thumbnail h-full" style={{ width: `${data?.donePct ?? 0}%` }} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-rose-400" />FAILED</span>
          <div className="mt-0.5 flex items-baseline gap-1.5"><span className="text-base font-black mono-num text-slate-900">{data?.failed ?? 0}</span><span className="text-[10px] font-bold mono-num text-slate-500">{data?.failedPct ?? 0}%</span></div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-primary" />IN PROGRESS</span>
          <div className="mt-0.5 flex items-baseline gap-1.5"><span className="text-base font-black mono-num text-slate-900">{data?.inProgress ?? 0}</span><span className="text-[10px] font-bold mono-num text-slate-500">{data?.inProgressPct ?? 0}%</span></div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2">
          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-thumbnail" />DONE</span>
          <div className="mt-0.5 flex items-baseline gap-1.5"><span className="text-base font-black mono-num text-slate-900">{data?.done ?? 0}</span><span className="text-[10px] font-bold mono-num text-slate-500">{data?.donePct ?? 0}%</span></div>
        </div>
      </div>
    </div>
  );

}

export default function ClientsPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [scheme, setScheme] = useState("");
  const [active, setActive] = useState("");

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["clients", "metrics", q, scheme, active],
    queryFn: async () =>
      (await (
        await fetch(`/api/clients/metrics?q=${encodeURIComponent(q)}&scheme=${scheme}&active=${active}`)
      ).json()) as {
        brands: Brand[];
      },
  });
  const items = data?.brands || [];

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: async () => (await fetch("/api/me")).json() });
  const isSuper = me?.role === "SUPER";

  const reset = () => {
    setQ("");
    setScheme("");
    setActive("");
  };

  const Trend = ({ value }: { value: number }) => {
    if (value > 0) return <ArrowUp className="w-3.5 h-3.5 text-emerald-600" />;
    if (value < 0) return <ArrowDown className="w-3.5 h-3.5 text-rose-600" />;
    return <Minus className="w-3.5 h-3.5 text-slate-400" />;
  };

  return (
    <div className="p-8 space-y-6">
      {/* Filter strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center gap-3">
        {isSuper && (
          <Button className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold uppercase tracking-wider flex items-center gap-2 shadow-sm hover:shadow transition-all ml-auto">
            <Plus className="w-4 h-4 text-secondary" />
            <span>Add Client</span>
          </Button>
        )}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder={t("clients.search")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && refetch()}
            className="pl-9 pr-3 py-2 bg-slate-50 border-slate-200 rounded-xl text-xs font-medium uppercase placeholder:text-slate-400 text-slate-900 focus-visible:ring-primary focus:border-primary h-10"
          />
        </div>
        <div className="relative">
          <select
            value={scheme}
            onChange={(e) => setScheme(e.target.value)}
            className="appearance-none bg-white border border-slate-300 rounded-xl text-xs font-medium uppercase tracking-wider pl-4 pr-10 py-2.5 text-slate-900 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer hover:border-primary/40 transition-colors h-11"
          >
            <option value="">SCHEME: ALL</option>
            <option value="PICKUP">PICKUP</option>
            <option value="DROPOFF">DROPOFF</option>
          </select>
        </div>
        <div className="relative">
          <select
            value={active}
            onChange={(e) => setActive(e.target.value)}
            className="appearance-none bg-white border border-slate-300 rounded-xl text-xs font-medium uppercase tracking-wider pl-4 pr-10 py-2.5 text-slate-900 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer hover:border-primary/40 transition-colors h-11"
          >
            <option value="">STATUS: ALL</option>
            <option value="true">ACTIVE: TRUE</option>
            <option value="false">ACTIVE: FALSE</option>
          </select>
        </div>
        <Button
          onClick={reset}
          variant="outline"
          className="px-3.5 py-2.5 rounded-xl text-xs font-medium uppercase tracking-wider text-slate-700 hover:text-primary bg-slate-50 border-slate-200 hover:border-primary/40 transition-colors flex items-center gap-1.5 h-10"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Reset</span>
        </Button>
      </div>

      {/* Loading / Empty */}
      {isLoading && <div className="py-8 text-center text-slate-500 font-medium uppercase">Loading...</div>}
      {!isLoading && items.length === 0 && (
        <div className="py-14 px-6 text-center bg-white border border-slate-200 rounded-2xl">
          <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <div className="text-sm font-semibold uppercase tracking-wider text-slate-900">{t("clients.noClients")}</div>
          <p className="text-xs font-medium uppercase text-slate-500 mt-1">CLEAR SEARCH OR FILTERS TO VIEW ALL REGISTERED BRANDS</p>
        </div>
      )}

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((c) => {
          const initials = c.name.split(/\s+/).map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();
          const total = Object.values(c.statusCounts || {}).reduce((s: number, n: any) => s + (n || 0), 0);
          const onTrack = (c.statusCounts?.pending ?? 0) + (c.statusCounts?.pickedUp ?? 0) + (c.statusCounts?.processing ?? 0) + (c.statusCounts?.QC ?? 0) + (c.statusCounts?.packed ?? 0) + (c.statusCounts?.outForDelivery ?? 0);
          const blocked = (c.statusCounts?.postponed ?? 0) + (c.statusCounts?.outOfStock ?? 0);
          const successful = (c.statusCounts?.delivered ?? 0) + (c.statusCounts?.collected ?? 0);
          const unsuccessful = (c.statusCounts?.cancelled ?? 0) + (c.statusCounts?.terminated ?? 0) + (c.statusCounts?.returned ?? 0) + (c.statusCounts?.droppedOff ?? 0) + (c.statusCounts?.RTW ?? 0) + (c.statusCounts?.RTO ?? 0);
          const finished = successful + unsuccessful;
          const failedPct = finished ? Math.round((unsuccessful / finished) * 100) : 0;
          const successPct = finished ? Math.round((successful / finished) * 100) : 0;
          const geo = Object.entries(c.governorateCounts || {}).sort((a: any, b: any) => (b[1] as number) - (a[1] as number)).slice(0, 3);
          const geoTotal = Object.values(c.governorateCounts || {}).reduce((s: number, n: any) => s + (n || 0), 0);
          return (
            <div
              key={c.id}
              className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm hover:border-primary/40 hover:shadow-md transition-all flex flex-col"
            >
              {/* Header */}
              <div className="bg-white px-5 py-4 flex items-center justify-between border-b border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 text-primary flex items-center justify-center font-black text-sm tracking-tight">
                    {initials}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 leading-none">{c.name}</h2>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                        <span className={`w-1.5 h-1.5 rounded-full ${c.active ? "bg-thumbnail" : "bg-slate-400"}`} />
                        {c.active ? "ACTIVE" : "INACTIVE"}
                      </span>
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mt-1">
                      {c.serviceScheme} SCHEME
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 block">TOTAL</span>
                  <span className="text-xl font-black mono-num text-slate-900 leading-none">{total}</span>
                </div>
              </div>

              {/* Body */}
              <div className="p-4 space-y-3.5 bg-slate-50 flex-1">
                {/* 2x2 Status Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-white border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        ON TRACK
                      </span>
                      <span className="text-xl font-black mono-num text-slate-900">{onTrack}</span>
                    </div>
                    <p className="text-[10px] font-medium text-slate-500 mt-1 leading-snug">pending, pickedUp, processing, QC, packed, outForDelivery</p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                        BLOCKED
                      </span>
                      <span className="text-xl font-black mono-num text-slate-900">{blocked}</span>
                    </div>
                    <p className="text-[10px] font-medium text-slate-500 mt-1 leading-snug">postponed, outOfStock</p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-thumbnail" />
                        SUCCESSFUL
                      </span>
                      <span className="text-xl font-black mono-num text-slate-900">{successful}</span>
                    </div>
                    <p className="text-[10px] font-medium text-slate-500 mt-1 leading-snug">delivered, collected</p>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                        UNSUCCESSFUL
                      </span>
                      <span className="text-xl font-black mono-num text-slate-900">{unsuccessful}</span>
                    </div>
                    <p className="text-[10px] font-medium text-slate-500 mt-1 leading-snug">cancelled, returned, droppedOff, RTW, RTO</p>
                  </div>
                </div>

                {/* Outcome Rate Split Bar */}
                <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                  <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden flex">
                    <div className="bg-slate-300 h-full" style={{ width: `${failedPct}%` }} />
                    <div className="bg-primary h-full" style={{ width: `${successPct}%`, opacity: 0.8 }} />
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold uppercase text-slate-600">FAILED <span className="font-black mono-num text-slate-900">{failedPct}%</span></span>
                    <span className="font-bold uppercase text-slate-600">SUCCESSFULLY DELIVERED <span className="font-black mono-num text-primary">{successPct}%</span></span>
                  </div>
                </div>

                <ActivitySection clientId={c.id} />

                {c.restricted && (
                  <div className="bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-center">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-700">Restricted</span>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-5 py-3 bg-white border-t border-slate-200 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{c.serviceScheme} SCHEME</span>
                <Button
                  onClick={() => router.push(`/clients/${c.id}`)}
                  variant="outline"
                  className="px-3 py-1.5 rounded-lg text-slate-700 border-slate-200 hover:border-primary/40 hover:text-primary text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors"
                >
                  <span>View details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          );
        })}
      </div>


    </div>
  );
}
