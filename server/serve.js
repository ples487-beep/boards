import http from "node:http";
import crypto from "node:crypto";
import {
  client,
  criarUtilizador, verificarLogin,
  criarBoard, getBoards, getBoard, apagarBoard,
  criarItem, getItems, getItem, atualizarItem, apagarItem,
} from "./database.js";

const PORT = 3000;

// token -> id do utilizador (ao reiniciar o servidor é preciso voltar a fazer login)
const sessoes = new Map();

const server = http.createServer(async (req, res) => {
  console.log(`Pedido recebido: ${req.method} ${req.url}`);

  // permite que a janela do electron faça pedidos ao servidor
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
  if (req.method === "OPTIONS") return res.writeHead(204).end();

  try {
    enviar(res, 200, await responder(req));
  } catch (erro) {
    tratarErro(res, erro);
  }
});

async function responder(req) {
  const url = new URL(req.url, "http://localhost");
  const [, recurso, id, subRecurso] = url.pathname.split("/");

  // por exemplo: "GET /boards/:id/items"
  let rota = `${req.method} /${recurso}`;
  if (id) rota += "/:id";
  if (subRecurso) rota += `/${subRecurso}`;

  // rotas públicas
  switch (rota) {
    case "GET /":
      return { mensagem: "Ola do servidor Boards!" };

    case "POST /registo": {
      const { nome, email, password } = await lerDados(req);
      if (!nome || !email || !password) throw criarErro(400, "Nome, email e password são obrigatórios");

      await criarUtilizador(String(nome), String(email), String(password));
      return await iniciarSessao(email, password);
    }

    case "POST /login": {
      const { email, password } = await lerDados(req);
      return await iniciarSessao(email, password);
    }
  }

  // a partir daqui é preciso ter login feito
  const utilizadorId = sessoes.get(req.headers.authorization);
  if (!utilizadorId) throw criarErro(401, "É preciso fazer login");

  switch (rota) {
    case "GET /boards":
      return await getBoards(utilizadorId);

    case "POST /boards": {
      const boardId = await criarBoard(utilizadorId, await lerDados(req));
      return await getBoard(boardId, utilizadorId);
    }

    case "DELETE /boards/:id":
      await verificarBoard(id, utilizadorId);
      await apagarBoard(id);
      return { mensagem: "Board apagada" };

    case "GET /boards/:id/items":
      await verificarBoard(id, utilizadorId);
      return await getItems(id, url.searchParams.get("tag"), url.searchParams.get("procura"));

    case "POST /boards/:id/items": {
      await verificarBoard(id, utilizadorId);
      const itemId = await criarItem(id, await lerDados(req));
      return await getItem(itemId);
    }

    case "PUT /items/:id":
      await verificarItem(id, utilizadorId);
      await atualizarItem(id, await lerDados(req));
      return await getItem(id);

    case "DELETE /items/:id":
      await verificarItem(id, utilizadorId);
      await apagarItem(id);
      return { mensagem: "Item apagado" };
  }

  throw criarErro(404, "A rota não existe");
}

async function iniciarSessao(email, password) {
  const utilizador = await verificarLogin(String(email), String(password));
  if (!utilizador) throw criarErro(401, "Email ou password errados");

  const token = crypto.randomBytes(32).toString("hex");
  sessoes.set(token, utilizador._id);

  return { token: token, utilizador: utilizador };
}

// cada utilizador só pode mexer nas suas boards e nos items delas
async function verificarBoard(boardId, utilizadorId) {
  const board = await getBoard(boardId, utilizadorId);
  if (!board) throw criarErro(404, "A board não existe");
}

async function verificarItem(itemId, utilizadorId) {
  const item = await getItem(itemId);
  if (!item || !await getBoard(item.boardId, utilizadorId)) throw criarErro(404, "O item não existe");
}

async function lerDados(req) {
  let texto = "";
  req.setEncoding("utf8");
  for await (const parte of req) texto += parte;

  const dados = JSON.parse(texto);
  if (!dados || typeof dados !== "object") throw criarErro(400, "Os dados enviados não são válidos");

  return dados;
}

function enviar(res, estado, dados) {
  res.writeHead(estado, { "Content-Type": "application/json" });
  res.end(JSON.stringify(dados));
}

function criarErro(estado, mensagem) {
  const erro = new Error(mensagem);
  erro.estado = estado;
  return erro;
}

function tratarErro(res, erro) {
  if (erro.estado) return enviar(res, erro.estado, { erro: erro.message });
  if (erro.code === 11000) return enviar(res, 409, { erro: "Já existe uma conta com esse email" });

  // 121 = recusado pela validação do MongoDB, SyntaxError = JSON mal escrito, BSONError = id inválido
  if (erro.code === 121 || erro.name === "SyntaxError" || erro.name === "BSONError") {
    return enviar(res, 400, { erro: "Os dados enviados não são válidos" });
  }

  console.error(erro);
  enviar(res, 500, { erro: "Erro no servidor" });
}

async function main() {
  await client.connect();
  server.listen(PORT, () => {
    console.log(`Servidor a correr em http://localhost:${PORT}`);
  });
}

main();
