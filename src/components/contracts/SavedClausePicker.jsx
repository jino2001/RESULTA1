import { BookOpen } from "lucide-react";

export default function SavedClausePicker({ onOpen }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="text-xs text-primary hover:text-purple-300 flex items-center gap-1 px-2 py-1"
    >
      <BookOpen size={12} /> შენახული მუხლის დამატება
    </button>
  );
}
