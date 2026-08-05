# Buffer Video Uploader

Una herramienta automatizada en Node.js diseñada para programar y subir videos a redes sociales interactuando con la API de Buffer.

---

An automated Node.js tool designed to schedule and upload videos to social media using the Buffer API.

## 🔑 Requisitos Previos / Prerequisites

- Node.js instalado. / Node.js installed.
- Credenciales o tokens de la API de Buffer. / Buffer API credentials or tokens.
- Un archivo `credentials.json` si usas otras integraciones externas (ej. Google API). / A `credentials.json` file if using external integrations.

---

## 🚀 Uso / Setup (Español)

### Instalación
1. Abre tu terminal y entra a la carpeta: `cd buffer-uploader`
2. Instala las dependencias del proyecto: `npm install`
3. Crea tu archivo `.env` en la raíz y configura tus tokens de acceso (Tokens de Buffer, etc.).
4. Coloca cualquier archivo de credenciales (`credentials.json`) y tus videos dentro de la carpeta `videos/` para ser procesados.

### Ejecución
Para arrancar la herramienta principal, ejecuta:
```bash
node index.js
```
*(También puedes usar los otros scripts, como `node get_buffer_ids.js` si necesitas consultar IDs específicos)*

---

## 🚀 Usage / Setup (English)

### Installation
1. Open your terminal and navigate to the project directory: `cd buffer-uploader`
2. Install project dependencies: `npm install`
3. Create your `.env` file in the root directory and configure your access tokens.
4. Place any required credentials (`credentials.json`) and your video files inside the `videos/` folder to be processed.

### Execution
To run the main uploader tool, execute:
```bash
node index.js
```
*(You can also run the helper scripts, such as `node get_buffer_ids.js`, to fetch specific IDs if needed)*
