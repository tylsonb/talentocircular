import { defineFunction } from '@aws-amplify/backend';

export const moderation = defineFunction({
  name: 'moderation',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
});
