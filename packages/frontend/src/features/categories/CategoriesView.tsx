import { CATEGORY_COLOR, type CategoryDoc, type CategoryInput, categoryInputSchema, errorMessage } from "@quizzem/shared";
import { useState, type JSX } from "react";
import { api } from "@/core/api/api";
import { useApi } from "@/core/api/use-api";
import { Button } from "@/core/ui/button";
import { TextInput } from "@/core/ui/fields";
import { HostPage } from "@/core/ui/host-page";
import { invalidateCategories } from "./use-categories";

/** `/host/categories`: the categories questions can have (Science, Music, …). */
export function CategoriesView(): JSX.Element {
  const { data, error, reload, run } = useApi<CategoryDoc[]>("/categories");
  const [adding, setAdding] = useState(false);

  const changed = () => {
    invalidateCategories();
    reload();
  };

  return (
    <HostPage title="Categories" error={error} onPin={reload}>
      <p className="text-sm opacity-70">
        Every question can have a category and a level (easy, medium, hard). Category boards use them: one column per category, harder questions bring more
        points.
      </p>
      {adding ? (
        <CategoryEditor
          initial={{ name: "", color: CATEGORY_COLOR, emoji: undefined }}
          onSave={async (input) => {
            await api("POST", "/categories", input);
            setAdding(false);
            changed();
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button className="self-start" onClick={() => setAdding(true)}>
          New category
        </Button>
      )}
      {!data && !error && <p className="opacity-60">Loading…</p>}
      {data?.map((category) => (
        <CategoryRow
          key={category.id}
          category={category}
          onSave={async (input) => {
            await api("PUT", `/categories/${category.id}`, input);
            changed();
          }}
          onDelete={() =>
            confirm(`Delete "${category.name}"? Questions keep it, but you can't pick it anymore.`) &&
            void run(async () => {
              await api("DELETE", `/categories/${category.id}`);
              invalidateCategories();
            })
          }
        />
      ))}
    </HostPage>
  );
}

function CategoryRow(props: { category: CategoryDoc; onSave: (c: CategoryInput) => Promise<void>; onDelete: () => void }) {
  const [editing, setEditing] = useState(false);
  const { category } = props;
  if (editing) {
    return (
      <CategoryEditor
        initial={category}
        onSave={async (input) => {
          await props.onSave(input);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <span className="size-4 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
      <button type="button" className="flex-1 text-left font-semibold" onClick={() => setEditing(true)}>
        {category.emoji && <span className="mr-2">{category.emoji}</span>}
        {category.name}
      </button>
      <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
        Edit
      </Button>
      <Button size="sm" variant="destructive" onClick={props.onDelete}>
        Delete
      </Button>
    </div>
  );
}

function CategoryEditor(props: { initial: CategoryInput; onSave: (c: CategoryInput) => Promise<void>; onCancel: () => void }) {
  const [value, setValue] = useState(props.initial);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function save() {
    const checked = categoryInputSchema.safeParse(value);
    if (!checked.success) return setError(errorMessage(checked.error));
    setBusy(true);
    try {
      await props.onSave(checked.data);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border-2 border-primary/40 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="color"
          title="Color"
          className="h-9 w-12 cursor-pointer rounded border"
          value={value.color}
          onChange={(e) => setValue({ ...value, color: e.target.value })}
        />
        <TextInput value={value.emoji ?? ""} onChange={(emoji) => setValue({ ...value, emoji })} placeholder="Emoji" maxLength={8} className="w-20" />
        <TextInput value={value.name} onChange={(name) => setValue({ ...value, name })} placeholder="Name, e.g. Science" maxLength={40} className="flex-1" />
      </div>
      {error && <p className="text-sm whitespace-pre-line text-destructive">{error}</p>}
      <div className="flex gap-2">
        <Button onClick={() => void save()} disabled={busy}>
          Save
        </Button>
        <Button variant="ghost" onClick={props.onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
