const IGNORED_KEYS = new Set(["_id"]);

export function toPlainHistory(history: any): Record<string, any> {
  if (history && typeof history.toObject === "function") {
    return history.toObject();
  }
  return history || {};
}

function isValidDate(v: any): boolean {
  if (v instanceof Date) return !isNaN(v.getTime());
  if (typeof v === "string") return !isNaN(Date.parse(v));
  return false;
}

function isValidStatusHistory(history: any): boolean {
  const plain = toPlainHistory(history);
  if (plain === null || typeof plain !== "object" || Array.isArray(plain)) {
    return false;
  }
  return Object.entries(plain).every(
    ([key, value]) => IGNORED_KEYS.has(key) || isValidDate(value)
  );
}

export function resolveCancellationStatus(
  newStatus: string,
  statusHistory: any,
  orderType: string = "normal"
): string {
  if (newStatus !== "cancelled") return newStatus;

  const plainHistory = toPlainHistory(statusHistory);

  // Bad or missing history: don't guess "terminated", return what came in
  if (!isValidStatusHistory(plainHistory)) return newStatus;

  const has = (key: string) => plainHistory[key] != null;
  const isRefund = String(orderType).toUpperCase() === "REFUND";

  if (isRefund) {
    return has("delivered") ? "cancelled" : "terminated";
  }

  const progressed = ["pickedUp", "outForDelivery", "delivered"].some(has);
  return progressed ? "cancelled" : "terminated";
}
