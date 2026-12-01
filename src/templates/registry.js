import SchedulePoster from './schedule/SchedulePoster';

// Extensible template registry — add new templates (results, standings, mvp, r1-announce) here
export const TEMPLATES = [
  {
    id: 'schedule',
    name: 'Расписание матчей',
    sizeLabel: '1080 × 1350',
    width: 1080,
    height: 1350,
    status: 'ready',
    Component: SchedulePoster,
  },
  {
    id: 'results',
    name: 'Итоговый счёт',
    sizeLabel: '1080 × 1350',
    width: 1080,
    height: 1350,
    status: 'soon',
    Component: null,
  },
  {
    id: 'mvp',
    name: 'MVP матча / тура',
    sizeLabel: '1080 × 1350',
    width: 1080,
    height: 1350,
    status: 'soon',
    Component: null,
  },
  {
    id: 'standings',
    name: 'Турнирная таблица',
    sizeLabel: '1080 × 1350',
    width: 1080,
    height: 1350,
    status: 'soon',
    Component: null,
  },
];
