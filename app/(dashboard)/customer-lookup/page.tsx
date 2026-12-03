"use client";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { timeAgo, formatDate, humanize, humanizeUpper } from "@/lib/time";
import { StatusBadge } from "@/components/StatusBadge";
import {
  User,
  MapPin,
  Percent,
  FileText,
  Phone,
  Calendar,
  Package,
  Building2,
  AlertTriangle,
  ArrowRight,
  Search,
} from "lucide-react";

const goodFinished = ["delivered", "collected"];
const badFinished = ["returned", "RTW", "RTO", "cancelled", "terminated"];

function CustomerLookupContent() {
  const { t } = useLanguage();
  const router = useRouter();
  const sp = useSearchParams();
  const [phone, setPhone] = useState(sp.get("phone") || "");
  const [searchPhone, setSearchPhone] = useState(sp.get("phone") || "");
  const { data, isLoading } = useQuery({
    queryKey: ["customer", searchPhone],
    queryFn: async () => (await fetch(`/api/lookup/customer?phone=${encodeURIComponent(searchPhone)}`)).json(),
    enabled: searchPhone.length > 0,
  });

  const Tile = ({ label, value, color = "text-primary" }: any) => (
    <div className="bg-surface-50 p-3.5 rounded-xl border border-surface-200">
      <span className="text-[10px] font-black uppercase tracking-widest text-primary/75 block">{label}</span>
      <span className={`text-xs font-black uppercase mt-1 block ${color}`}>{value}</span>
    </div>
  );

  const orders = (data?.orders || []).slice().sort((a: any, b: any) => {
    const aDone = goodFinished.includes(a.status) || badFinished.includes(a.status) ? 0 : 1;
    const bDone = goodFinished.includes(b.status) || badFinished.includes(b.status) ? 0 : 1;
    return aDone - bDone || new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  return (
    <div className="p-8 space-y-6">
      {/* Search */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary/60" />
          <Input
            placeholder="Phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && setSearchPhone(phone)}
            className="pl-10 h-12 bg-white border-surface-200 text-base"
          />
        </div>
        <Button
          onClick={() => setSearchPhone(phone)}
          className="h-12 px-6 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-black uppercase tracking-wider flex items-center gap-2 shadow-md"
        >
          <Search className="w-4 h-4 text-secondary" />
          <span>Search</span>
        </Button>
      </div>

      {isLoading && <div className="text-slate-500">Loading...</div>}

      {data && (
        <>
          {/* Customer info cards */}
          <div className="grid grid-cols-12 gap-5">
            {/* Names */}
            <div className="col-span-4 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white">
                <div className="flex items-center gap-2">
                  <User className="w-5 h-5 text-primary" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">NAMES</h3>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-900 text-[10px] font-bold uppercase mono-num">{(data.names || []).length} RECORDED</span>
              </div>
              <div className="p-5 space-y-3 bg-slate-50">
                {(data.names || []).length === 0 && <Tile label={t("customerLookup.names")} value="—" />}
                {(data.names || []).map((n: string, i: number) => (
                  <div key={i} className="bg-white border border-slate-200 rounded-xl p-3.5">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">NAME {i + 1}</span>
                    <span className="text-sm font-black uppercase text-slate-900 mt-0.5 block">{n}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Addresses */}
            <div className="col-span-8 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white">
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-primary" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">ADDRESSES</h3>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-900 text-[10px] font-bold uppercase mono-num">{(data.addresses || []).length} RECORDED</span>
              </div>
              <div className="p-5 space-y-2.5 bg-slate-50">
                {(data.addresses || []).length === 0 && <Tile label={t("customerLookup.addresses")} value="—" />}
                {(data.addresses || []).map((a: string, i: number) => (
                  <div key={i} className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">ADDRESS {i + 1}</span>
                      <span className="text-xs font-bold uppercase text-slate-900 mt-0.5 block">{a}</span>
                    </div>
                    {i === 0 && <span className="px-2 py-0.5 rounded bg-slate-100 text-primary text-[10px] font-bold uppercase">PRIMARY</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-5">
            {/* Success Rate */}
            <div className="col-span-3 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">SUCCESS RATE</h3>
                <Percent className="w-5 h-5 text-primary" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4 bg-slate-50">
                {(() => {
                  const finished = orders.filter((o: any) => ["delivered", "collected", "returned", "cancelled", "terminated", "RTW", "RTO", "droppedOff"].includes(o.status)).length;
                  const success = orders.filter((o: any) => ["delivered", "collected"].includes(o.status)).length;
                  const rate = finished ? Math.round((success / finished) * 100) : 0;
                  if (finished === 0) return <Tile label={t("customerLookup.rate")} value="No finished orders" color="text-primary/70" />;
                  return (
                    <>
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">RATE</span>
                        <span className={`text-4xl font-black mono-num mt-1 block ${rate >= 70 ? "text-emerald-700" : rate >= 40 ? "text-secondary-950" : "text-rose-800"}`}>{rate}%</span>
                        <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden mt-3">
                          <div className="h-full bg-primary" style={{ width: `${rate}%` }} />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 pt-2">
                        <div className="bg-white border border-slate-200 rounded-xl p-3">
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">SUCCESSFUL</span>
                          <span className="text-lg font-black mono-num text-slate-900 mt-0.5 block">{success}</span>
                        </div>
                        <div className="bg-white border border-slate-200 rounded-xl p-3">
                          <span className="text-[10px] font-bold uppercase text-slate-500 block">TOTAL FINISHED</span>
                          <span className="text-lg font-black mono-num text-slate-900 mt-0.5 block">{finished}</span>
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>

            {/* Risky customer card */}
            <div className="col-span-5 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">RISKY CUSTOMER</h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-200 text-[11px] font-black uppercase mono-num">
                  RISKY: {(() => {
                    const risky = orders.filter((o: any) => ["RTO","RTW","cancelled","terminated","returned","droppedOff"].includes(o.status) || Object.keys(o.statusHistory || {}).some((k) => k.toLowerCase().includes("unreachable") || k.toLowerCase().includes("invalid_address"))).length;
                    const finished = orders.filter((o: any) => ["delivered","collected","returned","cancelled","terminated","RTW","RTO","droppedOff"].includes(o.status)).length;
                    return finished ? Math.round((risky / finished) * 100) : 0;
                  })()}%
                </span>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3 bg-slate-50">
                <div className="grid grid-cols-4 gap-2.5">
                  <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">RTO</span>
                    <span className="text-base font-black mono-num text-slate-900">{orders.filter((o: any) => o.status === "RTO").length}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">RTW</span>
                    <span className="text-base font-black mono-num text-slate-900">{orders.filter((o: any) => o.status === "RTW").length}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                    <span className="text-[9px] font-bold uppercase tracking-tight text-slate-500 block">CANCELLED</span>
                    <span className="text-base font-black mono-num text-slate-900">{orders.filter((o: any) => o.status === "cancelled").length}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">RETURNED</span>
                    <span className="text-base font-black mono-num text-slate-900">{orders.filter((o: any) => o.status === "returned").length}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">DROPPED OFF</span>
                    <span className="text-base font-black mono-num text-slate-900">{orders.filter((o: any) => o.status === "droppedOff").length}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-2.5">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">UNREACHABLE</span>
                    <span className="text-base font-black mono-num text-slate-900">{orders.filter((o: any) => Object.keys(o.statusHistory || {}).some((k) => k.toLowerCase().includes("unreachable"))).length}</span>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-2.5 col-span-2">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">INVALID ADDRESS</span>
                    <span className="text-base font-black mono-num text-slate-900">{orders.filter((o: any) => Object.keys(o.statusHistory || {}).some((k) => k.toLowerCase().includes("invalid_address")) || (o.statusHistory?.invalid_address != null)).length}</span>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
                  <span className="font-bold uppercase text-slate-600">TOTAL DELIVERY ATTEMPTS</span>
                  <span className="font-black mono-num text-slate-900 text-sm">{orders.reduce((s: number, o: any) => s + (o.deliveryAttempts || 0), 0)}</span>
                </div>
              </div>
            </div>

            {/* Refund & exchange activity */}
            <div className="col-span-4 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-sm flex flex-col">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">REFUND & EXCHANGE ACTIVITY</h3>
                <FileText className="w-5 h-5 text-slate-500" />
              </div>
              <div className="p-5 flex-1 grid grid-cols-2 gap-3 bg-slate-50">
                {(() => {
                  const total = orders.length || 1;
                  const refunds = orders.filter((o: any) => o.type === "REFUND");
                  const exchanges = orders.filter((o: any) => o.type === "EXCHANGE");
                  return (
                    <>
                      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">REFUND ORDERS</span>
                        <span className="text-lg font-black mono-num text-slate-900 mt-1">{refunds.length} <span className="text-xs font-bold text-slate-500">({Math.round((refunds.length / total) * 100)}%)</span></span>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">REFUND AMOUNT</span>
                        <span className="text-lg font-black mono-num text-rose-700 mt-1">{refunds.reduce((s: number, o: any) => s + (o.total || 0), 0)}</span>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">EXCHANGE ORDERS</span>
                        <span className="text-lg font-black mono-num text-slate-900 mt-1">{exchanges.length} <span className="text-xs font-bold text-slate-500">({Math.round((exchanges.length / total) * 100)}%)</span></span>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">EXCHANGE AMOUNT</span>
                        <span className="text-lg font-black mono-num text-slate-900 mt-1">{exchanges.reduce((s: number, o: any) => s + (o.total || 0), 0)}</span>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Orders table */}
          <div className="border-2 border-primary rounded-2xl bg-white overflow-hidden shadow-sm">
            <div className="bg-primary text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-secondary" />
                <h3 className="text-xs font-black uppercase tracking-widest">Orders History</h3>
              </div>
              <span className="px-2.5 py-0.5 rounded bg-white text-primary text-[10px] font-black uppercase mono-num">
                {orders.length} orders
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-surface-50 text-primary uppercase text-[10px] font-black tracking-wider border-b border-surface-200">
                    <th className="py-3.5 px-4">Order #</th>
                    <th className="py-3.5 px-3">Source</th>
                    <th className="py-3.5 px-3">Brand</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 px-3">Date</th>
                    <th className="py-3.5 px-3">Total</th>
                    <th className="py-3.5 px-4 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200 font-medium">
                  {orders.length === 0 && (
                    <tr><td colSpan={7} className="py-8 text-center text-slate-500">No orders found</td></tr>
                  )}
                  {orders.map((o: any) => {
                    const isGood = goodFinished.includes(o.status);
                    const isBad = badFinished.includes(o.status);
                    const rowClass = isGood
                      ? "bg-emerald-50/60 hover:bg-emerald-50 border-l-4 border-l-emerald-500 cursor-pointer"
                      : isBad
                      ? "bg-rose-50/60 hover:bg-rose-50 border-l-4 border-l-rose-500 cursor-pointer"
                      : "hover:bg-surface-50 cursor-pointer";
                    return (
                      <tr key={o.id} className={`transition-colors ${rowClass}`}>
                        <td className="py-3 px-4 font-bold mono-num text-primary whitespace-nowrap">{o.oid}</td>
                        <td className="py-3 px-3 uppercase font-bold text-primary/80 whitespace-nowrap">{o.source}</td>
                        <td className="py-3 px-3 font-bold uppercase text-primary whitespace-nowrap">{o.brand}</td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <StatusBadge status={o.status} />
                          <div className="text-[10px] text-primary/60 font-bold uppercase mt-0.5">{timeAgo(o.date)}</div>
                        </td>
                        <td className="py-3 px-3 font-bold uppercase mono-num text-primary/80 whitespace-nowrap">{formatDate(o.date)}</td>
                        <td className="py-3 px-3 font-black uppercase mono-num text-primary whitespace-nowrap">{o.total}</td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <Button
                            size="sm"
                            onClick={() => router.push(`/orders/${o.source}/${o.id}`)}
                            className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 ml-auto shadow-sm"
                          >
                            <span>Open</span>
                            <ArrowRight className="w-3.5 h-3.5 text-secondary" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function CustomerLookupPage() {
  const { t } = useLanguage();
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <CustomerLookupContent />
    </Suspense>
  );
}
