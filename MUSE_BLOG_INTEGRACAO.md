# LauraDevCode — Integração Muse Blog (protocolo 1)

## Ativação (Laura)

1. No projeto Supabase escolhido, abra SQL Editor > New query e execute `sql/blog_posts.sql`. É uma migração aditiva, sem modificar o CRM. Use um banco separado do CRM se possível.
2. Na Vercel, projeto lauradevcode, Settings > Environment Variables, cadastre para Production:
   - BLOG_SUPABASE_URL: Project URL (Supabase > Connect).
   - BLOG_SUPABASE_SERVICE_ROLE_KEY: chave Secret do Supabase (sb_secret_...) ou service_role legado. Não use publishable/anon.
   - MUSE_BLOG_TOKEN: token exclusivo, aleatório, com pelo menos 32 caracteres.
   - BLOG_ADMIN_PASSWORD: senha exclusiva do painel, diferente do token, com pelo menos 32 caracteres.
3. Para gerar cada segredo, execute separadamente no terminal local:
   `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`
   Nunca cole segredos no chat, GitHub, código front-end, nem use prefixos VITE_, PUBLIC_ ou NEXT_PUBLIC_. Guarde-os em armazenamento seguro.
4. Após salvar as variáveis, faça Redeploy na Vercel do commit mais recente da main. A atualização via GitHub já dispara um deploy quando conectada.
5. Abra https://lauradevcode.vercel.app/blog-admin com usuário `laura` e a senha BLOG_ADMIN_PASSWORD. Revise rascunhos e aprove. É possível revogar a aprovação antes da publicação.
6. Entregue à Muse apenas a URL e este documento. Forneça exclusivamente MUSE_BLOG_TOKEN pelo armazenamento seguro dela. Não forneça a senha administrativa ou a chave Supabase.

## Contrato da API (Muse)

- URL: https://lauradevcode.vercel.app/api/muse-blog
- Método: POST, Content-Type: application/json
- Authorization: Bearer <MUSE_BLOG_TOKEN>
- Todas as chamadas são autenticadas. Não use a URL no navegador como teste de ping (GET não é permitido).
- Não depende da API ou do token do CRM.

### 1. Verificar conexão

```json
{"action":"ping"}
```

Sucesso HTTP 200: `{"ok":true,"protocol":1}`. O ping também valida o acesso à tabela.

### 2. Criar rascunho

```json
{
  "action":"create_draft",
  "post":{
    "slug":"como-organizar-o-site-de-uma-clinica",
    "title":"Como organizar o site de uma clínica",
    "description":"Entenda como apresentar seus serviços e facilitar o atendimento.",
    "content_markdown":"## Comece pela clareza\n\nApresente seus serviços e formas de contato.\n\n## FAQ\n\n### O que colocar na página inicial?\n\nServiços, diferenciais verificáveis e formas de contato.",
    "niche":"Clínicas",
    "city":"Brasília",
    "keywords":["site para clínicas","presença digital"],
    "cover_alt":""
  }
}
```

HTTP 201: `{"ok":true,"post":{...}}` com status draft. Exemplo ilustrativo, não foi inserido no banco.
- slug: ASCII minúsculo, números, hífens entre palavras, até 120 caracteres, único.
- title até 180, description até 320, content_markdown até 100.000 caracteres; obrigatórios.
- niche/city até 150, cover_alt até 250; opcionais. keywords array de até 30 strings de até 100 caracteres.
- O servidor define status draft, id e timestamps, ignorando tentativas de definir status, id ou datas pelo payload.
- HTTP 409 duplicate_slug: não sobrescreve artigo existente; consultar list. Não crie variações duplicadas automaticamente.
- Não há endpoint de edição ou exclusão neste protocolo.

### 3. Listar

```json
{"action":"list","limit":50,"offset":0}
```

HTTP 200: `{"ok":true,"posts":[...]}`, mais recentes primeiro, inclui status e slug, mas não o conteúdo Markdown. limit 1–100, offset inteiro >=0. Padrão 50.

### 4. Publicar

```json
{"action":"publish","slug":"como-organizar-o-site-de-uma-clinica"}
```

A Muse deve consultar list e enviar publish somente para status approved. HTTP 200 retorna post publicado; uma repetição após publicação responde already_published:true. HTTP 409 approval_required significa esperar Laura aprovar. HTTP 404 significa slug inexistente. O servidor define published_at no banco. Não existe forma de aprovar pela API Muse.

## Erros

- 400: campos ou ação inválidos
- 401: token incorreto/ausente
- 404: slug não encontrado
- 405: método inválido
- 409: slug duplicado ou aprovação pendente (ver code)
- 413/415: payload excessivo ou tipo incorreto
- 503: integração, banco ou migração não configurados/indisponíveis
- 500: falha inesperada

Não repita chamadas 4xx sem corrigir a causa. Para 503 aguarde e revise a configuração; não exponha logs ou segredos.

## Diretrizes editoriais

- Português do Brasil, conteúdo original e útil, focado em tecnologia aplicada a negócios. Profissionais liberais, prestadores de serviços e empresas.
- Não inventar avaliações, números, resultados de clientes, estudos, preços ou garantias. Verifique dados e cite fontes quando necessário. Não atribuir autoria de citações sem fonte.
- Título e descrição objetivos. Use H2 e H3; o título da página já é H1. FAQ opcional: H2 `## FAQ`, cada pergunta com H3 e resposta imediatamente abaixo. Só inclua FAQ se útil ao leitor.
- Links internos preferenciais: /portfolio/, /servicos/criacao-de-sites/, /servicos/sistemas-web/, /servicos/lojas-virtuais/, /servicos/google-meu-negocio/, /servicos/google-ads/, /servicos/meta-ads/, /servicos/design-para-redes-sociais/.
- Nada de scripts, HTML bruto ou URLs suspeitas. O site renderiza Markdown com HTML bruto desativado. cover_alt é metadado reservado, não há upload de capa neste protocolo.
- O site inclui CTA WhatsApp, artigos públicos, Article e FAQPage quando há perguntas, sitemap atualizado sem novo deploy. Dados estruturados não garantem destaque na pesquisa.
- URLs públicas: /blog e /blog/{slug}. Administração: /blog-admin (não compartilhe a senha).
- O site não agenda criação/publicação por conta própria: a Muse precisa executar essas chamadas a partir do fluxo dela.

## Testes

`npm run test:blog` testa autenticação, duplicidade, bloqueio de publicação, aprovação, publicação e visibilidade com banco simulado. `npm run build` valida o site estático. O teste real de ping e publicação depende da configuração do Supabase e Vercel.
