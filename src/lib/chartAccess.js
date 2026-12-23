export function resolveChartAccess(accountUser, confirmedAccess) {
  const accountId = accountUser?.user_id;
  const allowed = Boolean(accountId && confirmedAccess === true);
  return { user: allowed ? accountUser : null, key: JSON.stringify([accountId || null, allowed]) };
}
