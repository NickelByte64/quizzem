import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '~/lib/api/error';

export function applyApiError<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): void {
  if (error instanceof ApiError && error.field) {
    setError(error.field as Path<T>, { message: error.message });
    return;
  }
  setError('root.server', { message: error instanceof Error ? error.message : 'Something went wrong.' });
}
