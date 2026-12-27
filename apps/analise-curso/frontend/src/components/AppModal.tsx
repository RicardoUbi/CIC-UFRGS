import type { ReactNode } from 'react';
import { Modal } from '@mantine/core';

interface AppModalProps {
  /** Nome acessível do diálogo (aria-label no conteúdo). */
  label: string;
  onClose: () => void;
  children: ReactNode;
  /** Largura máxima em px (padrão 620). */
  size?: number;
  /** Enquanto ocupado, bloqueia fechar por Esc ou clique fora. */
  busy?: boolean;
  /** Classe extra aplicada ao card do modal. */
  className?: string;
  zIndex?: number;
}

/**
 * Casca comum dos modais usando o Modal do Mantine (portal, overlay, foco
 * preso, Esc, clique fora e bloqueio de rolagem). O conteúdo interno segue
 * com as classes `.modal-header`, `.modal-title`, `.modal-body`, etc.
 */
export function AppModal({
  label,
  onClose,
  children,
  size = 620,
  busy = false,
  className,
  zIndex,
}: AppModalProps) {
  return (
    <Modal
      opened
      onClose={() => {
        if (!busy) onClose();
      }}
      withCloseButton={false}
      padding={0}
      size={size}
      yOffset={40}
      radius={12}
      closeOnClickOutside={!busy}
      closeOnEscape={!busy}
      overlayProps={{ backgroundOpacity: 0.4, blur: 0 }}
      transitionProps={{ duration: 0 }}
      zIndex={zIndex}
      attributes={{ content: { 'aria-label': label } }}
      classNames={{
        content: `app-modal-card${className ? ` ${className}` : ''}`,
        body: 'app-modal-body',
      }}
    >
      {children}
    </Modal>
  );
}
