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
    <div className="flex-1 flex bg-[#f8f9fa] dark:bg-[#191c1d] overflow-hidden select-none">
      {/* Left Column: Notes List */}
      <div className="w-80 border-r border-[#e1e3e4] dark:border-[#2e3132] bg-white dark:bg-[#191c1d] flex flex-col h-full">
        <div className="p-4 border-b border-[#e1e3e4] dark:border-[#2e3132] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-base text-[#191c1d] dark:text-[#f0f1f2]">
              Заметки
            </h3>
            <button
              onClick={handleCreateNewNote}
              className="p-1.5 bg-[#1a3fe6] text-white rounded-lg hover:opacity-90"
              title="Создать заметку"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#747687]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Поиск по заметкам..."
              className="w-full bg-[#f3f4f5] dark:bg-[#2e3132] px-3 py-1.5 pl-9 text-xs rounded-lg border-none focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[#e1e3e4]/50 dark:divide-[#2e3132]">
          {filteredNotes.map((note) => (
            <div
              key={note.id}
              onClick={() => setSelectedNoteId(note.id)}
              className={`p-4 cursor-pointer transition-colors ${
                selectedNoteId === note.id
                  ? 'bg-[#3e5cff]/10 border-l-4 border-[#1a3fe6]'
                  : 'hover:bg-[#f8f9fa] dark:hover:bg-[#2e3132]/50'
              }`}
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-xs text-[#191c1d] dark:text-[#f0f1f2] truncate">
                  {note.title || 'Без названия'}
                </p>
                {note.pinned && <Pin className="w-3 h-3 text-[#1a3fe6]" />}
              </div>
              <p className="text-[11px] text-[#747687] truncate mt-1">
                {note.content || 'Пустая заметка'}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Column: Active Note Editor */}
      <div className="flex-1 flex flex-col h-full bg-white dark:bg-[#191c1d] p-8">
        {selectedNote ? (
          <div className="flex-1 flex flex-col space-y-4 max-w-3xl mx-auto w-full">
            <div className="flex items-center justify-between border-b border-[#e1e3e4] dark:border-[#2e3132] pb-4">
              <input
                type="text"
                value={selectedNote.title}
                onChange={(e) => updateNote(selectedNote.id, selectedNote.content, e.target.value)}
                placeholder="Заголовок заметки"
                className="font-bold text-2xl text-[#191c1d] dark:text-[#f0f1f2] bg-transparent border-none focus:outline-none w-full"
              />
              <button
                onClick={() => {
                  deleteNote(selectedNote.id);
                  setSelectedNoteId(null);
                }}
                className="p-2 text-[#747687] hover:text-rose-500 rounded-lg"
                title="Удалить заметку"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            </div>

            <textarea
              value={selectedNote.content}
              onChange={(e) => updateNote(selectedNote.id, e.target.value)}
              placeholder="Введите текст заметки в свободном формате..."
              className="flex-1 w-full bg-transparent text-sm text-[#191c1d] dark:text-[#f0f1f2] focus:outline-none resize-none leading-relaxed font-sans"
            />
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-[#747687] text-xs space-y-2">
            <FileText className="w-10 h-10 opacity-30" />
            <p>Выберите или создайте заметку</p>
          </div>
        )}
      </div>
    </div>
  );
};
