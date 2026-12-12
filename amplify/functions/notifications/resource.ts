import { defineFunction } from '@aws-amplify/backend';

export const notifications = defineFunction({
  name: 'notifications',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
});
