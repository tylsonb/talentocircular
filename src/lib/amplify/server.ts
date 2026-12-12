import { generateServerClientUsingCookies } from '@aws-amplify/adapter-nextjs/data';
import { cookies } from 'next/headers';
import type { Schema } from '../../../amplify/data/resource';
import outputs from '../../../amplify_outputs.json';
import { runWithAmplifyServerContext } from './server-runner';

export { runWithAmplifyServerContext };

// Cliente Data tipado para uso en Server Components / Route Handlers (cookies).
export const cookiesClient = generateServerClientUsingCookies<Schema>({
  config: outputs,
  cookies,
});
