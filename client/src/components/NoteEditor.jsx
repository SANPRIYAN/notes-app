import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Loader2, Pin, Save, Tag, Trash2 } from 'lucide-react';

const SUGGESTED_TAGS = ['general', 'work', 'study', 'ideas', 'personal'];

function formatTimestamp(isoString) {
  if (!isoString) return 'Not saved yet';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function NoteEditor({
  noteId,
  draft,
  updatedAt,
  isDirty,
  saveStatus,
  errorMessage,
  onChangeField,
  onTogglePin,
  onSave,
  onDelete,
  onBackMobile,
  titleInputRef,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setDeleting(false);
  }, [noteId]);

  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSave();
      } else if (e.key === 'Escape' && confirmDelete) {
        setConfirmDelete(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onSave, confirmDelete]);

  async function handleConfirmDelete() {
    if (!noteId || deleting) return;
    setDeleting(true);
    try {
      await onDelete(noteId);
    } finally {
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const trimmedContent = draft.content.trim();
  const wordCount = trimmedContent ? trimmedContent.split(/\s+/).length : 0;
  const charCount = draft.content.length;
  const canSave = Boolean(draft.title.trim() || trimmedContent);

  return (
    <section className="editor-pane" aria-label="Note editor">
      <div className="editor-toolbar">
        <div className="toolbar-left">
          <button
            type="button"
            className="btn btn-ghost mobile-back-btn"
            onClick={onBackMobile}
          >
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Notes</span>
          </button>

          <label className="tag-input-wrap" aria-label="Note tag">
            <Tag size={14} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="text"
              list="note-tag-suggestions"
              value={draft.tag}
              maxLength={32}
              placeholder="general"
              onChange={(e) => onChangeField('tag', e.target.value)}
            />
            <datalist id="note-tag-suggestions">
              {SUGGESTED_TAGS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </label>
        </div>

        <div className="toolbar-right">
          <span className="save-status" aria-live="polite">
            {saveStatus === 'saving' && (
              <>
                <Loader2 size={13} strokeWidth={1.75} className="spin" aria-hidden="true" />
                <span>Saving...</span>
              </>
            )}
            {saveStatus === 'saved' && !isDirty && noteId && (
              <>
                <Check size={13} strokeWidth={2} className="status-ok" aria-hidden="true" />
                <span>Saved</span>
              </>
            )}
            {isDirty && saveStatus !== 'saving' && <span>Unsaved changes</span>}
          </span>

          <button
            type="button"
            className={draft.pinned ? 'btn btn-pin active' : 'btn btn-secondary'}
            aria-pressed={draft.pinned}
            onClick={onTogglePin}
            title={draft.pinned ? 'Unpin note' : 'Pin note'}
          >
            <Pin size={15} strokeWidth={1.75} aria-hidden="true" />
            <span className="hide-xs">{draft.pinned ? 'Pinned' : 'Pin'}</span>
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={onSave}
            disabled={!canSave || (!isDirty && Boolean(noteId)) || saveStatus === 'saving'}
          >
            <Save size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Save</span>
          </button>

          {noteId && !confirmDelete && (
            <button
              type="button"
              className="btn btn-danger-ghost"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete note"
            >
              <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
              <span className="hide-xs">Delete</span>
            </button>
          )}

          {noteId && confirmDelete && (
            <div className="delete-confirm" role="group" aria-label="Confirm deletion">
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Confirm'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="editor-banner-error" role="alert">
          {errorMessage}
        </div>
      )}

      <div className="editor-canvas">
        <div className="editor-document">
          <input
            ref={titleInputRef}
            type="text"
            className="editor-title"
            aria-label="Note title"
            placeholder="Note title"
            maxLength={140}
            value={draft.title}
            onChange={(e) => onChangeField('title', e.target.value)}
          />

          <textarea
            className="editor-body"
            aria-label="Note message"
            placeholder="Write a message, thought, or reminder..."
            maxLength={20000}
            value={draft.content}
            onChange={(e) => onChangeField('content', e.target.value)}
          />
        </div>
      </div>

      <footer className="editor-footer">
        <div className="footer-stats">
          <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
          <span aria-hidden="true">·</span>
          <span>{charCount} chars</span>
        </div>
        <div className="footer-meta">
          <span>{noteId ? `Updated ${formatTimestamp(updatedAt)}` : 'Ctrl+S to save'}</span>
        </div>
      </footer>
    </section>
  );
}
