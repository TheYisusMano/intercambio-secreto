# Intercambio Secreto

Aplicación web de Amigo Secreto construida con **Next.js (App Router)**, **Tailwind CSS** y **shadcn/ui** (Radix UI), enfocada en un flujo rápido: acceso básico por código de sala + nombre + PIN de 4 dígitos, sorteo secreto y chat anónimo bidireccional.

## Desarrollo local

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`. En local, los datos se guardan automáticamente en `.data/secret-santa.json` sin necesidad de configurar base de datos externa.

## Despliegue en Vercel

1. Sube este proyecto a un repositorio de GitHub e impórtalo en **Vercel** (o usa `vercel` CLI).
2. En tu proyecto de Vercel, ve a **Storage / Marketplace** y conecta **Upstash Redis** (o Vercel KV). Eso inyectará automáticamente `KV_REST_API_URL` y `KV_REST_API_TOKEN`.
3. Opcionalmente agrega `SESSION_SECRET` en **Environment Variables** (cadena aleatoria de al menos 32 caracteres).
4. Despliega (`Redeploy` si agregaste variables después del primer deploy).
