import type { UUID } from "node:crypto";
import { useState, type JSX } from "react";

type ActiveQuestionViewProps = {
  gameId: UUID;
  playerId: UUID;
};

export function ActiveQuestionView(
  props: Readonly<ActiveQuestionViewProps>,
): JSX.Element {
  const { gameId, playerId } = props;

  const { data: gameData } = useMockGameData(gameId);
  const { data: questionData } = useMockQuestionData(gameId);

  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [selectedAnswerId, setSelectedAnswerId] = useState<UUID | null>(null);

  return (
    <div>
      <div>
        Question Number: {gameData?.questionNumber} / {gameData?.totalQuestions}
      </div>
      <div>Question: {questionData?.question}</div>

      {questionData?.answers.map((answer) => (
        <button
          type="button"
          key={answer.id}
          disabled={isAnswered}
          onClick={() => {
            setSelectedAnswerId(answer.id);
            setIsAnswered(true);
          }}
        >
          <span>{answer.text}</span>
          <span>{answerLabel(isAnswered, answer, selectedAnswerId)}</span>
        </button>
      ))}
    </div>
  );
}

function answerLabel(
  isAnswered: boolean,
  answer,
  selectedAnswerId: UUID | null,
): string {
  if (!isAnswered) return "";
  if (answer.is_correct_answer) return "(Correct)";
  if (answer.id === selectedAnswerId) return "(Incorrect)";
  return "";
}

function useMockGameData(gameId: UUID) {
  return {
    data: {
      id: gameId,
      questionNumber: 12,
      totalQuestions: 20,
    },
  };
}

function useMockQuestionData(gameId: UUID) {
  return {
    data: {
      id: gameId,
      question: "Was ist grün und stinkt nach Fisch?",
      answers: [
        {
          id: "0c19779b-ac4b-43e3-9372-50834b9bbe81",
          text: "Mount Everest",
          is_correct_answer: false,
        },
        {
          id: "e23ddc9a-3e8d-4b4d-9ed4-6d0ee187f804",
          text: "Kilimandscharo",
          is_correct_answer: false,
        },
        {
          id: "50717546-eb23-4f42-aade-7a23ac1752e8",
          text: "Mond",
          is_correct_answer: false,
        },
        {
          id: "248e953f-f242-4ced-920c-a74620851d40",
          text: "Anne",
          is_correct_answer: false,
        },
        {
          id: "244afc36-a8f6-4a60-877c-3ceef8d093b9",
          text: "Jackie",
          is_correct_answer: false,
        },
        {
          id: "a994dd4c-84cd-41ed-a492-9880f7f24072",
          text: "Werder Bremen",
          is_correct_answer: true,
        },
        // {
        //   id: "a994dd4c-84cd-41ed-a492-9880f7f24072",
        //   text: "Werder Bremen",
        //   is_correct_answer: true,
        // },
        // {
        //   id: "a994dd4c-84cd-41ed-a492-9880f7f24072",
        //   text: "Werder Bremen",
        //   is_correct_answer: true,
        // },
        // {
        //   id: "a994dd4c-84cd-41ed-a492-9880f7f24072",
        //   text: "Werder Bremen",
        //   is_correct_answer: true,
        // },
        // {
        //   id: "a994dd4c-84cd-41ed-a492-9880f7f24072",
        //   text: "Werder Bremen",
        //   is_correct_answer: true,
        // },
      ],
    },
  };
}
