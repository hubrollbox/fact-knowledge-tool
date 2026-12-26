type ApprovalRpcResult = { data: unknown; error: unknown };

const ELIGIBLE_ACCOUNT_STATUSES = new Set(["pending", "approved"]);

export async function hasFktAccountAccess(
  checkApproval: () => PromiseLike<ApprovalRpcResult>,
): Promise<boolean> {
  try {
    const { data, error } = await checkApproval();
    if (error) return false;
    const row = Array.isArray(data) ? data[0] : data;
    const status = row && typeof row === "object"
      ? (row as Record<string, unknown>).status
      : null;
    return typeof status === "string" && ELIGIBLE_ACCOUNT_STATUSES.has(status);
  } catch {
    return false;
  }
}
