import { SEARCH_TEXT } from './search.ts';
import type { SiteLocale } from './types.ts';

const locale: SiteLocale = {
  label: 'Magyar',
  lang: 'hu',
  description:
    'Asztali alkalmazás családfákhoz. Családfája egy közönséges mappában él a lemezén, teljesen offline működik, és MI-ügynökök vezérlik — a beépített chaten vagy bármely MCP/ACP-kliensen keresztül.',
  footer: 'A név a protoindoeurópai <em>*dóru</em> szóból ered — „fa“.',
  nav: {
    docs: 'Dokumentáció',
    releases: 'Kiadási megjegyzések',
  },
  sidebar: {
    intro: 'Bevezetés',
    getStarted: 'Kezdés',
    installation: 'Telepítés és frissítések',
    quickStart: 'Gyors kezdés',
    appWindow: 'Az alkalmazás ablaka',
    projects: 'Projektek, ablakok és hivatkozások',
    guide: 'A Dóru használata',
    tree: 'A családfa vászna',
    people: 'Személyek',
    families: 'Családok',
    eventsDates: 'Események, tények és dátumok',
    places: 'Helyek, címek és elérhetőségek',
    sources: 'Források, hivatkozások és levéltárak',
    tasks: 'Feladatok',
    media: 'Média',
    themes: 'Témák',
    settings: 'Beállítások',
    aiAgents: 'MI és ügynökök',
    aiChat: 'MI-csevegés',
    aiProviders: 'MI-szolgáltatók és modellek',
    mcp: 'MCP-kiszolgáló és külső ügynökök',
    reference: 'Referencia',
    configuration: 'Konfigurációs fájlok',
    shortcuts: 'Billentyűparancsok',
    dataBackups: 'Adatok, adatvédelem és biztonsági mentések',
    troubleshooting: 'Hibaelhárítás',
  },
  ui: {
    outline: 'Ezen az oldalon',
    prev: 'Előző oldal',
    next: 'Következő oldal',
    returnToTop: 'Vissza a tetejére',
    skipToContent: 'Ugrás a tartalomra',
    menu: 'Menü',
    appearance: 'Megjelenés',
    lightTheme: 'Váltás világos témára',
    darkTheme: 'Váltás sötét témára',
    langMenu: 'Nyelv módosítása',
    mainNavigation: 'Fő navigáció',
    mobileMenu: 'Menü',
    moreOptions: 'További lehetőségek',
  },
  notFound: {
    title: 'AZ OLDAL NEM TALÁLHATÓ',
    quote: 'De ha nem változtatsz az irányon, és tovább keresel, oda érkezhetsz, ahová tartasz.',
    linkLabel: 'ugrás a kezdőlapra',
    linkText: 'Vissza a kezdőlapra',
  },
  search: SEARCH_TEXT['hu'],
  markdown: {
    codeCopyButton: {
      tooltipText: 'Kód másolása',
      copiedText: 'Másolva',
    },
  },
};

export default locale;
