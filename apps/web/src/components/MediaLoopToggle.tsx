import { MdLoop } from 'react-icons/md';

type MediaLoopToggleProps = {
  enabled: boolean;
  onToggle: () => void;
  label?: string;
};

export function MediaLoopToggle({ enabled, onToggle, label = 'Loop' }: MediaLoopToggleProps) {
  return (
    <button
      type="button"
      className={`raag-media-preview-loop${enabled ? ' raag-media-preview-loop--active' : ''}`}
      onClick={onToggle}
      aria-pressed={enabled}
    >
      <MdLoop size={18} /> {label}
    </button>
  );
}
