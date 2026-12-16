# Provador do Olhar

Provador virtual de **sobrancelhas e cílios** para estúdios de estética. A cliente aponta a câmera frontal, experimenta estilos/cores, salva a foto com a marca do estúdio e chama no WhatsApp. Tudo roda no celular (nada de imagem vai para servidor).

## Rodar
```bash
npm install
npm run dev      # HTTPS (necessário para a câmera). Abra o endereço "Network" no celular e aceite o aviso do certificado
npm run build    # gera dist/ para publicar (Vercel, Netlify, etc. — precisa de HTTPS)
```

## Modelo de rosto
Por padrão o app baixa o `face_landmarker.task` do Google no primeiro uso. Para funcionar sem depender disso, baixe o arquivo e coloque em `public/models/face_landmarker.task`.

## Clientes (marca por estúdio)
Edite `src/clientes.ts` (nome, cidade, WhatsApp, cor). Link do estúdio: `https://seu-dominio/?c=slug-do-estudio`.

## Modo teste (sem câmera)
`?teste=1` usa um rosto desenhado em `public/teste/` só para validar o desenho.

## Estrutura
- `src/lib/sobrancelhas.ts`, `cilios.ts`: estilos e desenho
- `src/lib/faceTracker.ts`: MediaPipe
- `src/lib/desenho.ts`: loop de render; `captura.ts`: foto com marca d'água
- `src/App.tsx`: interface

## Limites
- O rastreamento com câmera real não foi testado no ambiente de desenvolvimento (só build, tipos e rosto sintético). Teste no celular e ajuste os estilos em `sobrancelhas.ts` se preciso.
- "Esconder minha sobrancelha" é aproximação (cor de pele amostrada); funciona melhor com sobrancelhas claras e boa luz.
- Sempre exibe "Simulação ilustrativa".
- `npm audit` acusa avisos do servidor de dev do Vite 5; não afetam o build publicado.
