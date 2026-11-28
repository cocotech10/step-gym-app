# Step Parent App

Aplikasi parent untuk Step Gym (login, jadwal, tagihan, makeup, report).

## Stack

- Vite + React + TypeScript
- Supabase (RPC / database bersama)
- Deploy: Netlify (`netlify.toml`)

## Setup lokal

```sh
npm install
```

Salin `.env.example` menjadi `.env` dan isi:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

```sh
npm run dev
```

App berjalan di [http://localhost:5185](http://localhost:5185).

## Build

```sh
npm run build
npm run preview
```

## Deploy (Netlify)

Build command: `npm run build`  
Publish directory: `dist`  

Pastikan env Vite di atas tersedia saat build (sudah bisa di-set lewat `netlify.toml` / Netlify Environment variables), lalu deploy ulang.
