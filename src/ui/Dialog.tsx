import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Icon } from './icons';

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  footer?: ReactNode;
  /** Long text with nothing to tab to, so the text itself takes focus and the keyboard can scroll it. */
  reading?: boolean;
}

/**
 * The browser's own modal dialog: it traps focus, blocks the page behind it and
 * sends Escape to the topmost one only. Focus goes back where it came from.
 */
export function Dialog({ title, onClose, children, className = '', footer, reading = false }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (event.target !== ref.current) return;
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <div className="dialog-body">
        <header className="dialog-head">
          <h2 id={titleId} tabIndex={-1} autoFocus>{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label={`Close ${title}`}>
            <Icon name="close" />
          </button>
        </header>
        <div className="dialog-content" tabIndex={reading ? 0 : undefined}>{children}</div>
        {footer && <footer className="dialog-foot">{footer}</footer>}
      </div>
    </dialog>
  );
}

export interface ConfirmRequest {
  title: string;
  body: string;
  cancel: string;
  choices: { label: string; run: () => void }[];
}

export function Confirm({ request, onClose }: { request: ConfirmRequest; onClose: () => void }) {
  return (
    <Dialog
      title={request.title}
      onClose={onClose}
      className="small"
      footer={
        <>
          <button type="button" className="button" onClick={onClose}>{request.cancel}</button>
          {request.choices.map((choice, i) => (
            <button
              key={choice.label}
              type="button"
              className={i === request.choices.length - 1 ? 'button gold' : 'button'}
              onClick={() => {
                onClose();
                choice.run();
              }}
            >
              {choice.label}
            </button>
          ))}
        </>
      }
    >
      <p>{request.body}</p>
    </Dialog>
  );
}
