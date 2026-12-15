import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type JSX } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router';
import * as z from 'zod';
import { Button } from '~/components/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { ErrorCode } from '~/lib/api/error';
import { queryClient } from '~/lib/api/queryclient';
import { usePostQuizzemData } from '~/lib/api/useQuizzemApi';
import { meOptions } from '~/lib/auth/me.query';
import { safeRedirect } from '~/lib/auth/redirect';
import { ROUTES } from '~/lib/router/routes';

type AuthFormProps = {
  authFormState: 'sign-in' | 'sign-up';
};

export function AuthForm(props: Readonly<AuthFormProps>): JSX.Element {
  const { authFormState } = props;

  const isSignInForm = authFormState === 'sign-in';

  const nameInputId = useId();
  const passwordInputId = useId();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { handleSubmit, control, setError, formState } = useForm<SignInFormValues | SignUpFormValues>({
    mode: 'onBlur',
    resolver: zodResolver(isSignInForm ? signInFormSchema : signUpFormSchema),
    defaultValues: {
      name: '',
      password: '',
    },
  });

  const { mutate: mutateSignIn, isPending: isSignInPending } = usePostQuizzemData<SignInDto, void>('/auth/sign-in');
  const { mutate: mutateSignUp, isPending: isSignUpPending } = usePostQuizzemData<SignUpDto, void>('/auth/sign-up');

  // sign-in/up return no body: drop any cached (error) state so the route guard fetches the fresh user
  const onAuthSuccess = (): void => {
    queryClient.removeQueries({ queryKey: meOptions.queryKey });
    void navigate(safeRedirect(searchParams.get('redirectTo'), `/${ROUTES.USERS}`));
  };

  const onSubmit: SubmitHandler<SignInFormValues | SignUpFormValues> = (data) => {
    if (isSignInForm) {
      mutateSignIn(data, {
        onSuccess: onAuthSuccess,
        onError: (e) => {
          if (e.code === ErrorCode.UNAUTHORIZED || e.code === ErrorCode.NOT_FOUND) {
            setError('root.server', { message: 'Wrong Credentials.' });
          } else if (e.code === ErrorCode.TOO_MANY_REQUESTS) {
            setError('root.server', { message: 'Too many tries. Please try again later.' });
          } else {
            setError('root.server', { message: e.message });
          }
        },
      });
    } else {
      mutateSignUp(data, {
        onSuccess: onAuthSuccess,
        onError: (e) => {
          if (e.code === ErrorCode.ROW_ALREADY_EXISTS) {
            setError('root.name', { message: 'This name is already taken.' });
          } else if (e.code === ErrorCode.TOO_MANY_REQUESTS) {
            setError('root.server', { message: 'Too many tries. Please try again later.' });
          } else {
            setError('root.server', { message: e.message });
          }
        },
      });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <FieldGroup>
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={nameInputId}>Name</FieldLabel>
              <Input {...field} id={nameInputId} placeholder="Bobby Mum ..." />
              {fieldState.error?.message && <FieldDescription>{fieldState.error.message}</FieldDescription>}
            </Field>
          )}
        />
      </FieldGroup>

      <FieldGroup>
        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={passwordInputId}>Password</FieldLabel>
              <Input {...field} id={passwordInputId} placeholder="S3xYB345t!!!" type="password" />
              {fieldState.error?.message && <FieldDescription>{fieldState.error.message}</FieldDescription>}
            </Field>
          )}
        />
      </FieldGroup>

      {formState.errors.root?.server && <FieldDescription className="text-sm text-red-500">{formState.errors.root.server.message}</FieldDescription>}
      <Button type="submit" disabled={isSignInPending || isSignUpPending} className={'mt-4 w-full'}>
        {isSignInForm ? 'Sign in' : 'Sign Up'}
      </Button>
    </form>
  );
}

type SignInDto = {
  name: string;
  password: string;
};

type SignUpDto = {
  name: string;
  password: string;
};

const signUpFormSchema = z.object({
  name: z.string().trim().min(1, 'Name must be at least 1 characters long.').max(255, 'Name must be at most 255 characters.'),
  password: z
    .string()
    .min(12, 'Password must be at least 12 characters long.')
    .max(72, 'Password must be at max 72 characters long.')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>_\-+=/\\[\]~`]).+$/,
      'Password must contain at least one lowercase letter, one uppercase letter, one number and one special character.',
    ),
});
type SignUpFormValues = z.infer<typeof signUpFormSchema>;

const signInFormSchema = z.object({
  name: z.string().trim().min(1, 'Name must be at least 1 characters long.').max(255, 'Name must be at most 255 characters.'),
  password: z.string().min(1, 'Password must be at least 1 characters long.').max(72, 'Password must be at max 72 characters long.'),
});
type SignInFormValues = z.infer<typeof signInFormSchema>;
