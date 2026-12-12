import { z } from 'zod';

// AT-3 / ADR-011: solo identificadores públicos vía NEXT_PUBLIC_*.
// La lista blanca la vigila scripts/check-public-env.mjs.
const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url().optional(),
  NEXT_PUBLIC_REGION: z.string().optional(),
  NEXT_PUBLIC_USER_POOL_ID: z.string().optional(),
  NEXT_PUBLIC_USER_POOL_CLIENT_ID: z.string().optional(),
  NEXT_PUBLIC_APPSYNC_URL: z.url().optional(),
  NEXT_PUBLIC_S3_BUCKET_NAME: z.string().optional(),
});

export const publicEnv = publicEnvSchema.parse({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_REGION: process.env.NEXT_PUBLIC_REGION,
  NEXT_PUBLIC_USER_POOL_ID: process.env.NEXT_PUBLIC_USER_POOL_ID,
  NEXT_PUBLIC_USER_POOL_CLIENT_ID: process.env.NEXT_PUBLIC_USER_POOL_CLIENT_ID,
  NEXT_PUBLIC_APPSYNC_URL: process.env.NEXT_PUBLIC_APPSYNC_URL,
  NEXT_PUBLIC_S3_BUCKET_NAME: process.env.NEXT_PUBLIC_S3_BUCKET_NAME,
});
