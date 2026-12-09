import { CHANNEL_META, STAGE_META, type Channel, type Stage } from '../api';

export function ChannelChip({ channel, small = false }: { channel: Channel; small?: boolean }) {
  const m = CHANNEL_META[channel];
  return <span className={`chip ${small ? 'chip--sm' : ''}`} style={{ background: m.color }}><span aria-hidden="true">{m.icon}</span> {m.label}</span>;
}
export function StageChip({ stage }: { stage: Stage }) {
  const m = STAGE_META[stage];
  return <span className="chip chip--sm" style={{ background: m.color }}>{m.label}</span>;
}
export function Avatar({ name, color, size = 40 }: { name: string; color: string; size?: number }) {
  const ini = name.split(' ').map((p) => p[0]).slice(0, 2).join('');
  return <span className="avatar" style={{ background: color, width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">{ini}</span>;
}
