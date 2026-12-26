# SR Barbearia

[Site](https://sr-barbearia-maxwell.arbearia.workers.dev/home) · [Agenda](https://sr-barbearia-maxwell.arbearia.workers.dev/agendar) · [Privacidade](https://sr-barbearia-maxwell.arbearia.workers.dev/politica-de-privacidade)

O Worker executa o servidor com o banco Cloudflare D1. O GitHub Pages apenas encaminha o visitante para o site com a agenda integrada.

## Administração

Entre em /admin/login com o perfil Administrador e altere a senha em Configurações. A seção Editar site permite ajustar o título, a apresentação e o canal de privacidade. Confira contatos, preços, feriados, intervalos e escalas antes de divulgar. As seções de unidades e profissionais controlam disponibilidade e cadastros. Mensagens automáticas dependem de integrações externas e não estão incluídas na implantação padrão.

## Desenvolvimento

Com Node 24, execute npm ci, npm run build, npm test e npm run dev. Abra http://127.0.0.1:3000/home. O servidor local usa SQLite em memória e credenciais de teste exclusivas do ambiente local. Nunca exponha dev.mjs na internet.

## Publicação

Execute npm run build e npm test. Após validar a conta e a ligação DB em wrangler.json, publique com npx wrangler deploy. Publicar no GitHub não atualiza o Worker automaticamente. Use o painel D1 para administrar a recuperação dos dados. Nunca envie bancos, exportações, senhas, contatos de clientes ou arquivos de ambiente ao repositório.
