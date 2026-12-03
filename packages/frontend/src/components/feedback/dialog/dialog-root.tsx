import type { Breakpoint } from "@mui/material";
import {
  createContext,
  useContext,
  useMemo,
  type JSX,
  type PropsWithChildren,
  type ReactNode,
} from "react";

type DialogContextValues = {
  title: string;
  titleAddition?: ReactNode;
  open: boolean;
  onClose: () => void;
  width: Breakpoint;
};

const DialogContext = createContext<DialogContextValues | undefined>(undefined);

type DialogRootProps = PropsWithChildren & {
  title: string;
  titleAddition?: ReactNode;
  open: boolean;
  onClose: () => void;
  width?: Breakpoint;
};

export function DialogRoot(props: Readonly<DialogRootProps>): JSX.Element {
  const { title, children, open, onClose, width = "md", titleAddition } = props;

  const value: DialogContextValues = useMemo(
    () => ({
      title,
      open,
      onClose,
      width,
      titleAddition,
    }),
    [title, open, onClose, width, titleAddition],
  );

  return (
    <DialogContext.Provider value={value}>{children}</DialogContext.Provider>
  );
}

export function useDialogContext(): DialogContextValues {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error("DialogContext must be wrapped with an DialogRoot.");
  }
  return context;
}
