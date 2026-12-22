# Boards

Uma aplicacao de desktop para criar moodboards. Cada utilizador tem contas, pode criar boards e adicionar itens (com imagens e tags) por cada board

Feita com Electron no cliente, Node.js (http nativo) no servidor e MongoDB para guardar os dados.

![imagem da app](docs/screenshot.png)

## Como correr

Instalar o pnpm
```bash
pnpm install
```
### 1. Arrancar o MongoDB localmente
```bash
mongod --port 27017 --dbpath <pasta-onde-guardar-os-dados>
```
### 2. Preencher a base de dados com dados de exemplo
```bash
pnpm run demo-data
```
### 3. Arrancar o servidor
```bash
pnpm run server
```
O servidor corre em http://localhost:3000.

### 4. Arrancar a aplicacao Electron

```bash
pnpm run client
```

## Servidor live

- URL:

## API

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | /registo | Criar conta (nome, email, password) e fazer login |
| POST | /login | Fazer login (email, password) |
| GET | /boards | Listar as boards do utilizador (requer login) |
| POST | /boards | Criar uma board |
| DELETE | /boards/:id | Apagar uma board |
| GET | /boards/:id/items | Listar itens de uma board (suporta filtros por tag e procura) |
| POST | /boards/:id/items | Adicionar um item a uma board |
| PUT | /items/:id | Editar um item |
| DELETE | /items/:id | Apagar um item |


## Divisão de tarefas

- **Tiago** - ligar o cliente ao servidor do DEI; cliente numa só página; boards do utilizador, registo de conta e sessão; correções nos items e pesquisa , campos de link e descrição , ligação ao MongoDB, script de dados de exemplo , rotas da API
- **Miguel** - setup do projeto, página base , login simples , cartões a partir dos dados ,adicionar , editar e remover items , imagens e tags
