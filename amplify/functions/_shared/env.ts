// Variables de entorno de Lambda: nombres de tablas e índices (no secretos).
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const env = {
  stage: () => process.env.STAGE ?? 'sandbox',
  usersTable: () => requireEnv('USERS_TABLE'),
  businessProfilesTable: () => requireEnv('BUSINESS_PROFILES_TABLE'),
  categoriesTable: () => requireEnv('CATEGORIES_TABLE'),
  skillsTable: () => requireEnv('SKILLS_TABLE'),
  offersTable: () => requireEnv('OFFERS_TABLE'),
  needsTable: () => requireEnv('NEEDS_TABLE'),
  proposalsTable: () => requireEnv('PROPOSALS_TABLE'),
  revisionsTable: () => requireEnv('REVISIONS_TABLE'),
  agreementsTable: () => requireEnv('AGREEMENTS_TABLE'),
  confirmationsTable: () => requireEnv('CONFIRMATIONS_TABLE'),
  reviewsTable: () => requireEnv('REVIEWS_TABLE'),
  reportsTable: () => requireEnv('REPORTS_TABLE'),
  notificationsTable: () => requireEnv('NOTIFICATIONS_TABLE'),
  uniquenessLockTable: () => requireEnv('UNIQUENESS_LOCK_TABLE'),
  adminAuditLogTable: () => requireEnv('ADMIN_AUDIT_LOG_TABLE'),
  metricSnapshotTable: () => requireEnv('METRIC_SNAPSHOT_TABLE'),
};
