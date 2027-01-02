/** A half-finished drawing on a sheet, with the pencil still on it. */
export const DrawingPicture = () => (
  <svg viewBox="0 0 540 440">
    <g transform="rotate(-2 270 220)">
      <rect x="26" y="34" width="488" height="372" rx="10" fill="#b9c0c3" />
      <rect x="20" y="24" width="488" height="372" rx="10" fill="#fff" stroke="#1c1e20" strokeWidth="3" />
      <g fill="none" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
        <path d="M418 92a34 34 0 1 1-2-3M384 36v10M437 55l-8 9M468 104h-12M330 52l9 9M440 152l-9-9" stroke="#f0a929" />
        <path d="M244 82c-3 66-2 132 0 196" stroke="#8c5a35" />
        <path d="M232 92c-40 58-76 106-112 158 38 5 74 5 112 2 2-54 1-106 0-160z" stroke="#d6493c" />
        <path d="M150 232l66-98M184 236l34-48" stroke="#d6493c" strokeWidth="8" opacity=".55" />
        <path d="M260 120c30 40 56 84 84 128-28 5-56 5-83 3-1-44-2-88-1-131z" stroke="#2f6fd0" />
        <path d="M92 284c96 7 200 7 302-2-14 38-38 56-70 60-54 5-108 5-160-1-34-5-58-25-72-57z" stroke="#1c1e20" />
        <path d="M52 352c20-20 38-20 56 0s38 20 56 0 38-20 56 0 38 20 56 0 38-20 56 0" stroke="#2f9ab0" />
      </g>
    </g>
    {/* Its tip is where the waves stop. */}
    <g transform="translate(336 341) rotate(-52)" stroke="#1c1e20" strokeWidth="3" strokeLinejoin="round">
      <path d="M0 0l34-15v30z" fill="#f2d3a7" />
      <path d="M0 0l12-5.3v10.6z" fill="#2f9ab0" />
      <path d="M34-15h164v30H34z" fill="#f0b429" />
      <path d="M34-5h164M34 5h164" fill="none" strokeWidth="2" />
      <path d="M198-15h14v30h-14z" fill="#c9ced0" />
      <path d="M212-15h14a8 8 0 0 1 8 8V7a8 8 0 0 1-8 8h-14z" fill="#e58f8f" />
    </g>
  </svg>
);
