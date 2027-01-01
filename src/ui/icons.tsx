/** Plain line icons, drawn for this game. Every one sits beside or inside a labelled control. */
const PATHS = {
  calendar: 'M4 6.5h16v13H4z M4 10.5h16 M8 4v4 M16 4v4',
  chart: 'M4 20h16 M7 20v-7 M12 20V5 M17 20v-10',
  soundOn: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z M15 9q2 3 0 6 M17.8 6.5q4 5.5 0 11',
  soundOff: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z M15.5 9.5l5 5 M20.5 9.5l-5 5',
  settings: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 4.8a2.2 2.2 0 1 0 .01 0 M9 14.8a2.2 2.2 0 1 0 .01 0',
  help: 'M12 3.5a8.5 8.5 0 1 0 .01 0 M9.6 9.6q.2-2.3 2.5-2.3 2.4 0 2.4 2.1c0 1.8-2.5 2-2.5 4 M12 16.400v.3',
  about: 'M12 3.5a8.5 8.5 0 1 0 .01 0 M12 11v5.5 M12 7.600v.3',
  pause: 'M8.5 5.500v13 M15.5 5.500v13',
  play: 'M8 5.500v13l10.5-6.500z',
  fullscreen: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  exitFullscreen: 'M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5',
  zoomIn: 'M10.5 4a6.5 6.5 0 1 0 .01 0 M15.3 15.300L20 20 M10.5 7.700v5.6 M7.7 10.500h5.6',
  fit: 'M4 7V5h3 M17 5h3v2 M20 17v2h-3 M7 19H4v-2 M8 9h8v6H8z',
  plus: 'M12 5v14 M5 12h14',
  restart: 'M5.5 12a6.5 6.5 0 1 0 2.2-4.9 M8.5 3.500L7.3 7.400l4 .9',
  undo: 'M9 5L4.5 9.5 9 14 M4.5 9.500H14a5 5 0 0 1 0 10h-3',
  hint: 'M9 16.500c0-2.2-3-3.4-3-7a6 6 0 0 1 12 0c0 3.6-3 4.8-3 7z M9.8 20h4.4',
  shuffle: 'M4 7h3.500l9 10H20 M4 17h3.500l2.6-2.9 M13.8 10L16.5 7H20 M17.5 4.500L20 7l-2.5 2.5 M17.5 14.500L20 17l-2.5 2.5',
  highlight: 'M5 7.500h6v9H5z M14.5 7.500h1 M18 7.500h1v1.5 M19 12v1.5 M19 16.500h-1.5 M14.5 16.500H13V15 M13 12v-1.5',
  menu: 'M4 7h16 M4 12h16 M4 17h16',
  close: 'M6 6l12 12 M18 6L6 18',
  left: 'M14.5 5.500L8 12l6.5 6.5',
  right: 'M9.5 5.500L16 12l-6.5 6.5',
  check: 'M5 12.500l4.5 4.500L19 7',
  download: 'M12 4v11 M7.5 11l4.5 4.5 4.5-4.5 M5 20h14',
  upload: 'M12 15.500v-11 M7.5 9L12 4.5 16.5 9 M5 20h14',
  table: 'M4 6h16v12H4z M12 6v12',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The gold lotus beside the title and on the app icon. */
export function Lotus() {
  return (
    <svg className="lotus" viewBox="0 0 48 34" aria-hidden="true" focusable="false">
      <g stroke="#7d5d1c" strokeWidth="1" strokeLinejoin="round">
        <path fill="#b98f3f" d="M24 31C13 31 5 26 1.5 17.5 10 17 18 21 24 31ZM24 31c11 0 19-5 22.5-13.500C38 17 30 21 24 31Z" />
        <path fill="#d4af61" d="M24 31C14 27 8.5 19 9.5 8.5 18 12 23.5 20 24 31ZM24 31c10-4 15.5-12 14.5-22.500C30 12 24.5 20 24 31Z" />
        <path fill="#ecd08c" d="M24 31c-7.5-8-7.5-20 0-29 7.5 9 7.5 21 0 29Z" />
      </g>
    </svg>
  );
}
