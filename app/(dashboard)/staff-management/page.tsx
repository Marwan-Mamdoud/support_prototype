"use client";
import { useState } from "react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Check, X, Search } from "lucide-react";

export default function StaffManagementPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | null>(null);
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [whQuery, setWhQuery] = useState("");
  const [pkQuery, setPkQuery] = useState("");

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: async () => (await fetch("/api/me")).json() });
  const isSuper = me?.role === "SUPER";

  const { data, isLoading } = useQuery({
    queryKey: ["staff-management"],
    queryFn: async () => (await fetch("/api/staff")).json(),
    enabled: isSuper,
  });

  const update = useMutation({
    mutationFn: async ({ id, assignedBrandIds, active }: any) => {
      const res = await fetch(`/api/staff/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignedBrandIds, active }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["staff-management"] }); setEditing(null); },
  });

  if (!isSuper) {
    return (
      <div className="p-8">
        <div className="border-2 border-rose-200 bg-rose-50 rounded-2xl p-6 text-center">
          <div className="text-sm font-black uppercase tracking-wider text-rose-800">{t("staffManagement.accessDenied")}</div>
          <p className="text-xs font-bold uppercase text-rose-600 mt-2">{t("staffManagement.superOnly")}</p>
        </div>
      </div>
    );
  }

  const staff = data?.staff || [];
  const brands = data?.brands || [];

  const warehouse = brands.filter((b: any) => (b.serviceScheme || "").toUpperCase() === "WAREHOUSE").filter((b: any) => b.name.toUpperCase().includes(whQuery.trim().toUpperCase()));
  const pickup = brands.filter((b: any) => (b.serviceScheme || "").toUpperCase() !== "WAREHOUSE").filter((b: any) => b.name.toUpperCase().includes(pkQuery.trim().toUpperCase()));

  const toggle = (id: string) => setSelectedBrands((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black uppercase tracking-wider text-primary">{t("staffManagement.staffBrandAssignments")}</h1>
        <Button onClick={() => router.push("/")} variant="outline" className="text-xs font-black uppercase">{t("staffManagement.back")}</Button>
      </div>

      <div className="border-2 border-primary rounded-2xl bg-white overflow-hidden shadow-sm">
        <div className="bg-primary text-white px-6 py-3.5 flex items-center justify-between">
          <span className="text-xs font-black uppercase tracking-widest">{t("staffManagement.supportAccounts")}</span>
          <span className="text-[10px] font-black uppercase bg-white text-primary px-2 py-1 rounded">{t("staffManagement.assignBrands")}</span>
        </div>
        <div className="divide-y divide-slate-200">
          {isLoading && <div className="p-6 text-center text-slate-500">{t("staffManagement.loading")}</div>}
          {staff.map((s: any) => (
            <div key={s.id} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
                <div>
                  <div className="font-black uppercase text-slate-900">{s.name}</div>
                  <div className="text-[11px] font-bold uppercase text-slate-500 mono-num">{s.username} · {s.email}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`px-2.5 py-1 rounded text-[10px] font-black uppercase ${s.role === "SUPER" ? "bg-primary text-white" : "bg-slate-100 text-slate-700"}`}>{s.role}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase text-slate-500">{t("staffManagement.active")}</span>
                    <Switch checked={s.active} onCheckedChange={(v) => update.mutate({ id: s.id, active: v })} disabled={s.role === "SUPER"} />
                  </div>
                </div>
              </div>

              {s.role === "SUPPORT" && (
                <div className="bg-surface-50 rounded-xl p-3 border border-surface-200">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {s.assignedBrandIds.length === 0 && <span className="text-[10px] font-bold uppercase text-slate-400">No brands assigned</span>}
                      {s.assignedBrandIds.map((id: string) => {
                        const b = brands.find((x: any) => x.id === id);
                        return b ? <span key={id} className="px-2 py-1 rounded bg-white border border-slate-200 text-[10px] font-black uppercase text-slate-700">{b.name}</span> : null;
                      })}
                      <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-black uppercase mono-num">{s.assignedBrandIds.length} assigned</span>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => { setEditing(s.id); setSelectedBrands(s.assignedBrandIds); setWhQuery(""); setPkQuery(""); }} className="text-xs font-black uppercase">Assign brands</Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Assign brands dialog */}
      <Dialog open={editing !== null} onOpenChange={(o: boolean) => !o && setEditing(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-black uppercase tracking-wider text-slate-900">Assign brands · {selectedBrands.length} selected</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Warehouse */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">Warehouse brands</div>
              <div className="p-2">
                <div className="relative mb-2">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input value={whQuery} onChange={(e) => setWhQuery(e.target.value)} placeholder="Search" className="w-full pl-8 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary" />
                </div>
                <div className="space-y-1 max-h-96 overflow-y-auto">
                  {warehouse.length === 0 && <div className="text-[11px] text-slate-400 p-2">No brands</div>}
                  {warehouse.map((b: any) => (
                    <label key={b.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer">
                      <input type="checkbox" checked={selectedBrands.includes(b.id)} onChange={() => toggle(b.id)} className="w-4 h-4 accent-primary" />
                      <span className="text-xs font-bold uppercase text-slate-700 truncate">{b.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Pickup */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-600">Pickup brands</div>
              <div className="p-2">
                <div className="relative mb-2">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input value={pkQuery} onChange={(e) => setPkQuery(e.target.value)} placeholder="Search" className="w-full pl-8 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-primary" />
                </div>
                <div className="space-y-1 max-h-96 overflow-y-auto">
                  {pickup.length === 0 && <div className="text-[11px] text-slate-400 p-2">No brands</div>}
                  {pickup.map((b: any) => (
                    <label key={b.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer">
                      <input type="checkbox" checked={selectedBrands.includes(b.id)} onChange={() => toggle(b.id)} className="w-4 h-4 accent-primary" />
                      <span className="text-xs font-bold uppercase text-slate-700 truncate">{b.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 mt-3">
            <Button size="sm" onClick={() => update.mutate({ id: editing, assignedBrandIds: selectedBrands })} className="bg-primary text-white text-xs font-black uppercase">
              <Check className="w-3.5 h-3.5 mr-1" /> Apply
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
