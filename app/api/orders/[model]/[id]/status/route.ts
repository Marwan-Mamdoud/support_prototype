import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { orderModelFor } from "@/lib/models/Order";
import { requireSession, loadOrderWithAccess } from "@/lib/serverAuth";
import { canEditStatus, allowedNextStatuses } from "@/lib/rules/editRules";
import { writeAudit } from "@/lib/audit";
import { ORDER_STATUSES } from "@/lib/rules/constants";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest, ctx: { params: Promise<{ model: string; id: string }> }) {
  const { session, response } = await requireSession();
  if (response) return response;
  const { model, id } = await ctx.params;
  const Model = orderModelFor(model);
  if (!Model) return NextResponse.json({ error: "Invalid model" }, { status: 400 });
  await connectDB();
  const { order, error } = await loadOrderWithAccess(Model, id, session);
  if (error) return error;

  if (!canEditStatus(order.status)) {
    return NextResponse.json({ error: "Status cannot be changed for this order" }, { status: 403 });
  }

  const body = await req.json();
  const newStatus = body.status;
  const reason = body.reason;

  if (!newStatus || !ORDER_STATUSES.includes(newStatus)) {
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  }

  // incoming rule: only Pending can become Out of stock
  if (newStatus === "outOfStock" && order.status !== "pending") {
    return NextResponse.json({ error: "Only pending orders can become out of stock" }, { status: 400 });
  }

  // transition validation
  const isSuper = session.role === "SUPER";
  const allowed = allowedNextStatuses(order.status, order.type || "NORMAL", isSuper);
  if (!allowed.includes(newStatus)) {
    return NextResponse.json({ error: `Cannot transition from ${order.status} to ${newStatus}` }, { status: 400 });
  }

  const oldStatus = order.status;
  let effectiveStatus = newStatus;
  if (newStatus === "cancelled") {
    const { resolveCancellationStatus } = await import("@/lib/rules/terminated");
    effectiveStatus = resolveCancellationStatus("cancelled", order.statusHistory, order.type || "NORMAL");
  }
  order.status = effectiveStatus;
  if (!order.statusHistory) order.statusHistory = {};
  const _hist = order.statusHistory as Record<string, string>;
  let _key = effectiveStatus;
  if (_hist[_key] !== undefined) {
    let _i = 2;
    while (_hist[_key + _i] !== undefined) _i++;
    _key = effectiveStatus + _i;
  }
  _hist[_key] = new Date().toISOString();
  order.statusHistory = _hist;
  order.markModified("statusHistory");
  order.lastStatusChangedAt = new Date();

  // location defaults per lifecycle
  const { Client } = await import("@/lib/models");
  const client = await Client.findById(order.clientId);
  const scheme = client?.serviceScheme;
  const isWarehouse = scheme === "WAREHOUSE";
  const isRefund = order.type === "REFUND";

  const normalLoc: Record<string, string> = {
    pending: isWarehouse ? "warehouse" : "brand_storage",
    processing: "distribution_center",
    pickedUp: "with_courier",
    outForDelivery: "with_courier",
    postponed: "with_courier",
    outOfStock: "warehouse",
    delivered: "with_customer",
    collected: "with_customer",
    returned: "distribution_center",
    QC: isWarehouse ? "warehouse" : "brand_storage",
    droppedOff: "distribution_center",
    RTW: "warehouse",
    RTO: "brand_storage",
  };

  const refundLoc: Record<string, string> = {
    pending: "with_customer",
    processing: "with_customer",
    outForDelivery: "with_customer",
    postponed: "with_customer",
    cancelled: "with_customer",
    delivered: "distribution_center",
  };

  let newLoc: string | undefined;
  if (isRefund && newStatus in refundLoc) newLoc = refundLoc[newStatus];
  else if (newStatus in normalLoc) newLoc = normalLoc[newStatus];
  if (newLoc !== undefined) order.currentLocation = newLoc;

  // auto-resolve reprint_waybill on status change
  {
    let resolved = false;
    for (const f of order.issueFlags || []) {
      if (f.type === "reprint_waybill" && f.state === "open") {
        f.state = "resolved"; f.resolvedBy = "system"; f.resolvedAt = new Date(); f.resolveNote = "Status changed";
        resolved = true;
      }
    }
    if (resolved) {
      order.markModified("issueFlags");
      order.hasOpenIssue = (order.issueFlags || []).some((f: any) => f.state === "open");
    }
  }

  // auto-resolve reprint_waybill if status leaves processing
  if (oldStatus === "processing" && newStatus !== "processing") {
    let resolved = false;
    for (const f of order.issueFlags || []) {
      if (f.type === "reprint_waybill" && f.state === "open") {
        f.state = "resolved"; f.resolvedBy = "system"; f.resolvedAt = new Date(); f.resolveNote = "Left processing";
        resolved = true;
      }
    }
    if (resolved) {
      order.markModified("issueFlags");
      order.hasOpenIssue = (order.issueFlags || []).some((f: any) => f.state === "open");
    }
  }

  if (newStatus === "cancelled") {
    if (!reason) return NextResponse.json({ error: "Cancellation reason is required" }, { status: 400 });
    order.cancellationReason = reason;
    order.cancelledBy = session.name || session.username || "support";

    const reasonToFlag: Record<string, string> = {
      WRONG_PHONE_NUMBER: "invalid_phone_number",
      CUSTOMER_UNREACHABLE: "invalid_phone_number",
      INCORRECT_OR_INCOMPLETE_ADDRESS: "invalid_address",
    };
    const flagType = reasonToFlag[reason];
    if (flagType) {
      const hasOpen = (order.issueFlags || []).some((f: any) => f.type === flagType && f.state === "open");
      if (!hasOpen) {
        order.issueFlags = order.issueFlags || [];
        order.issueFlags.push({ type: flagType, note: `Cancelled: ${reason}`, reportedByRole: "system", reportedByUser: "system", reportedAt: new Date(), state: "open" } as any);
        order.hasOpenIssue = true;
        order.markModified("issueFlags");
        const { Alert } = await import("@/lib/models/Alert");
        const savedFlag = (order.issueFlags as any[])[order.issueFlags.length - 1];
        await Alert.create({ type: "NEW_FLAG", orderModel: model, orderId: order._id, flagId: savedFlag._id, createdAt: new Date(), handled: false });
      }
    }
  }

  await order.save();

  await writeAudit({
    orderModel: model,
    orderId: order._id,
    action: "status_change",
    field: "status",
    oldValue: oldStatus,
    newValue: newStatus,
    userId: session.staffId,
    userName: session.name || session.username,
    userRole: session.role,
  });

  // alert if open flag
  const hasOpen = (order.issueFlags || []).some((f: any) => f.state === "open");
  if (hasOpen) {
    const { Alert } = await import("@/lib/models/Alert");
    const existing = await Alert.findOne({ type: "STATUS_UPDATED", orderModel: model, orderId: order._id, handled: false });
    if (!existing) {
      const openFlag = (order.issueFlags as any[]).find((f: any) => f.state === "open");
      await Alert.create({ type: "STATUS_UPDATED", orderModel: model, orderId: order._id, flagId: openFlag?._id, createdAt: new Date(), handled: false });
    }
  }

  return NextResponse.json({ ok: true, status: newStatus });
}
