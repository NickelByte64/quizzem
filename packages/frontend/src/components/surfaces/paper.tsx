import {
  Paper as MuiPaper,
  type PaperProps as MuiPaperProps,
} from "@mui/material";
import type { JSX } from "react";

type PaperProps = MuiPaperProps;

export function Paper(props: Readonly<PaperProps>): JSX.Element {
  return <MuiPaper {...props} />;
}
