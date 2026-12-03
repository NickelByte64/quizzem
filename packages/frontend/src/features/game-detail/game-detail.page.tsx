import { type UUID } from "node:crypto";
import { useState, type JSX } from "react";
import { useParams } from "react-router";
import {
  Box,
  Button,
  Input,
  Layout,
  Stack,
  type BreadcrumbsType,
} from "~/src/components";
import { GameApi } from "~/src/features/game/api/game.api";
import { QuestionApi } from "~/src/features/question/api/question.api";
import { ListQuestion } from "~/src/features/question/components/shared/list-questions-card";

const breadcrumbs: BreadcrumbsType[] = [
  { name: "Home", to: "/" },
  { name: "Games", to: undefined },
];

export function GameDetailsPage(): JSX.Element {
  const { id } = useParams<{ id: UUID }>();

  return (
    <Layout title={"Game Detail Page"} breadcrumbs={breadcrumbs}>
      {id && <GameDetailsContent id={id} />}
    </Layout>
  );
}

type GameDetailsContentProps = {
  id: UUID;
};

export function GameDetailsContent(
  props: Readonly<GameDetailsContentProps>,
): JSX.Element {
  const { id } = props;

  const [searchText, setSearchText] = useState("");

  const { useGetGameById } = GameApi;
  const { data: gameData } = useGetGameById(id);

  const { useGetQuestionList } = QuestionApi;
  const { data: questionsData } = useGetQuestionList({ page: 0 });

  return (
    <Box>
      <Input.Root
        label="Question Search"
        field={{
          onChange: (e) => setSearchText(e.target.value),
          value: searchText,
        }}
      >
        <Input.Label />
        <Input />
      </Input.Root>

      <ListQuestion
        questions={questionsData}
        additionalDetails={(question) => (
          <Stack sx={{ flexDirection: "row", gap: 2 }}>
            <Button onClick={() => console.log(question.id)}>Pick</Button>
          </Stack>
        )}
      />
    </Box>
  );
}
