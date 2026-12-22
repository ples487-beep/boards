# Boards

Uma aplicação de desktop para criar moodboards. Cada utilizador tem a sua conta, cria as suas boards e guarda nelas notas, links e imagens, organizados com tags.

Feita com Electron no cliente, Node.js (http nativo) no servidor e MongoDB para guardar os dados.

![Uma board com um tema de cor personalizada e items de várias cores](docs/print-app-cores.webp)

O que se pode fazer:

- criar conta, fazer login e manter a sessão ao voltar a abrir a aplicação;
- criar várias boards;
- adicionar, editar e apagar items com título, descrição, link, imagem e tags;
- clicar num item para o ver por completo;
- filtrar por tag e pesquisar dentro de uma board;
- escolher o tema da aplicação (Light, Dark ou uma cor à escolha), que fica guardado na conta;
- dar uma cor a cada item.

## Correr a aplicação

A aplicação liga-se automaticamente ao servidor do DEI, onde o servidor Node e o MongoDB já estão a correr. Não é preciso arrancar mais nada.

### 1. Ligar à rede do DEI

É preciso estar na rede do DEI ou ter a [VPN do DEI](https://helpdesk.dei.uc.pt/configs/eduvpn/) ligada. Sem isso aparece a mensagem "Could not connect to the server".

### 2. Instalar

É preciso ter o [Node.js](https://nodejs.org). O pnpm instala-se com `npm install -g pnpm`.

```bash
git clone https://github.com/ples487-beep/boards.git
cd boards
pnpm install
```

### 3. Abrir a aplicação

```bash
pnpm client
```

Na primeira vez, o Electron é descarregado e a janela demora um pouco mais a abrir.

Pode criar-se uma conta nova ou usar a conta de demonstração, que já tem duas boards:

- email: `ana@exemplo.com`
- password: `teste123`

## Servidor do DEI

O servidor está alojado na máquina do grupo no DEI: **http://web-dev-grupo12.dei.uc.pt:3000** (só abre na rede do DEI ou com a VPN).

Este endereço é o da API, que a aplicação usa para ir buscar e guardar os dados. Aberto no browser, mostra apenas uma mensagem a confirmar que o servidor está a funcionar.

### API

Os dados são enviados e recebidos em JSON. O registo e o login devolvem um `token`, que tem de ir no cabeçalho `Authorization` das rotas que precisam de login.

| Método | Rota | Descrição | Dados enviados | Login |
|--------|------|-----------|----------------|:-----:|
| GET | `/` | Confirma que o servidor está a funcionar | | |
| POST | `/registo` | Cria uma conta e faz login | `nome`, `email`, `password` | |
| POST | `/login` | Faz login | `email`, `password` | |
| GET | `/tema` | Devolve o tema do utilizador | | Sim |
| PUT | `/tema` | Guarda o tema do utilizador | `tema` (`light`, `dark` ou `custom`), `corTema` (ex.: `#31506b`) | Sim |
| GET | `/boards` | Lista as boards do utilizador | | Sim |
| POST | `/boards` | Cria uma board | `nome`, `descricao` | Sim |
| DELETE | `/boards/:id` | Apaga uma board e os seus items | | Sim |
| GET | `/boards/:id/items` | Lista os items de uma board. Aceita os filtros `?tag=` e `?procura=` | | Sim |
| POST | `/boards/:id/items` | Adiciona um item a uma board | `tipo`, `titulo`, `conteudo`, `link`, `imagem`, `cor`, `tags` | Sim |
| PUT | `/items/:id` | Edita um item (só os campos enviados) | os mesmos do item | Sim |
| DELETE | `/items/:id` | Apaga um item | | Sim |

O `tipo` de um item pode ser `nota`, `link`, `imagem`, `musica` ou `artigo`.

Quando algo corre mal, a resposta é `{ "erro": "mensagem" }` com o estado 400 (dados inválidos), 401 (sem login), 404 (não existe), 409 (email já registado) ou 500 (erro no servidor).

## Correr tudo localmente

Só é necessário para desenvolver ou testar sem o servidor do DEI. É preciso ter também o [MongoDB](https://www.mongodb.com/try/download/community) instalado. Os comandos correm na pasta do projeto, depois do `pnpm install`.

### 1. Arrancar o MongoDB

O servidor procura o MongoDB na porta 6000. Este terminal fica aberto.

```bash
mkdir .mongo-data
mongod --port 6000 --dbpath .mongo-data
```

### 2. Criar os dados de exemplo

Noutro terminal:

```bash
pnpm demo-data
```

### 3. Arrancar o servidor

```bash
pnpm server
```

O servidor fica em http://localhost:3000. Este terminal também fica aberto.

### 4. Ligar a aplicação ao servidor local

No início do `client/main.js`, mudar a constante `SERVIDOR` para `http://localhost:3000`. Depois, noutro terminal:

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
| Alojamento no servidor do DEI | Imagens nos items |
| Campos de descrição e link, e abrir um item | Tags e filtro por tag |
| README | README |
