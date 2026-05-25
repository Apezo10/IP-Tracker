{
  "name": "@ip-tracker/auth-server",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc -p tsconfig.json && vite build",
    "start": "node dist/server.js",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run",
    "lint": "tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "@ip-tracker/shared": "^0.1.0",
    "@vitejs/plugin-react": "^4.4.1",
    "cookie": "^1.0.2",
    "express": "^5.1.0",
    "pg": "^8.15.6",
    "resend": "^4.5.1",
    "tsx": "^4.19.4",
    "vite": "^6.3.5",
    "react": "^19.1.0",
    "react-dom": "^19.1.0"
  },
  "devDependencies": {
    "@types/express": "^5.0.1",
    "@types/pg": "^8.11.14",
    "@types/react": "^19.1.2",
    "@types/react-dom": "^19.1.3"
  }
}
