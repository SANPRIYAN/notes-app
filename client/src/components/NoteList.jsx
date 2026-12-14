import { Pin, Plus, Search, X } from 'lucide-react';

function formatShortDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function getPreview(content) {
  const collapsed = (content || '').replace(/\s+/g, ' ').trim();
  if (!collapsed) return 'No message text yet';
  return collapsed.length > 92 ? `${collapsed.slice(0, 92)}…` : collapsed;
}

export default function NoteList({
  notes,
  selectedId,
  isNewDraft,
  loading,
  search,
  onSearchChange,
  searchInputRef,
  filterMode,
  onFilterModeChange,
  activeTag,
  onActiveTagChange,
  tags,
  counts,
  onSelectNote,
  onNewNote,
  onResetFilters,
}) {
  const hasActiveFilter = Boolean(search.trim()) || filterMode === 'pinned' || activeTag !== 'all';

  return (
    <aside className="sidebar" aria-label="Notes list">
      <div className="sidebar-controls">
        <button type="button" className="btn btn-primary btn-block" onClick={onNewNote}>
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          <span>New note</span>
        </button>

        <div className="search-box">
          <Search size={15} strokeWidth={1.75} className="search-icon" aria-hidden="true" />
          <input
            ref={searchInputRef}
            type="search"
            aria-label="Search notes"
            placeholder="Search notes (press /)"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <X size={14} strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="filter-row" role="group" aria-label="Filter notes">
          <button
            type="button"
            className={filterMode === 'all' ? 'filter-pill active' : 'filter-pill'}
            onClick={() => onFilterModeChange('all')}
          >
            All <span className="pill-count">{counts.total}</span>
          </button>
          <button
            type="button"
            className={filterMode === 'pinned' ? 'filter-pill active' : 'filter-pill'}
            onClick={() => onFilterModeChange('pinned')}
          >
            Pinned <span className="pill-count">{counts.pinned}</span>
          </button>
          {tags.length > 0 && (
            <select
              aria-label="Filter by tag"
              className="tag-select"
              value={activeTag}
              onChange={(e) => onActiveTagChange(e.target.value)}
            >
              <option value="all">All tags</option>
              {tags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="notes-scroll">
        {loading ? (
          <div className="skeleton-list" aria-label="Loading notes">
            <div className="skeleton-item" />
            <div className="skeleton-item" />
            <div className="skeleton-item" />
          </div>
        ) : notes.length === 0 && !isNewDraft ? (
          <div className="empty-state">
            <h2>{hasActiveFilter ? 'No matching notes' : 'No notes yet'}</h2>
            <p>
              {hasActiveFilter
                ? 'Try clearing your search or tag filter to see all saved messages.'
                : 'Capture your first message or reminder and save it straight to MongoDB Atlas.'}
            </p>
            {hasActiveFilter ? (
              <button type="button" className="btn btn-secondary" onClick={onResetFilters}>
                Clear filters
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={onNewNote}>
                <Plus size={15} strokeWidth={2} aria-hidden="true" />
                <span>Write first note</span>
              </button>
            )}
          </div>
        ) : (
          <ul className="note-items">
            {isNewDraft && (
              <li>
                <button type="button" className="note-card active" aria-current="true">
                  <div className="note-card-top">
                    <span className="note-card-title is-placeholder">New unsaved note</span>
                    <span className="note-card-date">Draft</span>
                  </div>
                  <p className="note-card-preview">Ready to write...</p>
                </button>
              </li>
            )}
            {notes.map((note) => {
              const isSelected = !isNewDraft && selectedId === note.id;
              return (
                <li key={note.id}>
                  <button
                    type="button"
                    className={isSelected ? 'note-card active' : 'note-card'}
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => onSelectNote(note)}
                  >
                    <div className="note-card-top">
                      <span className={note.title ? 'note-card-title' : 'note-card-title is-placeholder'}>
                        {note.title || 'Untitled note'}
                      </span>
                      <span className="note-card-meta">
                        {note.pinned && (
                          <Pin size={12} strokeWidth={2} className="pin-badge" aria-label="Pinned" />
                        )}
                        <span className="note-card-date">{formatShortDate(note.updatedAt)}</span>
                      </span>
                    </div>
                    <p className="note-card-preview">{getPreview(note.content)}</p>
                    <div className="note-card-tags">
                      <span className="tag-chip">#{note.tag || 'general'}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
