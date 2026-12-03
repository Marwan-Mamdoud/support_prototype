import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { TuruqOrder, IntegrationOrder } from "@/lib/models/Order";
import { requireSession, canAccessBrand } from "@/lib/serverAuth";

export const dynamic = "force-dynamic";

const FAILED = ["cancelled", "terminated", "returned", "QC", "RTW", "RTO", "droppedOff"];
const IN_PROGRESS = ["processing", "outForDelivery", "packed", "pickedUp", "postponed"];
const DONE = ["delivered", "collected"];

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { session, response } = await requireSession();
  if (response) return response;
  const { id } = await ctx.params;
  if (!canAccessBrand(session, id)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  await connectDB();
  const sp = req.nextUrl.searchParams;
  const from = sp.get("from") ? new Date(sp.get("from")!) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const toRaw = sp.get("to") ? new Date(sp.get("to")!) : new Date();
  const to = new Date(toRaw.getTime() + 24 * 60 * 60 * 1000 - 1); // inclusive end of day

  const [turuq, integration] = await Promise.all([
    TuruqOrder.find({ clientId: id, createdAt: { $gte: from, $lte: to } }).lean(),
    IntegrationOrder.find({ clientId: id, createdAt: { $gte: from, $lte: to } }).lean(),
  ]);

  const orders = [...turuq, ...integration].filter((o: any) => {
    const hist = o.statusHistory || {};
    return hist["pending"] != null || Object.keys(hist).some((k) => k.replace(/\d+$/, "") === "pending");
  });

  let failed = 0, inProgress = 0, done = 0;
  for (const o of orders) {
    const s = (o as any).status;
    if (FAILED.includes(s)) failed++;
    else if (IN_PROGRESS.includes(s)) inProgress++;
    else if (DONE.includes(s)) done++;
  }
  const total = failed + inProgress + done;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);

  return NextResponse.json({
    from: from.toISOString(),
    to: to.toISOString(),
    total,
    failed,
    inProgress,
    done,
    failedPct: pct(failed),
    inProgressPct: pct(inProgress),
    donePct: pct(done),
  });
}
