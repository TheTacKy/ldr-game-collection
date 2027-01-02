const [COLUMNS, ROWS, CELL] = [7, 6, 66];
/** What's in each column, from the bottom up: in the colours the game has. */
const PIECES = ['', 'a', 'ba', 'abb', 'bab', 'ba', ''];

const Piece = ({ x, y, who }: { x: number; y: number; who: string }) => (
  <g transform={`translate(${x} ${y})`} fill={who === 'a' ? '#d9573b' : '#f0b429'}>
    <circle r="27" />
    {who === 'b' && <circle r="9.5" fill="none" stroke="#1c1e20" strokeWidth="4" />}
  </g>
);

/** A game under way, with the next piece on its way down. */
export const FourPicture = () => (
  <svg viewBox="-10 -84 502 510">
    <rect x="-6" y="-6" width={COLUMNS * CELL + 12} height={ROWS * CELL + 12} rx="20" fill="#2c4a63" />
    {Array.from({ length: COLUMNS * ROWS }, (_, i) => {
      const column = i % COLUMNS,
        up = Math.floor(i / COLUMNS),
        x = (column + 0.5) * CELL,
        y = (ROWS - up - 0.5) * CELL,
        who = PIECES[column]![up];
      return who ? <Piece key={i} {...{ x, y, who }} /> : <circle key={i} cx={x} cy={y} r="27" fill="#d9dddf" />;
    })}
    <Piece x={5.5 * CELL} y={-46} who="a" />
  </svg>
);
