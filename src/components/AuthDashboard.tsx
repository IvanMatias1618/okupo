import React, { useState } from 'react';
import type { UserSession } from '../types';
import { RobotAvatar } from './RobotAvatar';

interface AuthDashboardProps {
  session: UserSession;
  onLogout: () => void;
}

export const AuthDashboard: React.FC<AuthDashboardProps> = ({
  session,
  onLogout,
}) => {
  const [copiedToken, setCopiedToken] = useState(false);

  const handleCopyToken = () => {
    navigator.clipboard.writeText(session.token);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const services = [
    { name: 'Cerrajería', img: '/static/piedra_cerrajeria.png', desc: 'Aperturas y cambio de chapas' },
    { name: 'Electricidad', img: '/static/piedra_electricidad.png', desc: 'Instalaciones y cortos' },
    { name: 'Plomería', img: '/static/piedra_plomeria.png', desc: 'Fugas y tuberías' },
    { name: 'Limpieza', img: '/static/piedra_limpieza.png', desc: 'Hogar y oficinas' },
  ];

  return (
    <div className="w-full max-w-xl mx-auto px-4 py-8 flex flex-col items-center animate-fade-in">
      {/* Success Mascot Card */}
      <div className="w-full bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-gray-100 flex flex-col items-center text-center relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-2.5 bg-gradient-to-r from-emerald-400 via-green-500 to-teal-500" />

        <div className="mb-4 relative">
          <RobotAvatar size="lg" />
          <span className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full p-1 shadow-md">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
            </svg>
          </span>
        </div>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight mb-1">
          ¡Sesión Iniciada con Éxito!
        </h2>
        <p className="text-gray-500 text-sm mb-6">
          Autenticado en el motor Finite como <strong className="text-emerald-700 font-semibold">{session.rol}</strong>
        </p>

        {/* User Details Grid */}
        <div className="w-full bg-gray-50/80 rounded-2xl p-4 sm:p-5 border border-gray-200/60 mb-6 text-left text-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:justify-between py-1 border-b border-gray-200/50">
            <span className="text-gray-500 font-medium">Correo Electrónico:</span>
            <span className="text-gray-900 font-semibold truncate">{session.email}</span>
          </div>

          {session.name && (
            <div className="flex flex-col sm:flex-row sm:justify-between py-1 border-b border-gray-200/50">
              <span className="text-gray-500 font-medium">Nombre:</span>
              <span className="text-gray-900 font-semibold">{session.name}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:justify-between py-1 border-b border-gray-200/50">
            <span className="text-gray-500 font-medium">User ID (UUID):</span>
            <span className="font-mono text-xs text-gray-700 bg-gray-200/60 px-2 py-0.5 rounded-sm truncate">
              {session.userId}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-1">
            <span className="text-gray-500 font-medium">JWT Token:</span>
            <div className="flex items-center gap-2 mt-1 sm:mt-0">
              <span className="font-mono text-xs text-gray-600 truncate max-w-[160px] sm:max-w-[200px]">
                {session.token}
              </span>
              <button
                type="button"
                onClick={handleCopyToken}
                className="text-xs px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-semibold rounded-md transition-colors"
              >
                {copiedToken ? '✓ Copiado' : 'Copiar'}
              </button>
            </div>
          </div>
        </div>

        {/* Okupo Services Shortcuts */}
        <div className="w-full mb-6 text-left">
          <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3">
            Servicios Okupo
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {services.map((srv, idx) => (
              <div
                key={idx}
                className="group flex flex-col items-center p-3 rounded-2xl bg-gray-50 hover:bg-emerald-50/60 border border-gray-200/60 hover:border-emerald-300 transition-all duration-200 cursor-pointer text-center"
              >
                <div className="w-12 h-12 mb-2 relative flex items-center justify-center">
                  <img
                    src={srv.img}
                    alt={srv.name}
                    className="max-h-full max-w-full object-contain group-hover:scale-110 transition-transform"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                </div>
                <span className="text-xs font-bold text-gray-800 group-hover:text-emerald-700">
                  {srv.name}
                </span>
                <span className="text-[10px] text-gray-400 leading-tight mt-0.5 line-clamp-1">
                  {srv.desc}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Logout Button */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full py-3.5 px-6 rounded-2xl font-bold text-white bg-gradient-to-r from-rose-500 to-red-600 hover:from-rose-600 hover:to-red-700 shadow-md hover:shadow-lg active:scale-98 transition-all cursor-pointer"
        >
          Cerrar Sesión
        </button>
      </div>
    </div>
  );
};
