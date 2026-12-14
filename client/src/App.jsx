import { useCallback, useEffect, useRef, useState } from 'react';
import { FileText, LogOut } from 'lucide-react';
import { apiRequest, getStoredToken, setStoredToken } from './api/client.js';
import AuthView from './components/AuthView.jsx';
import NoteList from './components/NoteList.jsx';
import NoteEditor from './components/NoteEditor.jsx';

const EMPTY_DRAFT = {
  title: '',
  content: '',
  tag: 'general',
  pinned: false,
};

export default function App() {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(() => Boolean(getStoredToken()));
  const [authBanner, setAuthBanner] = useState('');

  const [notes, setNotes] = useState([]);
  const [counts, setCounts] = useState({ total: 0, pinned: 0 });
  const [tags, setTags] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('all');
  const [activeTag, setActiveTag] = useState('all');

  const [selectedId, setSelectedId] = useState(null);
  const [isNewDraft, setIsNewDraft] = useState(true);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [updatedAt, setUpdatedAt] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [editorError, setEditorError] = useState('');
  const [mobileShowEditor, setMobileShowEditor] = useState(false);

  const searchInputRef = useRef(null);
  const titleInputRef = useRef(null);
  const editVersionRef = useRef(0);
  const activeNoteIdRef = useRef(null);

  const handleUnauthorized = useCallback(() => {
    setStoredToken('');
    setToken('');
    setUser(null);
    setNotes([]);
    setAuthBanner('Your session expired. Sign in again to continue.');
  }, []);

  // Verify existing JWT on mount
  useEffect(() => {
    if (!token) {
      setAuthChecking(false);
      return;
    }

    let cancelled = false;
    setAuthChecking(true);

    apiRequest('/api/auth/me', { token, onUnauthorized: handleUnauthorized })
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
          setAuthBanner('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStoredToken('');
          setToken('');
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, handleUnauthorized]);

  const fetchNotes = useCallback(
    async ({ selectFirstIfEmpty = false } = {}) => {
      if (!token) return;
      setNotesLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('q', search.trim());
        if (filterMode === 'pinned') params.set('pinned', 'true');
        if (activeTag !== 'all') params.set('tag', activeTag);

        const query = params.toString();
        const data = await apiRequest(`/api/notes${query ? `?${query}` : ''}`, {
          token,
          onUnauthorized: handleUnauthorized,
        });

        setNotes(data.notes || []);
        setCounts(data.counts || { total: 0, pinned: 0 });
        setTags(data.tags || []);

        if (selectFirstIfEmpty && (data.notes || []).length > 0) {
          const first = data.notes[0];
          activeNoteIdRef.current = first.id;
          setSelectedId(first.id);
          setIsNewDraft(false);
          setDraft({
            title: first.title,
            content: first.content,
            tag: first.tag || 'general',
            pinned: Boolean(first.pinned),
          });
          setUpdatedAt(first.updatedAt);
          setIsDirty(false);
          setSaveStatus('saved');
        }
      } catch (err) {
        setEditorError(err.message || 'Could not load notes.');
      } finally {
        setNotesLoading(false);
      }
    },
    [token, search, filterMode, activeTag, handleUnauthorized]
  );

  // Load notes whenever authenticated user or filters change
  const initialLoadRef = useRef(true);
  useEffect(() => {
    if (!user || !token) {
      initialLoadRef.current = true;
      return;
    }

    const timer = setTimeout(
      () => {
        const selectFirst = initialLoadRef.current;
        initialLoadRef.current = false;
        fetchNotes({ selectFirstIfEmpty: selectFirst });
      },
      search ? 180 : 0
    );

    return () => clearTimeout(timer);
  }, [user, token, search, filterMode, activeTag, fetchNotes]);

  // Global "/" shortcut to focus search
  useEffect(() => {
    function onKeyDown(e) {
      if (
        e.key === '/' &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const persistDraft = useCallback(
    async (targetId, snapshotDraft, versionAtStart) => {
      if (!token) return null;
      if (!snapshotDraft.title.trim() && !snapshotDraft.content.trim()) {
        return null;
      }

      setSaveStatus('saving');
      setEditorError('');

      try {
        const payload = {
          title: snapshotDraft.title,
          content: snapshotDraft.content,
          tag: snapshotDraft.tag || 'general',
          pinned: Boolean(snapshotDraft.pinned),
        };

        const result = targetId
          ? await apiRequest(`/api/notes/${targetId}`, {
              method: 'PATCH',
              body: payload,
              token,
              onUnauthorized: handleUnauthorized,
            })
          : await apiRequest('/api/notes', {
              method: 'POST',
              body: payload,
              token,
              onUnauthorized: handleUnauthorized,
            });

        const saved = result.note;

        // Only update active editor metadata if user is still on the same note
        if (activeNoteIdRef.current === targetId) {
          activeNoteIdRef.current = saved.id;
          setSelectedId(saved.id);
          setIsNewDraft(false);
          setUpdatedAt(saved.updatedAt);

          if (editVersionRef.current === versionAtStart) {
            setIsDirty(false);
            setSaveStatus('saved');
          }
        }

        // Refresh list counts & order cleanly
        fetchNotes({ selectFirstIfEmpty: false });
        return saved;
      } catch (err) {
        setSaveStatus('idle');
        setEditorError(err.message || 'Could not save note.');
        return null;
      }
    },
    [token, handleUnauthorized, fetchNotes]
  );

  // Auto-save debounce after typing pauses
  useEffect(() => {
    if (!user || !isDirty) return;
    if (!draft.title.trim() && !draft.content.trim()) return;

    const version = editVersionRef.current;
    const targetId = selectedId;
    const snapshot = { ...draft };

    const timer = setTimeout(() => {
      persistDraft(targetId, snapshot, version);
    }, 800);

    return () => clearTimeout(timer);
  }, [user, isDirty, draft, selectedId, persistDraft]);

  function handleAuthenticated(nextToken, nextUser) {
    setStoredToken(nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setAuthBanner('');
    setSelectedId(null);
    activeNoteIdRef.current = null;
    setIsNewDraft(true);
    setDraft(EMPTY_DRAFT);
    setIsDirty(false);
    setSaveStatus('idle');
    setEditorError('');
  }

  function handleSignOut() {
    setStoredToken('');
    setToken('');
    setUser(null);
    setNotes([]);
    setCounts({ total: 0, pinned: 0 });
    setTags([]);
    setSelectedId(null);
    activeNoteIdRef.current = null;
    setIsNewDraft(true);
    setDraft(EMPTY_DRAFT);
    setIsDirty(false);
    setAuthBanner('');
  }

  function handleFieldChange(field, value) {
    editVersionRef.current += 1;
    setDraft((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
    setEditorError('');
  }

  async function handleTogglePin() {
    const nextPinned = !draft.pinned;
    const nextDraft = { ...draft, pinned: nextPinned };
    editVersionRef.current += 1;
    const version = editVersionRef.current;
    setDraft(nextDraft);
    setIsDirty(true);

    if (selectedId || nextDraft.title.trim() || nextDraft.content.trim()) {
      await persistDraft(selectedId, nextDraft, version);
    }
  }

  async function handleManualSave() {
    if (!draft.title.trim() && !draft.content.trim()) {
      setEditorError('Write a title or message before saving.');
      return;
    }
    const version = editVersionRef.current;
    await persistDraft(selectedId, draft, version);
  }

  async function handleSelectNote(note) {
    if (!isNewDraft && selectedId === note.id) {
      setMobileShowEditor(true);
      return;
    }

    if (isDirty && (draft.title.trim() || draft.content.trim())) {
      await persistDraft(selectedId, draft, editVersionRef.current);
    }

    editVersionRef.current += 1;
    activeNoteIdRef.current = note.id;
    setSelectedId(note.id);
    setIsNewDraft(false);
    setDraft({
      title: note.title || '',
      content: note.content || '',
      tag: note.tag || 'general',
      pinned: Boolean(note.pinned),
    });
    setUpdatedAt(note.updatedAt);
    setIsDirty(false);
    setSaveStatus('saved');
    setEditorError('');
    setMobileShowEditor(true);
  }

  async function handleNewNote() {
    if (isDirty && (draft.title.trim() || draft.content.trim())) {
      await persistDraft(selectedId, draft, editVersionRef.current);
    }

    editVersionRef.current += 1;
    activeNoteIdRef.current = null;
    setSelectedId(null);
    setIsNewDraft(true);
    setDraft({
      ...EMPTY_DRAFT,
      tag: activeTag !== 'all' ? activeTag : 'general',
    });
    setUpdatedAt('');
    setIsDirty(false);
    setSaveStatus('idle');
    setEditorError('');
    setMobileShowEditor(true);

    requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });
  }

  async function handleDeleteNote(id) {
    try {
      await apiRequest(`/api/notes/${id}`, {
        method: 'DELETE',
        token,
        onUnauthorized: handleUnauthorized,
      });

      const remaining = notes.filter((n) => n.id !== id);
      setNotes(remaining);

      if (remaining.length > 0) {
        const next = remaining[0];
        editVersionRef.current += 1;
        activeNoteIdRef.current = next.id;
        setSelectedId(next.id);
        setIsNewDraft(false);
        setDraft({
          title: next.title || '',
          content: next.content || '',
          tag: next.tag || 'general',
          pinned: Boolean(next.pinned),
        });
        setUpdatedAt(next.updatedAt);
        setIsDirty(false);
        setSaveStatus('saved');
      } else {
        editVersionRef.current += 1;
        activeNoteIdRef.current = null;
        setSelectedId(null);
        setIsNewDraft(true);
        setDraft(EMPTY_DRAFT);
        setUpdatedAt('');
        setIsDirty(false);
        setSaveStatus('idle');
      }

      fetchNotes({ selectFirstIfEmpty: false });
    } catch (err) {
      setEditorError(err.message || 'Could not delete note.');
    }
  }

  function handleResetFilters() {
    setSearch('');
    setFilterMode('all');
    setActiveTag('all');
  }

  if (authChecking) {
    return (
      <main className="auth-shell">
        <div className="auth-card auth-loading">
          <div className="skeleton-line wide" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      </main>
    );
  }

  if (!user) {
    return <AuthView onAuthenticated={handleAuthenticated} bannerMessage={authBanner} />;
  }

  return (
    <div className={mobileShowEditor ? 'app-shell mobile-editor-open' : 'app-shell'}>
      <header className="topbar">
        <div className="topbar-brand">
          <span className="brand-mark small" aria-hidden="true">
            <FileText size={17} strokeWidth={1.75} />
          </span>
          <span className="topbar-title">Notes</span>
        </div>

        <div className="topbar-user">
          <span className="user-email" title={user.email}>
            {user.email}
          </span>
          <button type="button" className="btn btn-ghost" onClick={handleSignOut}>
            <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <NoteList
          notes={notes}
          selectedId={selectedId}
          isNewDraft={isNewDraft}
          loading={notesLoading}
          search={search}
          onSearchChange={setSearch}
          searchInputRef={searchInputRef}
          filterMode={filterMode}
          onFilterModeChange={setFilterMode}
          activeTag={activeTag}
          onActiveTagChange={setActiveTag}
          tags={tags}
          counts={counts}
          onSelectNote={handleSelectNote}
          onNewNote={handleNewNote}
          onResetFilters={handleResetFilters}
        />

        <NoteEditor
          noteId={selectedId}
          draft={draft}
          updatedAt={updatedAt}
          isDirty={isDirty}
          saveStatus={saveStatus}
          errorMessage={editorError}
          onChangeField={handleFieldChange}
          onTogglePin={handleTogglePin}
          onSave={handleManualSave}
          onDelete={handleDeleteNote}
          onBackMobile={() => setMobileShowEditor(false)}
          titleInputRef={titleInputRef}
        />
      </main>
    </div>
  );
}
