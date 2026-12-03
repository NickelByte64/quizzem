import type { Palette } from "@mui/material";
import { RiCheckboxCircleLine, RiCloseCircleLine } from "@remixicon/react";
import type { JSX } from "react";
import { Typography } from "~/src/components/data-display";
import { Box } from "~/src/components/layout";
import { useTheme } from "~/src/styling";

type AnswerButtonProps = {
  hasBeenAnswered: boolean;
  isCorrectAnswer: boolean;
  label: string;
  index: number;
};

export function AnswerButton(props: Readonly<AnswerButtonProps>): JSX.Element {
  const { label, isCorrectAnswer, hasBeenAnswered = true, index } = props;

  const { shadow, shape, palette } = useTheme();

  const color = assignColorStyling(hasBeenAnswered, isCorrectAnswer, palette);

  return (
    <Box
      component={"button"}
      sx={{
        p: 2,
        width: "100%",
        background: palette.background.paper,
        boxShadow: shadow.md,
        border: "none",
        borderRadius: shape.borderRadiusSm,
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        color,
      }}
    >
      <Typography>
        {String(index + 1).padStart(2, "0")} {label}
      </Typography>

      {hasBeenAnswered && (
        <Box>
          {isCorrectAnswer ? (
            <RiCheckboxCircleLine
              size={"0.9rem"}
              color={palette.success.main}
            />
          ) : (
            <RiCloseCircleLine size={"0.9rem"} color={palette.error.main} />
          )}
        </Box>
      )}
    </Box>
  );
}

function assignColorStyling(
  hasBeenAnswered: boolean,
  isCorrectAnswer: boolean,
  palette: Palette,
) {
  if (hasBeenAnswered) {
    if (isCorrectAnswer) {
      return palette.success.dark;
    } else {
      return palette.error.dark;
    }
  }
  return "inherit";
}

function assignBorderStyling(
  hasBeenAnswered: boolean,
  isCorrectAnswer: boolean,
  palette: Palette,
) {
  if (hasBeenAnswered) {
    if (isCorrectAnswer) {
      return palette.success.main;
    } else {
      return palette.error.main;
    }
  }
  return "none";
}
