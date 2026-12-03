import { useState } from "react";
import { Button } from "@/components/ui/button";

export function PinForm({ onSubmit }: { onSubmit: (pin: string) => void }) {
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
      <Button type="submit">Enter</Button>
    </form>
  );
}
