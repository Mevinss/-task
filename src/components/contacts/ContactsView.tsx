import React, { useState } from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { Plus, Gift, Phone, Calendar as CalendarIcon, Trash2, User } from 'lucide-react';

export const ContactsView: React.FC = () => {
  const { contacts, addContact, deleteContact, addTask } = usePlanner();

  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [birthday, setBirthday] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addContact({ name, birthday, phone, note });
    setName('');
    setBirthday('');
    setPhone('');
    setNote('');
    setIsAdding(false);
  };

  const handleCreateBirthdayTask = (contactName: string) => {
    addTask({
      title: `Поздравить с днем рождения: ${contactName}`,
      type: 'quick',
      date: new Date().toISOString().split('T')[0],
      startTime: null,
      endTime: null,
      reminderAt: `${new Date().toISOString().split('T')[0]} 10:00`,
      repeatRule: 'none',
      goalId: null,
      note: 'Напомнить о Дне Рождения контактов.',
      status: 'todo',
      source: 'native',
    });
  };

  return (
    <div className="flex-1 flex flex-col bg-[#f8f9fa] dark:bg-[#191c1d] overflow-y-auto p-8 select-none space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-bold text-2xl text-[#191c1d] dark:text-[#f0f1f2]">
            Контакты и Дни Рождения
          </h2>
          <p className="text-sm text-[#747687]">
            Дни рождения из этого списка автоматически выводится фоновой полосой в сетке календаря
          </p>
        </div>
        <button
          onClick={() => setIsAdding(!isAdding)}
          className="px-4 py-2 bg-[#1a3fe6] text-white rounded-full text-xs font-semibold hover:opacity-90 flex items-center gap-1.5 shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Добавить контакт</span>
        </button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleAdd}
          className="p-5 bg-white dark:bg-[#2e3132] rounded-2xl border border-[#1a3fe6] space-y-3 max-w-lg"
        >
          <input
            type="text"
            required
            placeholder="Имя и фамилия"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full bg-[#f8f9fa] dark:bg-[#191c1d] px-3 py-2 text-xs rounded-lg border border-[#c4c5d9]/60"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="День рождения (ММ-ДД или ГГГГ-ММ-ДД)"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className="w-full bg-[#f8f9fa] dark:bg-[#191c1d] px-3 py-2 text-xs rounded-lg border border-[#c4c5d9]/60"
            />
            <input
              type="text"
              placeholder="Телефон"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-[#f8f9fa] dark:bg-[#191c1d] px-3 py-2 text-xs rounded-lg border border-[#c4c5d9]/60"
            />
          </div>
          <input
            type="text"
            placeholder="Заметка"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full bg-[#f8f9fa] dark:bg-[#191c1d] px-3 py-2 text-xs rounded-lg border border-[#c4c5d9]/60"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1 text-xs text-[#747687]"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-[#1a3fe6] text-white text-xs font-semibold rounded-lg"
            >
              Сохранить
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {contacts.map((contact) => (
          <div
            key={contact.id}
            className="bg-white dark:bg-[#2e3132] p-5 rounded-2xl border border-[#e1e3e4] dark:border-[#444656]/50 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#3e5cff]/10 text-[#1a3fe6] dark:text-[#bbc3ff] flex items-center justify-center font-bold">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-[#191c1d] dark:text-[#f0f1f2]">
                    {contact.name}
                  </h3>
                  {contact.phone && (
                    <span className="text-xs text-[#747687] flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {contact.phone}
                    </span>
                  )}
                </div>
              </div>

              <button
                onClick={() => deleteContact(contact.id)}
                className="text-[#747687] hover:text-rose-500 p-1"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {contact.birthday && (
              <div className="flex items-center justify-between text-xs bg-pink-50 dark:bg-pink-900/30 p-2 rounded-lg text-pink-800 dark:text-pink-200">
                <span className="flex items-center gap-1.5 font-medium">
                  <Gift className="w-3.5 h-3.5" />
                  ДР: {contact.birthday}
                </span>

                <button
                  onClick={() => handleCreateBirthdayTask(contact.name)}
                  className="text-[10px] bg-pink-600 text-white px-2 py-0.5 rounded hover:bg-pink-700"
                >
                  + Напоминание
                </button>
              </div>
            )}

            {contact.note && (
              <p className="text-xs text-[#747687] italic">{contact.note}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
