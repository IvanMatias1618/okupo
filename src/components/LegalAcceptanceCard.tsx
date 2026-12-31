import React, { useState } from 'react';

interface LegalAcceptanceCardProps {
  disabled: boolean;
  onAcceptAndRegister: () => void;
  onCancel: () => void;
}

const LEGAL_DOCS = [
  { label: 'Términos y Condiciones Generales', href: '/static/docs/terminos_generales.html' },
  { label: 'Términos y Condiciones por Categorías', href: '/static/docs/terminos_categorias.html' },
  { label: 'Aviso de Privacidad Integral', href: '/static/docs/aviso_privacidad.html' },
  { label: 'Política de Gestión de Materiales', href: '/static/docs/politica_materiales.html' },
];

export const LegalAcceptanceCard: React.FC<LegalAcceptanceCardProps> = ({
  disabled,
  onAcceptAndRegister,
  onCancel,
}) => {
  const [accepted, setAccepted] = useState(false);

  return (
    <div className="w-full bg-white rounded-2xl p-4 shadow-md border border-gray-200/80 space-y-3 animate-fade-in">
      <label className="flex items-start gap-2.5 text-xs text-gray-700 leading-relaxed cursor-pointer">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          disabled={disabled}
          className="mt-0.5 h-4 w-4 accent-oku-terracotta rounded cursor-pointer"
        />
        <span>
          He leído y acepto todos los documentos legales de Okupo:
          <ul className="mt-1.5 space-y-1">
            {LEGAL_DOCS.map((doc) => (
              <li key={doc.href}>
                •{' '}
                <a
                  href={doc.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-oku-terracotta-dark font-semibold hover:underline"
                >
                  {doc.label}
                </a>
              </li>
            ))}
          </ul>
        </span>
      </label>

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={disabled}
          className="py-2.5 px-4 rounded-xl text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50 cursor-pointer"
        >
          Corregir datos
        </button>
        <button
          type="button"
          onClick={onAcceptAndRegister}
          disabled={!accepted || disabled}
          className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-oku-terracotta hover:bg-oku-terracotta-dark shadow-sm transition-colors disabled:opacity-40 cursor-pointer"
        >
          {disabled ? 'Creando cuenta...' : 'Aceptar y crear cuenta'}
        </button>
      </div>
    </div>
  );
};
