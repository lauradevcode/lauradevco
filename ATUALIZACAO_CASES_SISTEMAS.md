# Portfólio — 18/12/2026

Base: o ZIP de código-fonte enviado por Laura (`lauradevcode(2).zip`).
- Vélor: demo de loja virtual com catálogo, filtros, produto, sacola e checkout demonstrativo.
- R360: plataforma de estudo para residência médica com prévia de módulos, simulados e relatórios.
- Seção exclusiva de sistemas web acima das landing pages, na home e em /portfolio.
- Capas WebP criadas com capturas reais das telas públicas, sem imagens externas carregadas pelo portfólio.
- Os novos cases são cadastrados em `src/data/content.ts` (systemProjects) e ordenados por publishedAt, do mais recente para o mais antigo.
- O visual do hero, os serviços, os projetos anteriores, o formulário e as configurações existentes foram mantidos.

## Publicar
Extraia o ZIP, abra a pasta no VS Code e execute:
```sh
npm ci
npm run build
```
Para publicar pela Vercel: framework Astro, comando de build `npm run build`, diretório de saída `dist`. Se já usa Git, copie as alterações sobre o repositório existente e faça commit/push.

Build validado e links conferidos no HTML gerado. A prévia visual local não pôde ser aberta no navegador remoto; os estilos responsivos foram incluídos.
