# SR Barbearia · operação

O projeto usa o banco D1 vinculado a DB. O site público não inclui navegação para a área interna. Use /admin/login e o perfil Administrador já cadastrado. As senhas permanecem as da instalação existente. Em Configurações, cadastre o e-mail de acesso. Em Barbeiros, preencha o e-mail de cada profissional, unidade, semana e senha individual de pelo menos 12 caracteres. Para novos profissionais cadastre os serviços em Serviços, selecionando o nome. As mudanças preservam os valores já contratados.

- /admin/agenda permite consultas por data, período, unidade e profissional. Hoje e 7 dias facilitam a navegação. Atendimento manual e cancelamento são ações do administrador.
- /admin/servicos, /admin/barbeiros, /admin/unidades e /admin/galeria são exclusivos do administrador. Desativar preserva o histórico. Novas unidades exigem WhatsApp, cidade e endereço para ativação.
- /admin/clientes reúne histórico e formulários. /admin/relatorios filtra receitas concluídas pela data do atendimento. A ocupação estimada compara minutos atendidos ou confirmados com o expediente atual no período, até 366 dias. O indicador não desconta bloqueios avulsos.
- /admin/configuracoes permite ao profissional bloquear horários próprios e mudar a senha. O administrador também controla prazos, feriados e regras. O intervalo não muda a grade de hora em hora. Um serviço de 60 minutos com intervalo de 10 minutos torna o próximo início disponível duas horas depois.
- A unidade de Santa Rosa está configurada diariamente das 08h às 19h. Revise dias de funcionamento e pausas individuais antes de divulgar. Confira preços, pagamentos, redes sociais, fotos autorizadas, bairros e números antes de ativar rascunhos.

## Dados e manutenção

settings contém os cadastros e regras. bookings e details guardam reservas e valores. passwords e sessions são privados. As consultas são mediadas pelo servidor. portraits, gallery e media armazenam fotos. notices e devices atendem a equipe. notificacoes registra os lembretes pendentes. contacts recebe solicitações e events contém contagens diárias. attempts controla tentativas. A rotina de retenção roda no primeiro acesso do dia e anonimiza dados de reservas anteriores a 24 meses.

Execute node build.mjs e node test.mjs com Node 24 e sharp instalado via npm ci. Os testes usam SQLite em memória. O comando de desenvolvimento usa dados locais e nunca deve substituir o Worker publicado.

## Checklist de operação

- Verificar HTTPS e eventual domínio próprio. Manter senhas e chaves fora do repositório. Revisar SR_PUSH e salvaguardar o registro sr_rotation. A rotação inicial não deve ser repetida. Configurar tokens oficiais apenas com autorização.
- Confirmar backup recuperável do D1 antes de alterações manuais. Validar a política de privacidade e o atendimento a solicitações de titulares.
- Confirmar o endereço no Google Business Profile e o pino no mapa de cada unidade ativa. Adicionar fotos e depoimentos reais apenas com autorização.
- Testar no celular uma reserva real combinada com o profissional, o código, o calendário, a remarcação e o cancelamento. Testar som e push com o aplicativo instalado. Não prometer lembretes automáticos enquanto não houver envio configurado.

