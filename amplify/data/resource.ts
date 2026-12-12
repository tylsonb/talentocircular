import { a, defineData, type ClientSchema } from '@aws-amplify/backend';

// TC-002: modelo de humo para validar la cadena AppSync → DynamoDB.
// Los modelos de negocio (13 + técnicos) se definen en TC-004/TC-005
// tras la aprobación de docs/data-model.md (gate AT-2).
const schema = a.schema({
  SmokePing: a
    .model({
      message: a.string().required(),
    })
    .authorization((allow) => [allow.owner()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
