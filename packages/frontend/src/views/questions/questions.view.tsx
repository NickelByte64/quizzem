import { type JSX } from 'react';
import { useGetQuizzemData } from '~/lib/api/useQuizzemApi';

export function QuestionsView(): JSX.Element {
  const { data } = useGetQuizzemData('questions');
  return (
    <>
      Hello from Questions
      <pre>{JSON.stringify(data, null, 2)}</pre>
    </>
  );
}
