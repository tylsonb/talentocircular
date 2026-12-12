import type { PostConfirmationTriggerHandler } from 'aws-lambda';
import {
  AdminAddUserToGroupCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';

const cognito = new CognitoIdentityProviderClient({});

// Solo ConfirmSignUp agrega al grupo USER; ConfirmForgotPassword también
// invoca este trigger y no debe modificar grupos. Logs sin PII (solo IDs).
export const handler: PostConfirmationTriggerHandler = async (event) => {
  if (event.triggerSource === 'PostConfirmation_ConfirmSignUp') {
    await cognito.send(
      new AdminAddUserToGroupCommand({
        GroupName: 'USER',
        UserPoolId: event.userPoolId,
        Username: event.userName,
      }),
    );
    console.log(
      `addUserToGroup USER: pool=${event.userPoolId} username=${event.userName}`,
    );
  }
  return event;
};
