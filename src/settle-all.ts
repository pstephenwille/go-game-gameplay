/** Lets every Notification go out before one that failed makes the batch be retried. */
export async function settleAll(sends: Promise<void>[]): Promise<void> {
  const outcomes = await Promise.allSettled(sends);
  const failure = outcomes.find((outcome) => outcome.status === "rejected");
  if (failure) throw failure.reason;
}
