import { defineAuth } from '@aws-amplify/backend';

// TC-002: configuración mínima — la política de contraseñas, grupos USER/ADMIN,
// post-confirmation y SES se completan en TC-003 (Entrega 2).
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
});
