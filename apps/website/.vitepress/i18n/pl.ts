import { SEARCH_TEXT } from './search.ts';
import type { SiteLocale } from './types.ts';

const locale: SiteLocale = {
  label: 'Polski',
  lang: 'pl',
  description:
    'Aplikacja desktopowa dla drzew genealogicznych. Twoje drzewo żyje w zwykłym folderze na dysku, działa całkowicie offline i jest prowadzone przez agentów AI — przez wbudowany czat lub dowolnego klienta MCP/ACP.',
  footer: 'Nazwa pochodzi od praindoeuropejskiego <em>*dóru</em> — „drzewo”.',
  nav: {
    docs: 'Dokumentacja',
    releases: 'Informacje o wydaniu',
  },
  sidebar: {
    intro: 'Wprowadzenie',
    getStarted: 'Pierwsze kroki',
    installation: 'Instalacja i aktualizacje',
    quickStart: 'Szybki start',
    appWindow: 'Okno aplikacji',
    projects: 'Projekty, okna i linki',
    guide: 'Korzystanie z Dóru',
    tree: 'Płótno drzewa genealogicznego',
    people: 'Osoby',
    families: 'Rodziny',
    eventsDates: 'Wydarzenia, fakty i daty',
    places: 'Miejsca, adresy i kontakty',
    sources: 'Źródła, cytowania i repozytoria',
    tasks: 'Zadania',
    media: 'Media',
    themes: 'Motywy',
    settings: 'Ustawienia',
    aiAgents: 'AI i agenci',
    aiChat: 'Czat AI',
    aiProviders: 'Dostawcy AI i modele',
    mcp: 'Serwer MCP i zewnętrzni agenci',
    reference: 'Referencje',
    configuration: 'Pliki konfiguracyjne',
    shortcuts: 'Skróty klawiszowe',
    dataBackups: 'Dane, prywatność i kopie zapasowe',
    troubleshooting: 'Rozwiązywanie problemów',
  },
  ui: {
    outline: 'Na tej stronie',
    prev: 'Poprzednia strona',
    next: 'Następna strona',
    returnToTop: 'Wróć na górę',
    skipToContent: 'Przejdź do treści',
    menu: 'Menu',
    appearance: 'Wygląd',
    lightTheme: 'Przełącz na jasny motyw',
    darkTheme: 'Przełącz na ciemny motyw',
    langMenu: 'Zmień język',
    mainNavigation: 'Nawigacja główna',
    mobileMenu: 'Menu',
    moreOptions: 'Więcej opcji',
  },
  notFound: {
    title: 'NIE ZNALEZIONO STRONY',
    quote: 'Ale jeśli nie zmienisz kierunku i będziesz szukać dalej, możesz trafić tam, dokąd zmierzasz.',
    linkLabel: 'przejdź do strony głównej',
    linkText: 'Wróć do strony głównej',
  },
  search: SEARCH_TEXT['pl'],
  markdown: {
    codeCopyButton: {
      tooltipText: 'Kopiuj kod',
      copiedText: 'Skopiowano',
    },
  },
};

export default locale;
