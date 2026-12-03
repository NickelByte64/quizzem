import {
  IconButton as MuiIconButton,
  type IconButtonProps as MuiIconButtonProps,
} from "@mui/material";
import type { RemixiconComponentType } from "@remixicon/react";
import type { JSX } from "react";
import { useTheme } from "~/src/styling";

type IconButtonProps = Omit<MuiIconButtonProps, "children"> & {
  Icon: RemixiconComponentType;
};

export function IconButton(props: Readonly<IconButtonProps>): JSX.Element {
  const { Icon, ...rest } = props;

  const { palette } = useTheme();

  return (
    <MuiIconButton {...rest}>
      <Icon color={palette.primary.main} />
    </MuiIconButton>
  );
}
