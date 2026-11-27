type ItemLinkProps = {
  label: string;
  onOpen: () => void;
  /** Marks the item that is currently open. */
  pressed?: boolean;
};

/** Button styled as a link: opens (selects) an item. Keyboard and screen reader friendly. */
export function ItemLink({ label, onOpen, pressed }: ItemLinkProps) {
  return (
    <button
      type="button"
      className="text-left font-medium underline-offset-2 hover:underline"
      aria-pressed={pressed}
      onClick={onOpen}
    >
      {label}
    </button>
  );
}
