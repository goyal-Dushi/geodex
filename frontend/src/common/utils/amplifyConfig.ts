import { Amplify } from 'aws-amplify';

let configured = false;

/**
 * Configures AWS Amplify v6 Cognito authentication using Vite environment variables.
 * Safe to invoke multiple times; executes configuration once per browser lifecycle.
 *
 * Required env vars in `.env`:
 * - `VITE_AWS_COGNITO_USER_POOL_ID`
 * - `VITE_AWS_COGNITO_CLIENT_ID`
 */
export function configureAmplify(): void {
  if (configured) return;

  const userPoolId = import.meta.env.VITE_AWS_COGNITO_USER_POOL_ID ?? '';
  const userPoolClientId = import.meta.env.VITE_AWS_COGNITO_CLIENT_ID ?? '';

  if (userPoolId && userPoolClientId) {
    Amplify.configure({
      Auth: {
        Cognito: {
          userPoolId,
          userPoolClientId,
        },
      },
    });
    configured = true;
  }
}

/**
 * Checks whether required AWS Cognito environment variables are present.
 */
export function hasCognitoEnv(): boolean {
  return Boolean(
    import.meta.env.VITE_AWS_COGNITO_USER_POOL_ID &&
      import.meta.env.VITE_AWS_COGNITO_CLIENT_ID,
  );
}
