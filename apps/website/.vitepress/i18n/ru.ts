import { SEARCH_TEXT } from './search.ts';
import type { SiteLocale } from './types.ts';

const locale: SiteLocale = {
  label: 'Русский',
  lang: 'ru',
  description:
    'Настольное приложение для семейного древа. Ваше древо живёт в обычной папке на диске, работает полностью офлайн и управляется ИИ-агентами — через встроенный чат или любой MCP/ACP-клиент.',
  footer: 'Название происходит от праиндоевропейского <em>*dóru</em> — «дерево».',
  nav: {
    docs: 'Документация',
    releases: 'Примечания к выпускам',
  },
  sidebar: {
    intro: 'Введение',
    getStarted: 'Начало работы',
    installation: 'Установка и обновления',
    quickStart: 'Быстрый старт',
    appWindow: 'Окно приложения',
    projects: 'Проекты, окна и ссылки',
    guide: 'Использование Dóru',
    tree: 'Холст семейного древа',
    people: 'Персоны',
    families: 'Семьи',
    eventsDates: 'События, факты и даты',
    places: 'Места, адреса и контакты',
    sources: 'Источники, цитаты и репозитории',
    tasks: 'Задачи',
    media: 'Медиа',
    themes: 'Темы',
    settings: 'Настройки',
    aiAgents: 'ИИ и агенты',
    aiChat: 'Чат с ИИ',
    aiProviders: 'ИИ-провайдеры и модели',
    mcp: 'MCP-сервер и внешние агенты',
    reference: 'Справочник',
    configuration: 'Файлы конфигурации',
    shortcuts: 'Горячие клавиши',
    dataBackups: 'Данные, приватность и резервные копии',
    troubleshooting: 'Решение проблем',
  },
  ui: {
    outline: 'На этой странице',
    prev: 'Назад',
    next: 'Далее',
    returnToTop: 'Наверх',
    skipToContent: 'Перейти к содержимому',
    menu: 'Меню',
    appearance: 'Оформление',
    lightTheme: 'Переключить на светлую тему',
    darkTheme: 'Переключить на тёмную тему',
    langMenu: 'Сменить язык',
    mainNavigation: 'Основная навигация',
    mobileMenu: 'Меню',
    moreOptions: 'Ещё',
  },
  notFound: {
    title: 'СТРАНИЦА НЕ НАЙДЕНА',
    quote: 'Но если вы не измените направление и будете продолжать искать, вы можете оказаться там, куда направлялись.',
    linkLabel: 'перейти на главную',
    linkText: 'На главную',
  },
  search: SEARCH_TEXT['ru'],
  markdown: {
    codeCopyButton: {
      tooltipText: 'Копировать код',
      copiedText: 'Скопировано',
    },
  },
};

export default locale;
