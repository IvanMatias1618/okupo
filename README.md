# Okupo — Frontend Web (React + TypeScript + Vite)

Interfaz web y móvil (*mobile-first*) de **Okupo**, conectada al backend **finit** (Rust/Axum + PostgreSQL).

## Requisitos
- Node.js `>= 20`
- npm `>= 10`

## Instalación y desarrollo
```bash
npm install
npm run dev
```
El frontend levanta en `http://localhost:5173`.

### Variables de entorno
Copia `.env.example` a `.okupo.env` en la carpeta raíz (fuera del repo Git) o `.env` local:
- `VITE_API_URL` (por defecto `http://localhost:3000`)
- `VITE_GOOGLE_CLIENT_ID` *(pendiente de activar integración OAuth server-side)*

## Scripts disponibles
- `npm run dev` — servidor local Vite.
- `npm run lint` — ESLint sobre `src/`.
- `npm run build` — verificación TypeScript (`tsc -b`) + build de producción (`vite build`).
- `npm run preview` — vista previa del build estático.

## Modo Demostración local (sin backend)
Desde el botón de estado/ajustes (arriba a la derecha) puedes activar **Modo Demostración local**, elegir escenarios de prueba (`Cliente nuevo`, `Alta incompleta`, `En revisión`, `Con correcciones`, `Colaborador verificado`, `Administrador`) y reiniciar los datos locales (`localStorage`).

> **Nota:** El modo demo simula el catálogo, negocios de ejemplo, perfil, direcciones y el flujo de alta de colaborador en el navegador; no afecta la base de datos ni envía correos ni cobros reales.

## Rutas principales
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`
- `/dashboard` (inicio según rol/estado)
- `/catalog` (catálogo y cotizador)
- `/requests`, `/support`
- `/profile`, `/addresses`, `/favorites`
- `/collaborator/onboarding` (alta por estado y stepper)
- `/my-business`, `/business/:id`, `/collaborator`
- `/admin` (verificación administrativa y auditoría)

## Bindings TypeScript (`bindings/`)
Los tipos en `bindings/` se generan automáticamente desde **finit** con `ts-rs` (`cargo test --offline --lib`). **No los edites a mano**; sincronízalos desde `finit/bindings/` tras cambios en el backend.
