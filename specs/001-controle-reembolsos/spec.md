# Spec 001: Controle pessoal de reembolso médico

- **Status:** Clarificada, aguardando aprovação
- **Criada em:** 2026-12-11
- **Próximo artefato:** `plan.md`

## 1. Contexto e problema

Quem faz tratamento com profissionais particulares, ou cuida do tratamento de dependentes do plano (filhos, cônjuge), (psicólogo, fisioterapeuta, médico etc.) paga cada sessão do próprio bolso e depois pede reembolso à operadora do plano de saúde. Para cada sessão, a pessoa precisa:

1. pagar o profissional e enviar o comprovante a ele;
2. receber o recibo ou a nota fiscal;
3. juntar recibo, comprovante e encaminhamento médico e abrir a solicitação no app da operadora, que gera um protocolo;
4. acompanhar até o valor cair na conta.

Com várias sessões por mês, fica difícil saber em que etapa cada uma está, quais recibos ainda faltam, quais protocolos estão parados há muito tempo e quanto a operadora ainda deve. Os documentos ficam espalhados entre WhatsApp, e-mail e o app do banco.

## 2. Objetivo

Oferecer um lugar único e seguro para a pessoa **registrar cada atendimento com seus documentos**, **acompanhar cada um pelas etapas do reembolso** e **ver rapidamente o que está pendente** e quanto tem a receber.

## 3. Escopo

### Dentro do MVP

- Cadastro, login e logout de usuário.
- Cadastro de pacientes (o titular e os dependentes do plano).
- Cadastro de profissionais.
- Cadastro de encaminhamentos médicos, reaproveitáveis entre sessões.
- Registro de atendimentos com seus documentos.
- Acompanhamento das etapas do reembolso, com protocolo da operadora.
- Painel de pendências e listagem com filtros.

### Fora do MVP

- Integração com o app ou a API da operadora. A solicitação continua sendo feita manualmente no app dela.
- Agenda recorrente (gerar sessões semanais automaticamente).
- Leitura automática de recibos (OCR).
- Envio de mensagens ao profissional (o app só abre o link do WhatsApp).
- Notificações por e-mail ou push.
- Recuperação de senha por e-mail e login com provedores externos.
- Mais de uma operadora por usuário.
- Exportação (CSV ou PDF).
- Histórico completo de mudanças de status.
- Aplicativo mobile nativo (a interface web deve funcionar no celular).

## 4. Atores

| Ator | Descrição |
| --- | --- |
| Visitante | Pessoa sem sessão. Só pode se cadastrar ou entrar. |
| Usuário | Pessoa autenticada, titular do plano. Gerencia apenas os próprios dados e os dos seus dependentes. |

## 5. Conceitos do domínio

- **Paciente:** quem recebe o atendimento. Pode ser o próprio usuário (titular) ou um dependente do plano.
- **Profissional:** quem presta o atendimento (psicólogo, médico, fisioterapeuta etc.).
- **Atendimento:** uma sessão com um profissional. É a unidade que passa pelas etapas do reembolso.
- **Encaminhamento:** pedido médico que autoriza o tratamento de um paciente. Vale até uma data e pode cobrir várias sessões.
- **Documentos do atendimento** (um mesmo documento pode valer para várias sessões, como um recibo mensal):
  - **Comprovante de pagamento:** prova de que o usuário pagou o profissional (PIX, transferência etc.).
  - **Recibo / NF:** documento emitido pelo profissional.
- **Protocolo:** número que a operadora gera quando o pedido de reembolso é aberto.
- **Valor reembolsado:** quanto a operadora efetivamente creditou. Costuma ser menor que o valor pago, porque segue a tabela do plano.

### Status do atendimento

```
Agendado ──▶ Aguardando pagamento ──▶ Aguardando recibo ──▶ Pronto para solicitar ──▶ Aguardando reembolso ──▶ Reembolsado
   │                                                              ▲                          │
   ▼                                                              │                          ▼
Cancelado                                                         └────────── (reenviar) ── Negado
```

| Status | Significado | Para entrar neste status é preciso |
| --- | --- | --- |
| Agendado | Sessão marcada, ainda não realizada. | Paciente, profissional, data/hora e valor. |
| Aguardando pagamento | Sessão realizada; falta pagar o profissional. | Data/hora não estar no futuro. |
| Aguardando recibo | Pago; falta o profissional emitir o recibo. | Data do pagamento e comprovante de pagamento. |
| Pronto para solicitar | Documentos completos; falta abrir o pedido na operadora. | Recibo / NF. O encaminhamento é opcional (RF19). |
| Aguardando reembolso | Pedido aberto na operadora; aguardando crédito. | Número do protocolo e data da solicitação. |
| Reembolsado | A operadora creditou o valor (total ou parcial). | Data do crédito e valor reembolsado. |
| Cancelado | Sessão desmarcada; não gera reembolso. | Estar em Agendado. |
| Negado | A operadora recusou o pedido. | Estar em Aguardando reembolso. Motivo opcional. |

## 6. Histórias de usuário

**US1: Cadastro e acesso**
Como usuário, quero criar uma conta e entrar com segurança, para que só eu veja meus dados de saúde e documentos.

**US2: Pacientes**
Como titular do plano, quero cadastrar meus dependentes, para controlar os reembolsos de toda a família num lugar só.

**US3: Profissionais**
Como usuário, quero cadastrar os profissionais que me atendem, para não redigitar os dados a cada sessão e falar com eles rapidamente pelo WhatsApp.

**US4: Encaminhamentos**
Como usuário, quero cadastrar o encaminhamento de um paciente uma vez e usá-lo em várias sessões, para não precisar enviar o mesmo arquivo de novo.

**US5: Registrar atendimentos e documentos**
Como usuário, quero registrar cada sessão e anexar comprovante e recibo direto do celular, para ter tudo pronto quando for pedir o reembolso.

**US6: Acompanhar etapas**
Como usuário, quero avançar cada atendimento pelas etapas e registrar o protocolo da operadora, para saber exatamente o que falta em cada um.

**US7: Ver pendências**
Como usuário, quero uma tela inicial com o que está pendente, há quanto tempo cada protocolo está aberto e quanto tenho a receber, para cobrar o profissional ou a operadora na hora certa.

## 7. Requisitos funcionais

### Conta (US1)

- **RF01.** O visitante pode criar uma conta com nome, e-mail e senha. O e-mail é único no sistema.
- **RF02.** O usuário pode entrar com e-mail e senha e sair da sessão.
- **RF03.** Todas as páginas, exceto cadastro e login, exigem sessão ativa.
- **RF04.** O usuário pode excluir a própria conta. Ele precisa confirmar com a senha, e todos os dados e arquivos dele e dos seus dependentes são apagados de forma definitiva.

### Pacientes (US2)

- **RF05.** Ao criar a conta, o sistema cadastra o próprio usuário como paciente **Titular**.
- **RF06.** O usuário pode cadastrar e editar dependentes com nome (obrigatório) e parentesco (Cônjuge, Filho(a) ou Outro).
- **RF07.** Não é possível excluir o Titular, nem um dependente que tenha atendimentos ou encaminhamentos.

### Profissionais (US3)

- **RF08.** O usuário pode cadastrar e editar profissionais com estes campos:
  - nome completo (obrigatório);
  - especialidade (obrigatória, texto livre);
  - registro profissional: conselho (CRP, CRM, CREFITO etc.) e número (opcional);
  - telefone (opcional, com máscara brasileira);
  - valor padrão da sessão (opcional; preenche o valor de novos atendimentos);
  - status Ativo ou Inativo.
- **RF09.** Quando há telefone, o sistema mostra um link que abre a conversa no WhatsApp.
- **RF10.** Profissionais inativos não aparecem na escolha de novos atendimentos, mas continuam nos atendimentos antigos.
- **RF11.** Não é possível excluir um profissional que tem atendimentos; só inativá-lo.

### Encaminhamentos (US4)

- **RF12.** O usuário pode cadastrar encaminhamentos com estes campos:
  - paciente (obrigatório);
  - especialidade (obrigatória);
  - data de emissão (obrigatória);
  - data de validade (obrigatória; ver RF13);
  - arquivo (obrigatório; um PDF ou imagem);
  - observações (opcional).
- **RF13.** A validade do encaminhamento é só uma data final, sem limite de sessões. Ela não pode ser anterior à data de emissão.
- **RF14.** Um encaminhamento pode ser vinculado a vários atendimentos. Na hora de vincular, o sistema sugere os encaminhamentos do mesmo paciente, válidos na data da sessão e da mesma especialidade do profissional.
- **RF15.** A lista de encaminhamentos mostra quais estão vencidos ou vencem nos próximos 15 dias.
- **RF16.** Não é possível excluir um encaminhamento vinculado a algum atendimento.

### Atendimentos e documentos (US5)

- **RF17.** O usuário pode registrar um atendimento com estes campos:
  - paciente (obrigatório; o padrão é o Titular);
  - profissional (obrigatório, entre os ativos);
  - data e hora da sessão (obrigatórias);
  - valor pago (obrigatório, maior que zero; sugerido a partir do valor padrão do profissional);
  - observações (opcional).

  Um atendimento com data futura começa como **Agendado**; com data passada, começa como **Aguardando pagamento**.
- **RF18.** O usuário pode anexar a cada atendimento:
  - comprovante de pagamento (um ou mais arquivos);
  - recibo / NF (um ou mais arquivos).
- **RF19.** O usuário pode vincular um encaminhamento do mesmo paciente ao atendimento. O vínculo é opcional e não bloqueia nenhuma etapa.
- **RF20.** Os arquivos aceitos são PDF, JPG e PNG, com até 4 MB cada. Fotos (JPG e PNG) são reduzidas no próprio aparelho antes do envio, para que uma foto tirada com a câmera do celular caiba no limite sem que o usuário precise fazer nada.
- **RF21.** No celular, é possível anexar arquivos pela câmera, pela galeria ou pelos arquivos do aparelho, inclusive os baixados do WhatsApp ou do app do banco.
- **RF22.** O usuário pode ver, baixar e remover documentos. Um documento exigido pelo status atual não pode ser removido (por exemplo, o recibo de um atendimento em Aguardando reembolso).
- **RF23.** Data, valor e profissional podem ser editados até o atendimento chegar a **Aguardando reembolso**. Depois disso, só observações e documentos extras podem mudar.
- **RF24.** Um mesmo documento (comprovante ou recibo) pode ser vinculado a vários atendimentos, como no caso de um pagamento ou recibo único para o mês inteiro:
  - ao anexar, o usuário pode escolher outros atendimentos do mesmo profissional e paciente para receber o mesmo arquivo;
  - o arquivo é guardado uma única vez;
  - remover o documento de um atendimento só desfaz o vínculo com ele. O arquivo é apagado quando não estiver mais vinculado a nenhum atendimento.

### Etapas do reembolso (US6)

- **RF25.** O usuário avança o atendimento pelos status da seção 5. O sistema bloqueia o avanço e mostra o que falta quando um pré-requisito da tabela não está preenchido.
- **RF26.** Ao avançar para **Aguardando reembolso**, o usuário informa o número do protocolo e a data da solicitação (sugerida: hoje).
- **RF27.** Ao avançar para **Reembolsado**, o usuário informa a data do crédito e o valor reembolsado:
  - o valor sugerido é o último valor reembolsado para o mesmo profissional, ou o valor pago se não houver nenhum;
  - o valor deve ser maior que zero e não pode passar do valor pago;
  - o detalhe do atendimento mostra a diferença não reembolsada e o percentual reembolsado.
- **RF28.** O usuário pode marcar como **Negado** um atendimento em Aguardando reembolso, com motivo opcional. Um atendimento negado pode voltar para **Pronto para solicitar**, para ser reenviado com um novo protocolo.
- **RF29.** O usuário pode marcar como **Cancelado** um atendimento em Agendado.
- **RF30.** O usuário pode desfazer a última mudança de status. Os dados informados naquela etapa (protocolo, datas, valor reembolsado) são apagados.
- **RF31.** O usuário pode avançar vários atendimentos de uma vez, desde que todos estejam no mesmo status. Por exemplo, ele pode registrar o mesmo protocolo e a mesma data de solicitação para 4 sessões enviadas juntas. Atendimentos sem os pré-requisitos ficam de fora, e o sistema informa quais foram.

### Painel e consulta (US7)

- **RF32.** A tela inicial agrupa os atendimentos por pendência, mostrando a quantidade e o valor pago em cada grupo:
  - Aguardando pagamento;
  - Aguardando recibo;
  - Pronto para solicitar;
  - Aguardando reembolso.
- **RF33.** No grupo Aguardando reembolso, cada atendimento mostra o protocolo e os dias decorridos desde a solicitação. A lista é ordenada do mais antigo para o mais recente.
- **RF34.** A tela inicial mostra também:
  - o total a receber (valor pago dos atendimentos em Aguardando reembolso);
  - o total reembolsado no mês atual e no ano, pela data do crédito;
  - os encaminhamentos que vencem nos próximos 15 dias.
- **RF35.** A lista de atendimentos mostra data, paciente, profissional, valor pago, status e, quando houver, valor reembolsado. Ela é ordenada da sessão mais recente para a mais antiga.
- **RF36.** A lista pode ser filtrada por status, paciente, profissional e intervalo de datas. O total pago e o total reembolsado dos itens filtrados aparecem junto.

## 8. Requisitos não funcionais

- **RNF01. Privacidade (LGPD):** os documentos contêm dados sensíveis de saúde (CID, CPF, laudos).
  - Um usuário nunca acessa dados ou arquivos de outro, nem adivinhando IDs ou URLs.
  - Arquivos só são entregues a usuários autenticados, por links temporários ou por streaming autenticado. Nunca ficam em URLs públicas.
  - Ao excluir a conta, todos os dados e arquivos do usuário são apagados.
- **RNF02. Segurança:** senhas são guardadas com hash forte, e as sessões expiram.
- **RNF03. Precisão:** valores são armazenados em centavos inteiros, conforme a Constituição III.
- **RNF04. Mobile first:** todas as telas funcionam a partir de 360 px de largura. Anexar um documento a um atendimento existente leva no máximo 3 toques a partir do atendimento.
- **RNF05. Idioma:** a interface é em pt-BR, com datas `dd/mm/aaaa`, horas `HH:mm` e valores `R$ 1.234,56`.
- **RNF06. Acessibilidade:** formulários navegáveis por teclado, com rótulos e mensagens de erro associadas aos campos.

## 9. Critérios de aceite

| ID | Dado que | Quando | Então |
| --- | --- | --- | --- |
| CA01 | sou visitante | tento abrir a lista de atendimentos | sou redirecionado para o login |
| CA02 | já existe conta com o e-mail X | tento me cadastrar com X | vejo um erro e a conta não é criada |
| CA03 | o profissional P tem valor padrão de R$ 250,00 | registro um atendimento com P | o valor vem preenchido com R$ 250,00 |
| CA04 | registro um atendimento com data de amanhã | salvo | ele fica como Agendado |
| CA05 | registro um atendimento com data de ontem | salvo | ele fica como Aguardando pagamento |
| CA06 | um atendimento está em Aguardando pagamento sem comprovante | tento avançar | o avanço é bloqueado e vejo "falta o comprovante de pagamento" |
| CA07 | um atendimento em Aguardando recibo tem recibo, mas nenhum encaminhamento | avanço | ele vai para Pronto para solicitar |
| CA08 | um encaminhamento do mesmo paciente venceu em 01/03 | vinculo a uma sessão de 10/03 | ele não é sugerido e, se escolhido mesmo assim, vejo um aviso de vencimento |
| CA09 | um encaminhamento está vinculado a 3 sessões | tento excluí-lo | a exclusão é bloqueada |
| CA10 | um atendimento está Pronto para solicitar | avanço sem informar o protocolo | o avanço é bloqueado |
| CA11 | 4 atendimentos estão Prontos para solicitar | avanço os 4 com o protocolo 123 | os 4 ficam em Aguardando reembolso com o protocolo 123 |
| CA12 | um atendimento de R$ 300,00 está em Aguardando reembolso | marco como Reembolsado com R$ 180,00 | ele mostra diferença de R$ 120,00 (60% reembolsado) |
| CA13 | um atendimento de R$ 300,00 está em Aguardando reembolso | informo R$ 350,00 de reembolso | vejo um erro de valor |
| CA14 | um atendimento está Negado | reenvio | ele volta para Pronto para solicitar, sem protocolo |
| CA15 | um atendimento foi solicitado há 20 dias | abro a tela inicial | ele aparece em Aguardando reembolso com "20 dias" |
| CA16 | um atendimento está Reembolsado | desfaço a última mudança | ele volta para Aguardando reembolso, sem data de crédito nem valor reembolsado |
| CA17 | o profissional P tem atendimentos | tento excluí-lo | a exclusão é bloqueada e posso inativá-lo |
| CA18 | o usuário B tem o atendimento N com um recibo | eu (usuário A) acesso a URL do atendimento N ou do recibo | recebo "não encontrado" |
| CA19 | anexo um arquivo de 15 MB ou um .docx | tento salvar | vejo um erro de tamanho ou de formato |
| CA20 | um recibo está vinculado às sessões de 03/03 e 10/03 | removo o recibo da sessão de 03/03 | ele continua na sessão de 10/03 |
| CA21 | cadastrei a filha Ana como dependente | registro um atendimento para Ana | só são sugeridos encaminhamentos de Ana, e filtrar a lista por Ana mostra esse atendimento |
| CA22 | estou logado | excluo minha conta confirmando a senha | não consigo mais entrar e meus arquivos não podem mais ser baixados |

## 10. Decisões herdadas da versão anterior

Estas decisões valem também para o domínio médico:

| Decisão | Origem |
| --- | --- |
| Uso pessoal: cada usuário só vê os próprios dados. | Resposta inicial |
| Banco de dados com login por e-mail e senha, sem recuperação de senha no MVP. | Respostas anteriores |
| Reembolso parcial: registrar o valor efetivamente recebido. | Resposta anterior |
| Só o status atual e as datas das etapas, sem histórico completo. Desfazer a última mudança. | Resposta anterior |
| Uma única operadora por usuário. | Adotado por padrão |
| Sem exportação no MVP. | Resposta anterior |

## 11. Clarificações resolvidas (2026-12-11)

| # | Pergunta | Decisão |
| --- | --- | --- |
| 1 | Validade do encaminhamento | Só data final (RF13). |
| 2 | Encaminhamento obrigatório? | Não. É opcional e não bloqueia etapas (RF19). |
| 3 | Documento para várias sessões? | Sim, um arquivo vinculado a vários atendimentos (RF24). |
| 4 | Exclusão de conta no MVP? | Sim (RF04, RNF01). |
| 5 | Dependentes? | Sim. Cada atendimento indica o paciente (RF05–RF07, RF17). |

### Revisão (2026-12-14)

| # | Pergunta | Decisão |
| --- | --- | --- |
| 6 | Limite de tamanho dos arquivos | 4 MB por arquivo, e não mais 10 MB (RF20). A hospedagem escolhida (Vercel) aceita no máximo 4,5 MB por requisição, e os arquivos passam a ser guardados no banco de dados. Para que fotos de celular continuem cabendo, elas são reduzidas no aparelho antes do envio. |
