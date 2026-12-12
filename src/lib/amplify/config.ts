import { Amplify } from 'aws-amplify';
import outputs from '../../../amplify_outputs.json';

// ADR-011: la configuración sale de amplify_outputs.json (generado, no
// versionado). Las NEXT_PUBLIC_* solo identifican recursos públicos y se
// validan en env.ts.
let configured = false;

export function configureAmplify() {
  if (!configured) {
    Amplify.configure(outputs, { ssr: true });
    configured = true;
  }
}
