import { APART, ORIGINAL, roomOwner, TURNS, type Scene, type SceneChange } from './scene';

const BACKGROUNDS = [
  { name: 'White', colour: '#f7f7f6' },
  { name: 'Mist', colour: '#cdd3d5' },
  { name: 'Stone', colour: '#b9b2a7' },
  { name: 'Slate', colour: '#6d7880' },
  { name: 'Charcoal', colour: '#2a2d30' },
];

const nameOfBackground = (background: string) =>
  background === ORIGINAL
    ? 'Real room'
    : background === APART
      ? 'Side by side'
      : (BACKGROUNDS.find((b) => b.colour === background)?.name ?? '');

interface Props {
  scene: Scene;
  people: readonly string[];
  nameOf: (id: string) => string;
  disabled: boolean;
  canCut: boolean;
  onChange: (change: SceneChange) => void;
}

export function BackgroundPicker({ scene, people, nameOf, disabled, canCut, onChange }: Props) {
  const original = scene.background === ORIGINAL,
    turns = scene.room === TURNS;
  return (
    <div className="backgrounds">
      <fieldset className="options" disabled={disabled}>
        <legend>
          Background
          <span className="legend-value">{nameOfBackground(scene.background)}</span>
        </legend>
        <label className="choice" title="Original">
          <input
            type="radio"
            name="background"
            checked={original}
            onChange={() => onChange({ background: ORIGINAL })}
          />
          <span className="swatch hatched">
            <span className="sr-only">Original</span>
          </span>
        </label>
        {BACKGROUNDS.map(({ name, colour }) => (
          <label className="choice" key={name} title={name}>
            <input
              type="radio"
              name="background"
              checked={scene.background === colour}
              disabled={!canCut}
              onChange={() => onChange({ background: colour })}
            />
            <span className="swatch" style={{ background: colour }}>
              <span className="sr-only">{name}</span>
            </span>
          </label>
        ))}
        <label className="choice" title="Side by side">
          <input
            type="radio"
            name="background"
            checked={scene.background === APART}
            onChange={() => onChange({ background: APART })}
          />
          <span className="swatch apart">
            <span className="sr-only">Side by side, each in your own room</span>
          </span>
        </label>
      </fieldset>
      {original && people.length > 1 && (
        <fieldset className="options whose" disabled={disabled}>
          <legend>Whose room</legend>
          {people.map((id) => (
            <label className="choice" key={id}>
              <input
                type="radio"
                name="whose"
                checked={!turns && roomOwner(scene, people) === id}
                onChange={() => onChange({ room: id })}
              />
              <span>{nameOf(id)}</span>
            </label>
          ))}
          <label className="choice" title="One photo in each room, by turns">
            <input
              type="radio"
              name="whose"
              checked={turns}
              disabled={!canCut}
              onChange={() => onChange({ room: TURNS })}
            />
            <span>Take turns</span>
          </label>
        </fieldset>
      )}
    </div>
  );
}
