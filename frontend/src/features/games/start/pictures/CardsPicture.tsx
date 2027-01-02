/** A card stands on its lower edge here, and the fan opens around a point further down. */
const CARD = { x: 152, y: 56, width: 236, height: 330, rx: 18 };
const FAN = [-24, 24, -12, 12];

/** A fan of cards, with a question on the one in front. */
export const CardsPicture = () => (
  <svg viewBox="-50 24 640 440">
    {FAN.map((turn) => (
      <g key={turn} transform={`rotate(${turn} 270 560)`}>
        <rect {...CARD} fill="#2c4a63" stroke="#1c1e20" strokeWidth="3" />
        <rect x="166" y="70" width="208" height="302" rx="9" fill="none" stroke="#8fa9bc" strokeWidth="2" />
        <path d="M270 168l38 53-38 53-38-53z" fill="none" stroke="#8fa9bc" strokeWidth="2" />
      </g>
    ))}
    <rect {...CARD} fill="#fff" stroke="#1c1e20" strokeWidth="3" />
    {['What made', 'you laugh', 'today?'].map((line, i) => (
      <text key={line} x="270" y={192 + i * 45} fontSize="38">
        {line}
      </text>
    ))}
  </svg>
);
