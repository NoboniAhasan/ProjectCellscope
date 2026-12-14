import { useRef, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { buttonVariants } from './Button';

const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' };

export function Modal({
  open, onClose, title, description, children, footer, size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof widths;
}) {
  const previousFocus = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm" />
        <Dialog.Content
          {...(!description && { 'aria-describedby': undefined })}
          onOpenAutoFocus={() => { previousFocus.current = document.activeElement as HTMLElement | null; }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            previousFocus.current?.focus();
          }}
          className={cn('dialog-content fixed left-1/2 top-1/2 z-[61] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-xl border border-border bg-popover p-6 shadow-xl', widths[size])}
        >
          <Dialog.Title className="pr-8 text-xl font-semibold">{title}</Dialog.Title>
          {description && <Dialog.Description className="mt-1.5 text-sm text-muted-foreground">{description}</Dialog.Description>}
          <Dialog.Close className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'absolute right-3 top-3 size-8 p-0')} aria-label="Close">
            <X size={17} />
          </Dialog.Close>
          <div className="mt-5">{children}</div>
          {footer && <div className="mt-6 flex flex-wrap justify-end gap-2">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
