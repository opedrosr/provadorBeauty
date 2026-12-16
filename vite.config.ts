import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// O navegador do celular só libera a câmera em HTTPS.
// No `npm run dev` o certificado é gerado automaticamente (aceite o aviso do navegador).
export default defineConfig(({ command }) => ({
  plugins: [react(), ...(command === 'serve' ? [basicSsl()] : [])],
}))
