import React, { useState } from 'react';
import { PlannerProvider, usePlanner } from './context/PlannerContext';
import { BottomNav, Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { RightPanel } from './components/RightPanel';
import { CalendarView } from './components/calendar/CalendarView';
import { DiaryView } from './components/diary/DiaryView';
import { GoalsHabitsView } from './components/goals/GoalsHabitsView';
import { StatisticsView } from './components/stats/StatisticsView';
import { NotesView } from './components/notes/NotesView';
import { ContactsView } from './components/contacts/ContactsView';
import { SettingsView } from './components/settings/SettingsView';
import { TaskModal } from './components/tasks/TaskModal';
import { QuickAddModal } from './components/tasks/QuickAddModal';
import { TelegramNotificationToast } from './components/notifications/TelegramNotificationToast';
import { FinanceView, UndoToast } from './finance/FinanceView';
import { OperationSheet } from './finance/OperationSheet';
import { FinanceProvider, useFinance } from './finance/store';
import { GoogleProvider } from './google/store';
import { MoodView } from './day/MoodView';
import { TodayView } from './day/TodayView';
import { NewPasswordSheet } from './sync/Account';
import { SyncProvider } from './sync/store';
import { Task, TaskType } from './types';

const PlannerMainLayout: React.FC = () => {
  const { activeScreen } = usePlanner();
  const { draft } = useFinance();

  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);

  const [presetDate, setPresetDate] = useState<string | null>(null);
  const [presetTime, setPresetTime] = useState<string | null>(null);
  const [presetType, setPresetType] = useState<TaskType | undefined>(undefined);

  const handleOpenNewTaskModal = (
    type?: TaskType,
    dateStr?: string,
    timeStr?: string
  ) => {
    setEditingTask(null);
    setPresetType(type || 'calendar');
    setPresetDate(dateStr || null);
    setPresetTime(timeStr || null);
    setIsTaskModalOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  const handleSelectSlot = (dateStr: string, hourStr: string) => {
    handleOpenNewTaskModal('calendar', dateStr, hourStr);
  };

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-page text-ink font-sans">
      {/* 1. Left Fixed Sidebar (228px) */}
      <Sidebar />

      {/* 2. Main Canvas (отступы под боковую и правую панели) */}
      <div
        className={`flex-1 flex flex-col min-w-0 h-full md:ml-[228px] transition-all ${
          activeScreen === 'calendar' ? 'lg:mr-[400px]' : 'mr-0'
        }`}
      >
        {!['finance', 'today', 'mood'].includes(activeScreen) && (
          <Header
            onOpenQuickAdd={() => setIsQuickAddOpen(true)}
            onOpenTaskModal={() => handleOpenNewTaskModal('calendar')}
          />
        )}

        <main className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
          {activeScreen === 'calendar' && (
            <CalendarView
              onSelectSlot={handleSelectSlot}
              onEditTask={handleEditTask}
            />
          )}
          {activeScreen === 'today' && <TodayView onEditTask={handleEditTask} onAddTask={(date) => handleOpenNewTaskModal('calendar', date)} />}
          {activeScreen === 'mood' && <MoodView />}
          {activeScreen === 'finance' && <FinanceView />}
          {activeScreen === 'diary' && <DiaryView />}
          {activeScreen === 'goals' && <GoalsHabitsView />}
          {activeScreen === 'stats' && <StatisticsView />}
          {activeScreen === 'notes' && <NotesView />}
          {activeScreen === 'contacts' && <ContactsView />}
          {activeScreen === 'settings' && <SettingsView />}
        </main>

        <BottomNav />
      </div>

      {/* 3. Right Fixed Panel (400px) on Calendar screen */}
      {activeScreen === 'calendar' && (
        <RightPanel
          onEditTask={handleEditTask}
          onAddNewTask={(type) => handleOpenNewTaskModal(type)}
        />
      )}

      {/* 4. Modals and Notifications */}
      <TaskModal
        task={editingTask}
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        presetDate={presetDate}
        presetTime={presetTime}
        presetType={presetType}
      />

      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
      />

      <TelegramNotificationToast />
      {draft && <OperationSheet draft={draft} />}
      <NewPasswordSheet />
      <UndoToast />
    </div>
  );
};

export default function App() {
  return (
    <PlannerProvider>
      <FinanceProvider>
        <SyncProvider>
          <GoogleProvider>
            <PlannerMainLayout />
          </GoogleProvider>
        </SyncProvider>
      </FinanceProvider>
    </PlannerProvider>
  );
}
