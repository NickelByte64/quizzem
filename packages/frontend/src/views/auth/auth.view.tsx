import { useState, type JSX } from 'react';
import { Button } from '~/components/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { AuthForm } from '~/views/auth/components/auth-form';

export function AuthView(): JSX.Element {
  const [authFormState, setAuthFormState] = useState<'sign-in' | 'sign-up'>('sign-in');

  return (
    <Card className="w-full max-w-lg m-auto mt-12">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>{authFormState === 'sign-in' ? 'Sign in to your account' : 'Sign up for a new account'}</CardTitle>
        <CardAction>
          <Button variant={'link'} onClick={() => setAuthFormState((prev) => (prev === 'sign-in' ? 'sign-up' : 'sign-in'))}>
            {authFormState === 'sign-in' ? 'Sign up' : 'Sign in'}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <AuthForm authFormState={authFormState} />
      </CardContent>
    </Card>
  );
}
