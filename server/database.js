import crypto from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";

export const client = new MongoClient("mongodb://localhost:6000");
export const db = client.db("projeto_boards");

export const utilizadores = db.collection("utilizador");
export const boards = db.collection("boards");
export const items = db.collection("items");

// Utilizadores
export async function criarUtilizador(nome, email, password) {
  if (!nome || !email || !password) {
    throw new Error("Nome, email e password são obrigatórios");
  }

  const salt = crypto.randomBytes(16).toString("hex");
  const resultado = await utilizadores.insertOne({
    nome: nome,
    email: email.trim().toLowerCase(),
    password: salt + ":" + gerarHash(password, salt),
  });

  return resultado.insertedId;
}

export async function verificarLogin(email, password) {
  const utilizador = await utilizadores.findOne({ email: email.trim().toLowerCase() });
  if (!utilizador) return null;

  const [salt, hash] = utilizador.password.split(":");
  if (gerarHash(password, salt) !== hash) return null;

  return { _id: utilizador._id, nome: utilizador.nome, email: utilizador.email };
}

function gerarHash(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString("hex");
}

// Boards
export async function criarBoard(utilizadorId, dados) {
  const dono = await utilizadores.findOne({ _id: new ObjectId(utilizadorId) });
  if (!dono) throw new Error("O utilizador não existe");

  const resultado = await boards.insertOne({
    utilizadorId: dono._id,
    nome: dados.nome,
    fundo: dados.fundo || "",
    fonte: dados.fonte || "",
  });

  return resultado.insertedId;
}

export async function getBoards(utilizadorId) {
  return await boards.find({ utilizadorId: new ObjectId(utilizadorId) }).toArray();
}

export async function apagarBoard(boardId) {
  // os items não podem ficar sem board
  await items.deleteMany({ boardId: new ObjectId(boardId) });
  await boards.deleteOne({ _id: new ObjectId(boardId) });
}

// Items
export async function criarItem(boardId, dados) {
  const board = await getBoard(boardId);

  // o item novo fica no fim da board
  const ultimo = await items.findOne({ boardId: board._id }, { sort: { ordem: -1 } });
  const resultado = await items.insertOne({
    boardId: board._id,
    tipo: dados.tipo,
    titulo: dados.titulo,
    conteudo: dados.conteudo || "",
    link: dados.link || "",
    cor: dados.cor || "",
    tamanho: dados.tamanho || "normal",
    ordem: ultimo ? ultimo.ordem + 1 : 1,
    tags: dados.tags || [],
  });

  return resultado.insertedId;
}

export async function getItems(boardId) {
  return await items.find({ boardId: new ObjectId(boardId) }).sort({ ordem: 1 }).toArray();
}

export async function getItemsPorTag(boardId, tag) {
  return await items.find({ boardId: new ObjectId(boardId), tags: tag }).sort({ ordem: 1 }).toArray();
}

export async function procurarItems(boardId, texto) {
  // impede que caracteres como "." ou "(" sejam lidos como parte da expressão regular
  const procura = new RegExp(texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

  return await items.find({
    boardId: new ObjectId(boardId),
    $or: [{ titulo: procura }, { conteudo: procura }, { tags: procura }],
  }).sort({ ordem: 1 }).toArray();
}

export async function atualizarItem(itemId, dados) {
  const campos = { ...dados };
  delete campos._id; // o _id não pode ser alterado

  if (campos.boardId) {
    const board = await getBoard(campos.boardId);
    campos.boardId = board._id;
  }

  await items.updateOne({ _id: new ObjectId(itemId) }, { $set: campos });
}

export async function apagarItem(itemId) {
  await items.deleteOne({ _id: new ObjectId(itemId) });
}

async function getBoard(boardId) {
  const board = await boards.findOne({ _id: new ObjectId(boardId) });
  if (!board) throw new Error("A board não existe");

  return board;
}
