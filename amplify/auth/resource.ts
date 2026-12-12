import { defineAuth } from '@aws-amplify/backend';
import { postConfirmation } from './post-confirmation/resource';

export const auth = defineAuth({
  loginWith: {
    email: {
      verificationEmailStyle: 'CODE',
      verificationEmailSubject: 'Tu código de verificación de TalentoCircular',
      verificationEmailBody: (createCode) =>
        `Hola,\n\nTu código de verificación de TalentoCircular es: ${createCode()}\n\nSi no creaste esta cuenta, ignora este correo.`,
    },
  },
  groups: ['USER', 'ADMIN'],
  triggers: {
    postConfirmation,
  },
  access: (allow) => [allow.resource(postConfirmation).to(['addUserToGroup'])],
});
