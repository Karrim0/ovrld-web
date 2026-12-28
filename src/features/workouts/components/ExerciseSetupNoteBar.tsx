"use client";

import { useEffect, useState } from "react";
import { Check, NotebookPen, X } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";
import { readExerciseSetupNote, saveExerciseSetupNote } from "../utils/gym-tools";

export function ExerciseSetupNoteBar({ exerciseId }: { exerciseId: string }) {
  const { t } = useLanguage();
  const [note, setNote] = useState("");
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const saved = readExerciseSetupNote(exerciseId);
    queueMicrotask(() => {
      setNote(saved);
      setDraft(saved);
      setEditing(false);
    });
  }, [exerciseId]);

  function handleSave() {
    saveExerciseSetupNote(exerciseId, draft);
    setNote(draft.trim().slice(0, 140));
    setEditing(false);
  }

  if (editing) {
    return (
      <div className="gc-setup-note-editor">
        <input
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={140}
          placeholder={t("مثال: كرسي رقم 4 · مسكة واسعة", "e.g. Seat #4 · wide grip")}
          className="gc-input min-h-9 flex-1 text-xs"
          autoFocus
        />
        <button type="button" onClick={handleSave} className="gc-primary-button min-h-9 shrink-0 px-3 text-xs">
          <Check className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => { setDraft(note); setEditing(false); }}
          className="gc-secondary-button min-h-9 shrink-0 px-2.5 text-xs"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => { setDraft(note); setEditing(true); }}
      className="gc-setup-note-bar w-full text-start"
    >
      <NotebookPen className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
      <span className="min-w-0 flex-1 truncate">
        {note || t("أضف ملاحظة ثابتة للجهاز أو المقاس…", "Add a permanent machine / setup note…")}
      </span>
    </button>
  );
}
