import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import type { ShortageStatus } from '../types';

interface WhatsAppModalProps {
  status: ShortageStatus;
  onClose: () => void;
}

export function WhatsAppModal({ status, onClose }: WhatsAppModalProps) {
  const [text, setText] = useState('Generando lista...');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api
      .getWhatsAppText(status)
      .then((res) => setText(res.text))
      .catch((err) =>
        setText(err instanceof Error ? err.message : 'Error generando texto')
      );
  }, [status]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback en navegadores sin clipboard API
    }
  }

  const waHref = `https://wa.me/?text=${encodeURIComponent(text)}`;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">Lista para WhatsApp</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <textarea
          readOnly
          rows={11}
          className="input"
          value={text}
          style={{
            height: 'auto',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13,
            marginBottom: 14,
            background: '#F8FAFC',
          }}
        />

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="btn-secondary"
            style={{ flex: 1 }}
            onClick={handleCopy}
          >
            {copied ? <Check size={18} color="#15803D" /> : <Copy size={18} />}
            {copied ? 'Copiado' : 'Copiar lista'}
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noreferrer"
            className="btn-whatsapp"
            style={{ flex: 1, textDecoration: 'none', minHeight: 48 }}
          >
            <ExternalLink size={18} />
            Abrir WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
