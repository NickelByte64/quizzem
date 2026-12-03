import dayjs from "dayjs";
import type { JSX } from "react";
import type { PageableDto } from "~/src/api/api.types";
import type { HttpResponse } from "~/src/api/http";
import { List, Typography } from "~/src/components";
import {
  ANSWER_MODE,
  MEDIA_TYPE,
  type AnswerMode,
  type MediaType,
  type QuestionDto,
} from "~/src/features/question/api/question.types";

type ListQuestionsProps = {
  questions: HttpResponse<PageableDto<QuestionDto>> | undefined;
  additionalDetails?: (question: QuestionDto) => JSX.Element;
};

export function ListQuestion(props: Readonly<ListQuestionsProps>): JSX.Element {
  const { questions, additionalDetails } = props;

  if (!questions) {
    return <>nooooo</>;
  }

  return (
    <List sx={{ display: "flex", flexDirection: "column", gap: 2, mt: 4 }}>
      {questions.data.data.map((question) => (
        <List.ItemCard key={question.id}>
          <Typography component={"span"} ellipsis sx={{ flex: 1 }}>
            {question.text}
          </Typography>
          <Typography component={"span"}>
            {dayjs(question.createdAt).format("DD. MMM YYYY, hh:mm:ss")}
          </Typography>
          <Typography component={"span"}>
            {MEDIA_TYPE_LABEL.get(question.mediaType)}
          </Typography>
          <Typography component={"span"} sx={{ width: "10rem" }}>
            {ANSWER_MODE_LABELS.get(question.answerMode)}
          </Typography>
          {additionalDetails?.(question)}
        </List.ItemCard>
      ))}
    </List>
  );
}

const ANSWER_MODE_LABELS = new Map<AnswerMode, string>([
  [ANSWER_MODE.FREE_TEXT, "Free Text"],
  [ANSWER_MODE.MULTIPLE_CHOICE, "Multiple Choice"],
  [ANSWER_MODE.SINGLE_CHOICE, "Single Choice"],
  [ANSWER_MODE.NUMERIC, "Numeric"],
  [ANSWER_MODE.ORDERING, "Ordering"],
  [ANSWER_MODE.TRUE_FALSE, "True/False"],
]);

const MEDIA_TYPE_LABEL = new Map<MediaType, string>([
  [MEDIA_TYPE.NONE, "None"],
  [MEDIA_TYPE.AUDIO, "Audio"],
  [MEDIA_TYPE.VIDEO, "Video"],
  [MEDIA_TYPE.IMAGE, "Image"],
]);
