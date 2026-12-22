# Boards

Uma aplicação de desktop para criar moodboards. Cada utilizador tem a sua conta, cria as suas boards e guarda nelas notas, links e imagens, organizados com tags.

Feita com Electron no cliente, Node.js (http nativo) no servidor e MongoDB para guardar os dados.

![Uma board com notas, links e uma imagem](docs/screenshot.png)

O que se pode fazer:

- criar conta, fazer login e manter a sessão ao voltar a abrir a aplicação;
- criar várias boards;
- adicionar, editar e apagar items com título, descrição, link, imagem e tags;
- clicar num item para o ver por completo;
- filtrar por tag e pesquisar dentro de uma board.

## Correr a aplicação

É preciso ter o [Node.js](https://nodejs.org) e o [pnpm](https://pnpm.io) instalados.

```bash
git clone https://github.com/ples487-beep/boards.git
cd boards
pnpm install
pnpm client
```

Na primeira vez, o Electron é descarregado e a janela demora um pouco mais a abrir.

A aplicação liga-se automaticamente ao servidor do DEI. **É preciso estar na rede do DEI ou ter a VPN do DEI ligada**; sem isso aparece a mensagem "Não foi possível ligar ao servidor".

Pode criar-se uma conta nova ou usar a conta de demonstração, que já tem duas boards: `ana@exemplo.com`, com a password `teste123`.

## Servidor

O servidor está alojado na máquina do grupo no DEI: **http://web-dev-grupo12.dei.uc.pt:3000** (só abre na rede do DEI ou com a VPN).

### API

Os dados são enviados e recebidos em JSON. O registo e o login devolvem um `token`, que tem de ir no cabeçalho `Authorization` das rotas que precisam de login.

| Método | Rota | Descrição | Dados enviados | Login |
|--------|------|-----------|----------------|:-----:|
| GET | `/` | Confirma que o servidor está a funcionar | | |
| POST | `/registo` | Cria uma conta e faz login | `nome`, `email`, `password` | |
| POST | `/login` | Faz login | `email`, `password` | |
| GET | `/boards` | Lista as boards do utilizador | | Sim |
| POST | `/boards` | Cria uma board | `nome`, `descricao` | Sim |
| DELETE | `/boards/:id` | Apaga uma board e os seus items | | Sim |
| GET | `/boards/:id/items` | Lista os items de uma board. Aceita os filtros `?tag=` e `?procura=` | | Sim |
| POST | `/boards/:id/items` | Adiciona um item a uma board | `tipo`, `titulo`, `conteudo`, `link`, `imagem`, `tags` | Sim |
| PUT | `/items/:id` | Edita um item (só os campos enviados) | os mesmos do item | Sim |
| DELETE | `/items/:id` | Apaga um item | | Sim |

O `tipo` de um item pode ser `nota`, `link`, `imagem`, `musica` ou `artigo`.

Quando algo corre mal, a resposta é `{ "erro": "mensagem" }` com o estado 400 (dados inválidos), 401 (sem login), 404 (não existe), 409 (email já registado) ou 500 (erro no servidor).

## Correr o servidor localmente

É preciso ter também o [MongoDB](https://www.mongodb.com/try/download/community) instalado. Os comandos correm na pasta do projeto, depois do `pnpm install`.

1. Arrancar o MongoDB na porta 6000 e deixar o terminal aberto:

   ```bash
   mkdir .mongo-data
   mongod --port 6000 --dbpath .mongo-data
   ```

2. Noutro terminal, criar as coleções e os dados de exemplo:

   ```bash
   pnpm demo-data
   ```

3. Arrancar o servidor, que fica em http://localhost:3000:

   ```bash
   pnpm server
   ```

4. Para a aplicação usar este servidor em vez do servidor do DEI, mudar a constante `SERVIDOR`, no início do `client/main.js`, para `http://localhost:3000`. Depois, noutro terminal:

   ```bash
   pnpm client
   ```

## Estrutura do projeto

| Ficheiro | O que faz |
|----------|-----------|
| `client/electron.js` | Abre a janela do Electron |
| `client/main.html`, `main.css`, `main.js` | A página única da aplicação |
| `server/serve.js` | Servidor http e rotas da API |
| `server/database.js` | Ligação ao MongoDB e funções das coleções |
| `server/demo-data.js` | Cria as coleções e os dados de exemplo |

## Divisão de tarefas

| Tiago | Miguel |
|-------|--------|
| Ligação ao MongoDB e funções da base de dados | Setup do projeto e janela do Electron |
| Script das coleções e dos dados de exemplo | Design da página principal e do login |
| Servidor e rotas da API | Cartões criados a partir dos dados |
| Registo de conta, login e sessão no cliente | Adicionar, editar e apagar items |
| Cliente numa só página e criação de boards | Imagens nos items |
| Alojamento no servidor do DEI | Tags e filtro por tag |
| Pesquisa e correções nos items | Início do README |
| Campos de descrição e link, e abrir um item | |
