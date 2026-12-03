import type { BoxProps as MuiBoxProps } from "@mui/material";
import type { JSX, PropsWithChildren } from "react";
import { Box } from "~/src/components/layout";

type TabPanelProps = PropsWithChildren & {
  value: string;
  boxProps?: MuiBoxProps;
};

export function TabPanel(props: Readonly<TabPanelProps>): JSX.Element {
  const { children, boxProps } = props;

  return (
    <Box {...boxProps} sx={{ px: 2, ...boxProps?.sx }}>
      {children}
    </Box>
  );
}
