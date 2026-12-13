type ApprovalRpcResult = { data: unknown; error: unknown };

export async function hasFktAccountAccess(
  checkApproval: () => PromiseLike<ApprovalRpcResult>,
): Promise<boolean> {
  try {
    const { data, error } = await checkApproval();
    if (error) return false;
    const row = Array.isArray(data) ? data[0] : data;
    return !!row && typeof row === "object" &&
      ["approved", "pending"].includes((row as Record<string, unknown>).status as string);
  } catch {
    return false;
  }
}
