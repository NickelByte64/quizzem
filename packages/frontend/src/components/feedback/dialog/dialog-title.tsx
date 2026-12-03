import { DialogTitle as MuiDialogTitle } from "@mui/material";
import { type JSX } from "react";
import { Box, Stack } from "~/src/components";
import { useDialogContext } from "~/src/components/feedback/dialog/dialog-root";
import { useTheme } from "~/src/styling";

export function DialogTitle(): JSX.Element {
  const { title: label, titleAddition } = useDialogContext();
  const { palette } = useTheme();

  return (
    <MuiDialogTitle sx={{ m: 0, backgroundColor: palette.background.default }}>
      <Stack sx={{ flexDirection: "row", justifyContent: "space-between" }}>
        {label} <Box>{titleAddition}</Box>
      </Stack>
    </MuiDialogTitle>
  );
}
