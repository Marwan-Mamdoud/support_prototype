"use client";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { formatDate } from "@/lib/time";
import { Beaker, RefreshCw, Mail } from "lucide-react";

const STATUSES = ["pending","processing","packed","QC","pickedUp","droppedOff","outForDelivery","postponed","outOfStock","delivered","collected","returned","RTW","RTO","cancelled","terminated"];

export default function SimulatorPage() {
  const { t } = useLanguage();
  const qc = useQueryClient();
  const [tab, setTab] = useState("status");
  const [model, setModel] = useState("turuq");
  const [orderInput, setOrderInput] = useState("");
  const [orderId, setOrderId] = useState("");
  const [newStatus, setNewStatus] = useState("delivered");
  const [cancelReason, setCancelReason] = useState("");

  async function resolveOrder() {
    if (!orderInput.trim()) return;
    if (/^[a-f0-9]{24}$/i.test(orderInput.trim())) { setOrderId(orderInput.trim()); return; }
    const res = await fetch(`/api/lookup/order?q=${encodeURIComponent(orderInput.trim())}`);
    const data = await res.json();
    const match = (data.results || []).find((r: any) => r.source === model) || (data.results || [])[0];
    if (match) setOrderId(match.id);
    else alert(t("simulator.orderNotFound"));
  }

  const { data: outbox } = useQuery({
    queryKey: ["outbox"],
    queryFn: async () => (await fetch("/api/outbox")).json().catch(() => ({ items: [] })),
  });

  const { data: cancelReasonsData } = useQuery({
    queryKey: ["cancellation-reasons"],
    queryFn: async () => (await fetch("/api/cancellation-reasons")).json().catch(() => ({ items: [] })),
  });
  const cancelReasons = cancelReasonsData?.items || [];

  const changeStatus = useMutation({
    mutationFn: async () => {
      if (!orderId) throw new Error(t("simulator.resolveFirst"));
      if (newStatus === "cancelled" && !cancelReason) throw new Error(t("simulator.reasonRequired"));
      const res = await fetch(`/api/demo/orders/${model}/${orderId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, reason: cancelReason }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
    },
    onSuccess: () => { alert(t("simulator.statusChanged")); setCancelReason(""); },
  });

  return (
    <div className="p-8 space-y-6">
      <div className="border-2 border-primary rounded-2xl bg-white overflow-hidden shadow-sm">
        <div className="bg-primary text-white px-5 py-3.5 flex items-center gap-2">
          <Beaker className="w-5 h-5 text-secondary" />
          <h2 className="text-xs font-black uppercase tracking-widest">Demo Controls</h2>
        </div>
        <div className="p-5">
          <div className="bg-primary p-1.5 rounded-2xl inline-flex flex-wrap items-center gap-1.5 shadow-md border border-primary/80 mb-4">
            <button type="button" onClick={() => setTab("status")} className={`px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all ${tab === "status" ? "font-black bg-cyan-200 text-nowrap shadow-sm" : "text-white/90 hover:text-white hover:bg-white/10"}`}>
              <RefreshCw className="w-4 h-4" /> {t("simulator.changeStatus")}
            </button>
            <button type="button" onClick={() => setTab("outbox")} className={`px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all ${tab === "outbox" ? "font-black bg-cyan-200 text-nowrap shadow-sm" : "text-white/90 hover:text-white hover:bg-white/10"}`}>
              <Mail className="w-4 h-4" /> {t("simulator.outbox")}
            </button>
          </div>

          {tab === "status" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-surface-50 p-4 rounded-xl border border-surface-200 space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">Model</label>
                  <Select value={model} onValueChange={(v) => setModel(v ?? "turuq")}>
                    <SelectTrigger className="border-slate-300"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="turuq">Turuq</SelectItem>
                      <SelectItem value="integration">Integration</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="bg-surface-50 p-4 rounded-xl border border-surface-200 space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">New Status</label>
                  <Select value={newStatus} onValueChange={(v) => setNewStatus(v ?? "delivered")}>
                    <SelectTrigger className="border-slate-300"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {newStatus === "cancelled" && (
                <div className="bg-surface-50 p-4 rounded-xl border border-surface-200 space-y-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">Cancellation Reason (required)</label>
                  <Select value={cancelReason} onValueChange={(v) => setCancelReason(v ?? "")}>
                    <SelectTrigger className="border-slate-300"><SelectValue placeholder={t("simulator.selectReason")} /></SelectTrigger>
                    <SelectContent>
                      {cancelReasons.map((r: any) => <SelectItem key={r.code} value={r.code}>{r.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="bg-surface-50 p-4 rounded-xl border border-surface-200 space-y-3">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block">Order Number or ID</label>
                <div className="flex gap-2">
                  <Input placeholder={t("simulator.orderNumberOrId")} value={orderInput} onChange={(e) => setOrderInput(e.target.value)} className="bg-white border-slate-300" />
                  <Button variant="outline" onClick={resolveOrder}>{t("simulator.find")}</Button>
                </div>
                {orderId && <div className="text-xs text-slate-500 mono-num">{t("simulator.resolvedId")}: {orderId}</div>}
              </div>
              <Button className="w-full bg-primary hover:bg-primary/90 text-white font-black uppercase tracking-wider" disabled={!orderId} onClick={() => changeStatus.mutate()}>Change Status</Button>
            </div>
          )}


{tab === "outbox" && (
            <div className="space-y-2">
                {(outbox?.items || []).map((o: any) => (
                  <div key={o.id} className="border border-slate-200 rounded-xl p-3 text-sm bg-slate-50">
                    <div className="font-bold text-primary">{o.subject}</div>
                    <div className="text-slate-500 text-xs">{o.client?.companyName} · {formatDate(o.createdAt)}</div>
                    <pre className="text-xs mt-1 whitespace-pre-wrap text-slate-700">{o.body}</pre>
                  </div>
                ))}
                {(outbox?.items || []).length === 0 && <div className="text-slate-500 text-xs font-bold uppercase">No outbox emails</div>}
              </div>
          )}
        </div>
      </div>
    </div>
  );
}
