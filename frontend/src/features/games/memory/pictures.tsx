import type { ReactNode } from 'react';

const ray = Array.from({ length: 8 }, (_, i) => i * 45);

/** Drawings by card id, in a square of 100. Any card can get one: those without show just their name. */
export const PICTURES: Record<string, ReactNode> = {
  'red-circle': <circle cx="50" cy="50" r="40" fill="#d63a34" />,
  'blue-square': <rect x="13" y="13" width="74" height="74" fill="#2f6fd0" />,
  'green-triangle': <path d="M50 10 92 86H8Z" fill="#2f8f4e" />,
  'yellow-star': (
    <path d="M50 6 61 39h35L68 60l10 34-28-21-28 21 10-34L4 39h35Z" fill="#f4c22b" stroke="#1d1d1d" strokeWidth="2.5" />
  ),
  'pink-heart': <path d="M50 90C-20 44 24-8 50 26 76-8 120 44 50 90Z" fill="#ee7fab" />,
  'orange-diamond': <path d="M50 5 84 50 50 95 16 50Z" fill="#ee8a2c" />,
  'purple-crescent': <path d="M66 8a43 43 0 1 0 22 62A36 36 0 0 1 66 8Z" fill="#8350b8" />,
  'teal-plus': <path d="M36 8h28v28h28v28H64v28H36V64H8V36h28Z" fill="#1f9a98" />,
  'black-ring': <circle cx="50" cy="50" r="33" fill="none" stroke="#1d1d1d" strokeWidth="16" />,
  'blue-wave': (
    <path
      d="M6 50c11-34 22-34 33 0s22 34 33 0c7-22 14-28 22-20"
      fill="none"
      stroke="#2f6fd0"
      strokeWidth="12"
      strokeLinecap="round"
    />
  ),
  'orange-zigzag': (
    <path
      d="M6 68 24 32l17 36 18-36 17 36 18-36"
      fill="none"
      stroke="#d9741a"
      strokeWidth="11"
      strokeLinejoin="round"
    />
  ),
  'green-spiral': (
    <path
      d="M50 52c4-6 12 0 9 8-5 12-24 9-27-5-4-20 18-32 35-23 23 12 21 45-3 55-14 6-30 3-41-7"
      fill="none"
      stroke="#2f8f4e"
      strokeWidth="8"
      strokeLinecap="round"
    />
  ),
  'purple-hexagon': <path d="M28 12h44l22 38-22 38H28L6 50Z" fill="#8350b8" />,
  'pink-flower': (
    <>
      {[0, 72, 144, 216, 288].map((turn) => (
        <circle key={turn} cx="50" cy="26" r="19" fill="#ee7fab" transform={`rotate(${turn} 50 50)`} />
      ))}
      <circle cx="50" cy="50" r="13" fill="#f4c22b" />
    </>
  ),
  'white-cloud': (
    <path d="M26 78a19 19 0 0 1-2-38 27 27 0 0 1 52-4 21 21 0 0 1 0 42Z" fill="#fff" stroke="#1d1d1d" strokeWidth="4" />
  ),
  'blue-raindrop': <path d="M50 6c18 28 28 40 28 56a28 28 0 0 1-56 0C22 46 32 34 50 6Z" fill="#2f6fd0" />,
  'black-checks': (
    <>
      <rect x="12" y="12" width="76" height="76" fill="#fff" stroke="#1d1d1d" strokeWidth="3" />
      <path d="M12 12h19v76h19V12h19v76h19V69H12V50h76V31H12Z" fill="#1d1d1d" fillRule="evenodd" />
    </>
  ),
  'red-stripes': <path d="M8 14h84v16H8Zm0 28h84v16H8Zm0 28h84v16H8Z" fill="#d63a34" />,
  'yellow-dots': (
    <g fill="#f4c22b" stroke="#1d1d1d" strokeWidth="2.5">
      {[20, 50, 80].flatMap((y) => [20, 50, 80].map((x) => <circle key={`${x} ${y}`} cx={x} cy={y} r="10" />))}
    </g>
  ),
  'brown-arch': <path d="M10 88V50a40 40 0 0 1 80 0v38H66V50a16 16 0 0 0-32 0v38Z" fill="#8a5a34" />,
  'teal-infinity': (
    <path
      d="M50 50C39 34 32 31 26 31a19 19 0 0 0 0 38c6 0 13-3 24-19s18-19 24-19a19 19 0 0 1 0 38c-6 0-13-3-24-19Z"
      fill="none"
      stroke="#1f9a98"
      strokeWidth="10"
    />
  ),
  'green-hourglass': <path d="M18 8h64L56 50l26 42H18l26-42Z" fill="#2f8f4e" />,
  'orange-sun': (
    <g fill="#ee8a2c">
      <circle cx="50" cy="50" r="22" />
      {ray.map((turn) => (
        <rect key={turn} x="46" y="5" width="8" height="17" rx="4" transform={`rotate(${turn} 50 50)`} />
      ))}
    </g>
  ),
  'grey-cube': (
    <>
      <path d="M50 8 88 29 50 50 12 29Z" fill="#c3c7cc" />
      <path d="M12 29 50 50v43L12 72Z" fill="#8b9199" />
      <path d="M88 29 50 50v43l38-21Z" fill="#5f656d" />
    </>
  ),
};
