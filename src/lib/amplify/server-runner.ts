import { createServerRunner } from '@aws-amplify/adapter-nextjs';
import outputs from '../../../amplify_outputs.json';

// Runner liviano: el middleware lo usa sin arrastrar el cliente Data
// (generateServerClientUsingCookies vive en server.ts).
export const { runWithAmplifyServerContext } = createServerRunner({
  config: outputs,
});
