import React from 'react';
import { usePlanner } from '../../context/PlannerContext';
import { WeekView } from './WeekView';
import { DayView } from './DayView';
import { MonthView } from './MonthView';
import { Task } from '../../types';

interface CalendarViewProps {
  onSelectSlot: (dateStr: string, hourStr: string) => void;
  onEditTask: (task: Task) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({ onSelectSlot, onEditTask }) => {
  const { calendarView, setCalendarView, setCurrentDate } = usePlanner();

  const handleMonthDateSelect = (dateStr: string) => {
    setCurrentDate(new Date(dateStr));
    setCalendarView('day');
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {calendarView === 'week' && (
        <WeekView onSelectSlot={onSelectSlot} onEditTask={onEditTask} />
      )}
      {calendarView === 'day' && (
        <DayView onSelectSlot={onSelectSlot} onEditTask={onEditTask} />
      )}
      {calendarView === 'month' && (
        <MonthView onSelectDate={handleMonthDateSelect} onEditTask={onEditTask} />
      )}
    </div>
  );
};
