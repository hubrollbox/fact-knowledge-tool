type ApprovalRpcResult = { data: unknown; error: unknown };

export async function hasApprovedFktAccount(
  checkApproval: () => PromiseLike<ApprovalRpcResult>,
): Promise<boolean> {
  try {
    const { data, error } = await checkApproval();
    if (error) return false;
    const row = Array.isArray(data) ? data[0] : data;
    return !!row && typeof row === "object" &&
      (row as Record<string, unknown>).status === "approved";
  } catch {
    return false;
  }
}
