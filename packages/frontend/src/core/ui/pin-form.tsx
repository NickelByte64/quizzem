import { useState } from "react";
import { Button } from "@/core/ui/button";

/** `message`: e.g. "Too many wrong PINs. Try again in 30 s." */
export function PinForm({ onSubmit, message }: { onSubmit: (pin: string) => void; message?: string }) {
  const [pin, setPin] = useState("");
  return (
    <form
      className="m-auto flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(pin);
      }}
    >
      <h1 className="font-heading text-2xl font-bold">Host login</h1>
      <input
        className="h-10 rounded border border-input px-3"
        type="password"
        placeholder="PIN"
        autoFocus
        value={pin}
        onChange={(e) => setPin(e.target.value)}
      />
      {message && <p className="max-w-64 text-sm text-destructive">{message}</p>}
      <Button type="submit">Enter</Button>
    </form>
  );
}
