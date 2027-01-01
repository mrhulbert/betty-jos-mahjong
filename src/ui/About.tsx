import { useId } from 'react';
import { ABOUT } from '../game/messages';
import { Dialog } from './Dialog';
import { Lotus } from './icons';

export function About({ onClose }: { onClose: () => void }) {
  const id = useId();
  return (
    <Dialog title="About" onClose={onClose} className="small about">
      <Lotus />
      <div className="dedication" aria-labelledby={id}>
        <h3 id={id}>{ABOUT[0]}</h3>
        <p>{ABOUT[1]}</p>
        <p><em>{ABOUT[2]}</em></p>
        <p><strong>{ABOUT[3]}</strong></p>
      </div>
    </Dialog>
  );
}
