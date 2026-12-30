import React, { useState } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { Plus, Search, Pin, Trash2, FileText } from 'lucide-react';

export const NotesView: React.FC = () => {
  const { notes, addNote, updateNote, deleteNote } = usePlanner();

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    notes.length > 0 ? notes[0].id : null
  );
  const [searchQuery, setSearchQuery] = useState('');

  const selectedNote = notes.find((n) => n.id === selectedNoteId);

  const filteredNotes = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleCreateNewNote = () => {
    addNote({
      title: 'Новая заметка',
      content: '',
      pinned: false,
    });
    if (notes.length > 0) {
      setSelectedNoteId(notes[0].id);
    }
  };

  return (
    <div className="flex-col md:flex-row flex-1 flex bg-mist dark:bg-page overflow-hidden select-none">
      {/* Left Column: Notes List */}
      <div className="w-full md:w-80 max-h-[40%] md:max-h-none shrink-0 border-b md:border-b-0 md:border-r border-line bg-page flex flex-col md:h-full">
        <div className="p-4 border-b border-line dark:border-line space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-base text-ink dark:text-ink">
              Заметки
            </h3>
            <button
              onClick={handleCreateNewNote}
              className="p-1.5 bg-blue-600 text-white rounded-lg hover:opacity-90"
              title="Создать заметку"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-mut" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по заметкам..."
              className="w-full bg-mist dark:bg-mist px-3 py-1.5 pl-9 text-xs rounded-lg border-none focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-line/50 dark:divide-line">
          {filteredNotes.map((note) => (
            <div
              key={note.id}
              onClick={() => setSelectedNoteId(note.id)}
              className={`p-4 cursor-pointer transition-colors ${
                selectedNoteId === note.id
                  ? 'bg-blue-600/10 border-l-4 border-brand'
                  : 'hover:bg-mist dark:hover:bg-mist/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-xs text-ink dark:text-ink truncate">
                  {note.title || 'Без названия'}
                </p>
                {note.pinned && <Pin className="w-3 h-3 text-brand" />}
              </div>
              <p className="text-[11px] text-mut truncate mt-1">
                {note.content || 'Пустая заметка'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Column: Active Note Editor */}
      <div className="flex-1 min-h-0 min-w-0 flex flex-col md:h-full bg-page p-5 md:p-8">
        {selectedNote ? (
          <div className="flex-1 flex flex-col space-y-4 max-w-3xl mx-auto w-full">
            <div className="flex items-center justify-between border-b border-line dark:border-line pb-4">
              <input
                type="text"
                value={selectedNote.title}
                onChange={(e) => updateNote(selectedNote.id, selectedNote.content, e.target.value)}
                placeholder="Заголовок заметки"
                className="font-bold text-2xl text-ink dark:text-ink bg-transparent border-none focus:outline-none w-full"
              />
              <button
                onClick={() => {
                  deleteNote(selectedNote.id);
                  setSelectedNoteId(null);
                }}
                className="p-2 text-mut hover:text-rose-500 rounded-lg"
                title="Удалить заметку"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>

            <textarea
              value={selectedNote.content}
              onChange={(e) => updateNote(selectedNote.id, e.target.value)}
              placeholder="Введите текст заметки в свободном формате..."
              className="flex-1 w-full bg-transparent text-sm text-ink dark:text-ink focus:outline-none resize-none leading-relaxed font-sans"
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-mut text-xs space-y-2">
            <FileText className="w-10 h-10 opacity-30" />
            <p>Выберите или создайте заметку</p>
          </div>
        )}
      </div>
    </div>
  );
};
