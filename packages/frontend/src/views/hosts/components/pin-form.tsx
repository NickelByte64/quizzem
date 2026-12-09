import { zodResolver } from '@hookform/resolvers/zod';
import { useId, type JSX } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';
import * as z from 'zod';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '~/components/ui/field';
import { Input } from '~/components/ui/input';
import { usePostQuizzemData } from '~/lib/api/useQuizzemApi';

type SignInDto = {
  name: string;
  pin: string;
};

const signInFormSchema = z.object({
  name: z.string().min(1, 'Name must be at least 1 characters.').max(255, 'Name must be at most 255 characters.'),
  pin: z.string().length(6, 'PIN must be 6 numbers long').regex(/^\d*$/, 'PIN must contain only numbers.'),
});

type SignInFormValues = z.infer<typeof signInFormSchema>;

export function PinForm(): JSX.Element {
  const nameInputId = useId();
  const pinInputId = useId();

  const { handleSubmit, control } = useForm<SignInFormValues>({
    mode: 'onBlur',
    resolver: zodResolver(signInFormSchema),
    defaultValues: {
      name: '',
      pin: '',
    },
  });

  const { mutate } = usePostQuizzemData<SignInDto, void>('/auth/sign-in');

  const onSubmit: SubmitHandler<SignInFormValues> = (data) => {
    mutate(data, {
      onSuccess: () => {
        console.log('Great Success');
      },
      onError: () => {
        console.log('Great Failure');
      },
    });
  };

  return (
    <Card className="w-full max-w-sm m-auto mt-12">
      <CardHeader>
        <CardTitle>Host Login</CardTitle>
      </CardHeader>
      <CardContent>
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
              name="pin"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={pinInputId}>PIN</FieldLabel>
                  <Input {...field} id={pinInputId} placeholder="420666" type="password" minLength={6} maxLength={6} />
                  {fieldState.error?.message && <FieldDescription>{fieldState.error.message}</FieldDescription>}
                </Field>
              )}
            />
          </FieldGroup>

          <Button type="submit" className={'mt-4 w-full'}>
            Enter
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
