// troca entre a interface principal, o login e o registo, sem sair do main.html

const SERVIDOR = "http://10.17.0.242:3000";

const paginaPrincipal = document.getElementById("pagina-principal");
const paginaLogin = document.getElementById("pagina-login");
const paginaRegisto = document.getElementById("pagina-registo");

// áreas da parte principal: só uma está visível de cada vez
const semSessao = document.getElementById("sem-sessao");
const semBoards = document.getElementById("sem-boards");
const criarBoard = document.getElementById("criar-board");
const boardVazia = document.getElementById("board-vazia");
const grid = document.getElementById("grid");

const boardList = document.getElementById("board-list");
const boardTitle = document.getElementById("board-title");
const pesquisa = document.getElementById("pesquisa");
const boardForm = document.getElementById("board-form");
const loginForm = document.getElementById("login-form");
const registoForm = document.getElementById("registo-form");
const contaNome = document.getElementById("conta-nome");
const logoutBtn = document.getElementById("logout-btn");

// sessão: o token e o utilizador dados pelo servidor (a password nunca é guardada)
let token = null;
let utilizador = null;
let boards = [];
let boardAtual = null;
let itemsAtuais = [];
let areaAtual = semSessao;
let areaAnterior = semSessao;

// Temas: as cores de cada um estão no main.css
const contaBtn = document.getElementById("conta-btn");
const temaMenu = document.getElementById("tema-menu");
const temaErro = document.getElementById("tema-erro");
const corTemaInput = document.getElementById("cor-tema");
const COR_TEMA_INICIAL = "#31506b";

// diz se uma cor é clara (pede texto escuro) ou escura (pede texto claro)
// os pesos existem porque o olho vê o verde mais claro do que o vermelho e o azul
function corClara(cor) {
  const vermelho = parseInt(cor.slice(1, 3), 16) / 255;
  const verde = parseInt(cor.slice(3, 5), 16) / 255;
  const azul = parseInt(cor.slice(5, 7), 16) / 255;
  return 0.2126 * vermelho ** 2.2 + 0.7152 * verde ** 2.2 + 0.0722 * azul ** 2.2 > 0.18;
}

// só muda o aspeto; o Custom parte do tema claro ou do escuro, conforme a cor escolhida
function aplicarTema(tema, corTema) {
  const pagina = document.documentElement;
  const custom = tema === "custom";

  pagina.classList.toggle("tema-custom", custom);
  if (custom) {
    pagina.dataset.tema = corClara(corTema) ? "light" : "dark";
    pagina.style.setProperty("--fundo", corTema);
  } else {
    pagina.dataset.tema = tema;
    pagina.style.removeProperty("--fundo");
  }

  corTemaInput.value = corTema;
  for (const opcao of ["light", "dark", "custom"]) {
    document.getElementById("tema-" + opcao).classList.toggle("active", opcao === tema);
  }
}

// aplica o tema e guarda-o na conta do utilizador
async function escolherTema(tema) {
  const corTema = corTemaInput.value;
  aplicarTema(tema, corTema);
  mostrarErroTema("");

  try {
    await pedido("PUT", "/tema", { tema: tema, corTema: corTema });
    utilizador.tema = tema;
    utilizador.corTema = corTema;
    guardarSessao();
  } catch (falha) {
    if (!token) return; // a sessão terminou entretanto
    mostrarErroTema("Theme not saved: " + falha.message);
    temaMenu.hidden = false;
  }
}

function mostrarErroTema(mensagem) {
  temaErro.textContent = mensagem;
  temaErro.hidden = !mensagem;
}

// o tema guardado na conta pode ter sido mudado noutro computador
async function atualizarTema() {
  try {
    const guardado = await pedido("GET", "/tema");
    utilizador.tema = guardado.tema;
    utilizador.corTema = guardado.corTema;
    guardarSessao();
    aplicarTema(utilizador.tema, utilizador.corTema || COR_TEMA_INICIAL);
  } catch {
    // sem resposta, fica o último tema conhecido: não é razão para terminar a sessão
  }
}

function mostrarPagina(pagina) {
  paginaPrincipal.hidden = pagina !== paginaPrincipal;
  paginaLogin.hidden = pagina !== paginaLogin;
  paginaRegisto.hidden = pagina !== paginaRegisto;
}

function mostrarArea(area) {
  for (const elemento of [semSessao, semBoards, criarBoard, boardVazia, criarItem, editarItem, grid]) {
    elemento.hidden = elemento !== area;
  }
  areaAtual = area;
}

// pedidos ao servidor (recebe e envia JSON)
async function pedido(metodo, caminho, dados) {
  let resposta;
  try {
    resposta = await fetch(SERVIDOR + caminho, {
      method: metodo,
      headers: { "Content-Type": "application/json", Authorization: token || "" },
      body: dados ? JSON.stringify(dados) : undefined,
      signal: AbortSignal.timeout(10000), // desiste se o servidor não responder em 10 segundos
    });
  } catch {
    throw new Error("Could not connect to the server");
  }

  let resultado;
  try {
    resultado = await resposta.json();
  } catch {
    throw new Error("Unexpected response from the server");
  }

  // o token deixou de ser válido (por exemplo, o servidor foi reiniciado)
  if (resposta.status === 401 && token) {
    terminarSessao();
    document.getElementById("login-erro").textContent = "Your session has ended, please log in again";
    throw new Error("Your session has ended, please log in again");
  }

  if (!resposta.ok) throw new Error(resultado.erro || "Unexpected response from the server");

  return resultado;
}

// Sessão
async function iniciarSessao(dados) {
  if (!dados || !dados.token || !dados.utilizador || !dados.utilizador.nome) {
    throw new Error("Unexpected response from the server");
  }

  token = dados.token;
  utilizador = dados.utilizador;
  guardarSessao();
  aplicarTema(utilizador.tema || "dark", utilizador.corTema || COR_TEMA_INICIAL);

  contaNome.textContent = utilizador.nome;
  logoutBtn.hidden = false;
  mostrarPagina(paginaPrincipal);

  try {
    await carregarBoards();
    await atualizarTema();
  } catch (falha) {
    terminarSessao();
    document.getElementById("login-erro").textContent = falha.message;
  }
}

// só o necessário para retomar a sessão: o token, o nome a mostrar e o tema
function guardarSessao() {
  const { nome, tema, corTema } = utilizador;
  localStorage.setItem("sessao", JSON.stringify({ token: token, utilizador: { nome: nome, tema: tema, corTema: corTema } }));
}

// apaga tudo o que era do utilizador e volta ao login
function terminarSessao() {
  token = null;
  utilizador = null;
  boards = [];
  boardAtual = null;
  itemsAtuais = [];
  localStorage.removeItem("sessao");

  contaNome.textContent = "Log in";
  logoutBtn.hidden = true;
  boardList.innerHTML = "";
  boardTitle.textContent = "";
  grid.innerHTML = "";
  pesquisa.value = "";
  tagAtiva = "";
  desenharFiltroTags([]);

  for (const form of [loginForm, registoForm, boardForm, itemForm, editarForm]) form.reset();
  for (const id of ["login-erro", "registo-erro", "board-erro", "item-erro", "editar-erro"]) {
    document.getElementById(id).textContent = "";
  }

  temaMenu.hidden = true;
  mostrarErroTema("");
  aplicarTema("dark", COR_TEMA_INICIAL);
  itemAberto.close();

  areaAnterior = semSessao;
  mostrarArea(semSessao);
  mostrarPagina(paginaLogin);
}

// ao abrir a aplicação, recupera a sessão guardada (se existir)
async function recuperarSessao() {
  const sessaoGuardada = localStorage.getItem("sessao");
  if (!sessaoGuardada) return;

  try {
    await iniciarSessao(JSON.parse(sessaoGuardada));
  } catch {
    terminarSessao();
  }
}

// Boards
async function carregarBoards(boardId) {
  boards = await pedido("GET", "/boards");

  const board = boards.find((board) => board._id === boardId) || boards[0];
  if (board) {
    await abrirBoard(board);
  } else {
    boardAtual = null;
    boardTitle.textContent = "";
    mostrarListaBoards();
    mostrarArea(semBoards);
  }
}

function mostrarListaBoards() {
  boardList.innerHTML = "";

  for (const board of boards) {
    const botao = document.createElement("button");
    botao.textContent = board.nome;
    botao.classList.toggle("active", board === boardAtual);
    botao.addEventListener("click", () => abrirBoard(board));

    const item = document.createElement("li");
    item.append(botao);
    boardList.append(item);
  }
}

async function abrirBoard(board) {
  boardAtual = board;
  boardTitle.textContent = board.nome;
  mostrarListaBoards();

  const items = await pedido("GET", `/boards/${board._id}/items`);
  // items antigos: a imagem ou o link estavam no conteudo, que agora é só a descrição
  for (const item of items) {
    if (item.conteudo.startsWith("data:")) item.imagem = item.conteudo;
    if (item.conteudo === item.imagem || item.conteudo === item.link) item.conteudo = "";
  }

  itemsAtuais = items;
  tagAtiva = "";
  pesquisa.value = "";
  desenharFiltroTags(items);
  if (items.length === 0) return mostrarArea(boardVazia);

  mostrarItens(items);
  mostrarArea(grid);
}

// cria o cartão de um item
function criarCartaoItem(item) {
  const card = document.createElement("div");
  card.className = "card";
  pintarItem(card, item.cor);

  // o stopPropagation, mais abaixo, evita que o link e o botão de editar também abram o item
  card.addEventListener("click", () => abrirItem(item));

  // botão de editar no canto superior direito
  const editar = document.createElement("button");
  editar.className = "card-editar";
  const icone = document.createElement("img");
  icone.src = "icon/edit_icon.svg";
  icone.alt = "Edit";
  editar.append(icone);
  editar.addEventListener("click", (evento) => {
    evento.stopPropagation();
    abrirEditarItem(item);
  });
  card.append(editar);

  const titulo = document.createElement("h2");
  titulo.textContent = item.titulo;
  card.append(titulo);

  if (item.conteudo) {
    const conteudo = document.createElement("p");
    conteudo.textContent = item.conteudo;
    card.append(conteudo);
  }

  if (imagemDoItem(item)) {
    const imagem = document.createElement("img");
    imagem.src = imagemDoItem(item);
    imagem.alt = item.titulo;
    card.append(imagem);
  }

  if (item.link) {
    const ligacao = document.createElement("a");
    ligacao.className = "card-link";
    ligacao.href = item.link;
    ligacao.target = "_blank";
    ligacao.rel = "noopener";
    ligacao.textContent = item.link;
    ligacao.addEventListener("click", (evento) => evento.stopPropagation());
    card.append(ligacao);
  }

  if ((item.tags || []).length) {
    const linhaTags = document.createElement("div");
    linhaTags.className = "card-tags";
    mostrarTags(linhaTags, item.tags);
    card.append(linhaTags);
  }

  return card;
}

// a imagem escolhida no computador ou, se não houver, a do link
function imagemDoItem(item) {
  return item.imagem || (item.tipo === "imagem" ? item.link : "");
}

function mostrarTags(elemento, tags) {
  elemento.innerHTML = "";
  for (const tag of tags) {
    const etiqueta = document.createElement("span");
    etiqueta.className = "card-tag";
    etiqueta.textContent = tag;
    elemento.append(etiqueta);
  }
}

// cores que se podem dar a um item ("" é a cor normal do tema)
const CORES_ITEM = [
  { nome: "No color", cor: "" },
  { nome: "Yellow", cor: "#FFDD4A" },
  { nome: "Salmon", cor: "#FFB3A0" },
  { nome: "Pink", cor: "#F7C1DC" },
  { nome: "Lilac", cor: "#CFC4FA" },
  { nome: "Light blue", cor: "#9BFBFB" },
  { nome: "Green", cor: "#B4E6A8" },
  { nome: "Cream", cor: "#F1EFE7" },
  { nome: "Navy", cor: "#20213A" },
  { nome: "Dark green", cor: "#1F3029" },
];

// pinta só este elemento (o cartão ou o item aberto), sem mexer no tema
function pintarItem(elemento, cor) {
  elemento.classList.toggle("com-cor", Boolean(cor));
  if (cor) {
    elemento.dataset.tema = corClara(cor) ? "light" : "dark";
    elemento.style.setProperty("--superficie", cor);
  } else {
    delete elemento.dataset.tema;
    elemento.style.removeProperty("--superficie");
  }
}

// abre o item por cima da board, com tudo o que tem lá dentro
const itemAberto = document.getElementById("item-aberto");
let itemVisivel = null;

function abrirItem(item) {
  itemVisivel = item;
  document.getElementById("aberto-titulo").textContent = item.titulo;

  const imagem = document.getElementById("aberto-imagem");
  imagem.hidden = !imagemDoItem(item);
  imagem.src = imagemDoItem(item);

  const descricao = document.getElementById("aberto-descricao");
  descricao.hidden = !item.conteudo;
  descricao.textContent = item.conteudo;

  const ligacao = document.getElementById("aberto-link");
  ligacao.hidden = !item.link;
  ligacao.href = item.link;
  ligacao.textContent = item.link;

  mostrarTags(document.getElementById("aberto-tags"), item.tags || []);

  corPaleta.hidden = true;
  mostrarErroItem("");
  mostrarCorItem();
  itemAberto.showModal();
  itemAberto.scrollTop = 0;
}

// bolinha de cor: abre e fecha a paleta do item
const corPaleta = document.getElementById("cor-paleta");

document.getElementById("aberto-cor-btn").addEventListener("click", () => {
  corPaleta.hidden = !corPaleta.hidden;
});

for (const { nome, cor } of CORES_ITEM) {
  const botao = document.createElement("button");
  botao.className = "cor-opcao";
  botao.value = cor;
  botao.title = nome;
  botao.ariaLabel = nome;
  botao.style.backgroundColor = cor;
  botao.addEventListener("click", () => mudarCorItem(cor));
  corPaleta.append(botao);
}

// pinta o item aberto e marca a cor dele na paleta
function mostrarCorItem() {
  pintarItem(itemAberto, itemVisivel.cor);
  for (const botao of corPaleta.children) {
    botao.classList.toggle("active", botao.value === (itemVisivel.cor || ""));
  }
}

async function mudarCorItem(cor) {
  const item = itemVisivel;
  mostrarErroItem("");
  try {
    await pedido("PUT", `/items/${item._id}`, { cor: cor });
    item.cor = cor;
    mostrarCorItem();
    mostrarItens(itemsAtuais); // mantém a tag e a pesquisa que estavam ativas
  } catch (falha) {
    mostrarErroItem(falha.message);
  }
}

function mostrarErroItem(mensagem) {
  const erro = document.getElementById("aberto-erro");
  erro.textContent = mensagem;
  erro.hidden = !mensagem;
}

document.getElementById("aberto-fechar-btn").addEventListener("click", () => itemAberto.close());

document.getElementById("aberto-editar-btn").addEventListener("click", () => {
  itemAberto.close();
  abrirEditarItem(itemVisivel);
});

// guarda a área para onde o Cancelar volta (nunca outro formulário)
function guardarAreaAnterior() {
  if (![criarBoard, criarItem, editarItem].includes(areaAtual)) areaAnterior = areaAtual;
}

// o botão do centro e o "+ New board" abrem o mesmo formulário
function abrirCriarBoard() {
  if (!token) return mostrarPagina(paginaLogin);

  boardForm.reset();
  document.getElementById("board-erro").textContent = "";
  guardarAreaAnterior();

  mostrarArea(criarBoard);
  document.getElementById("board-nome").focus();
}

boardForm.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("board-erro");
  const botao = boardForm.querySelector("[type=submit]");
  if (botao.disabled) return;

  const nome = document.getElementById("board-nome").value.trim();
  const descricao = document.getElementById("board-descricao").value.trim();
  if (!nome) {
    erro.textContent = "The board needs a name";
    return;
  }

  botao.disabled = true;
  try {
    const board = await pedido("POST", "/boards", { nome: nome, descricao: descricao });
    await carregarBoards(board._id);
  } catch (falha) {
    erro.textContent = falha.message;
  } finally {
    botao.disabled = false;
  }
});

// só aceita endereços http e https, sem espaços
function linkValido(link) {
  if (link === "http://" || link === "https://" || link.includes(" ")) return false;
  return link.startsWith("http://") || link.startsWith("https://");
}

// "web, ideias" passa a ["web", "ideias"]
function lerTags(texto) {
  const tags = [];
  for (const parte of texto.split(",")) {
    const tag = parte.trim();
    if (tag) tags.push(tag);
  }
  return tags;
}

// o botão "+" abre o formulário de novo item
const criarItem = document.getElementById("criar-item");
const itemForm = document.getElementById("item-form");

document.getElementById("add-item-btn").addEventListener("click", () => {
  if (!boardAtual) return;
  itemForm.reset();
  document.getElementById("item-erro").textContent = "";
  guardarAreaAnterior();
  mostrarArea(criarItem);
  document.getElementById("item-titulo").focus();
});

itemForm.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("item-erro");
  const botao = itemForm.querySelector("[type=submit]");
  if (botao.disabled) return;

  const titulo = document.getElementById("item-titulo").value.trim();
  const descricao = document.getElementById("item-descricao").value.trim();
  const link = document.getElementById("item-link").value.trim();
  if (!titulo) {
    erro.textContent = "The item needs a title";
    return;
  }
  if (link && !linkValido(link)) {
    erro.textContent = "The link is not valid (it must start with http:// or https://)";
    return;
  }

  const tags = lerTags(document.getElementById("item-tags").value);

  const ficheiroImagem = document.getElementById("item-imagem").files[0];
  let tipo = link ? "link" : "nota";
  let imagem = "";

  botao.disabled = true;
  try {
    if (ficheiroImagem) {
      tipo = "imagem";
      imagem = await lerComoBase64(ficheiroImagem);
    }

    await pedido("POST", `/boards/${boardAtual._id}/items`, {
      tipo: tipo,
      titulo: titulo,
      conteudo: descricao,
      link: link,
      imagem: imagem,
      cor: "",
      tags: tags,
    });
    await abrirBoard(boardAtual);
  } catch (falha) {
    erro.textContent = falha.message;
  } finally {
    botao.disabled = false;
  }
});

document.getElementById("cancelar-item-btn").addEventListener("click", () => {
  mostrarArea(areaAnterior);
});

// lê o ficheiro da imagem e devolve-o em texto (base64)
function lerComoBase64(ficheiro) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(new Error("Could not read the image"));
    leitor.readAsDataURL(ficheiro);
  });
}

// editar um item
const editarItem = document.getElementById("editar-item");
const editarForm = document.getElementById("editar-item-form");
let itemEmEdicao = null;

function abrirEditarItem(item) {
  itemEmEdicao = item;
  document.getElementById("editar-titulo").value = item.titulo || "";
  document.getElementById("editar-descricao").value = item.conteudo;
  document.getElementById("editar-link").value = item.link;
  document.getElementById("editar-tags").value = (item.tags || []).join(", ");
  document.getElementById("editar-imagem").value = "";
  document.getElementById("editar-erro").textContent = "";
  guardarAreaAnterior();
  mostrarArea(editarItem);
  document.getElementById("editar-titulo").focus();
}

editarForm.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("editar-erro");
  const botao = editarForm.querySelector("[type=submit]");
  if (botao.disabled) return;

  const titulo = document.getElementById("editar-titulo").value.trim();
  const descricao = document.getElementById("editar-descricao").value.trim();
  const link = document.getElementById("editar-link").value.trim();
  if (!titulo) {
    erro.textContent = "The item needs a title";
    return;
  }
  if (link && !linkValido(link)) {
    erro.textContent = "The link is not valid (it must start with http:// or https://)";
    return;
  }

  const tags = lerTags(document.getElementById("editar-tags").value);

  const item = itemEmEdicao;
  const ficheiroImagem = document.getElementById("editar-imagem").files[0];

  let tipo = item.tipo;
  if (tipo === "nota" && link) tipo = "link";
  if (tipo === "link" && !link) tipo = "nota";

  botao.disabled = true;
  try {
    // sem imagem nova, mantém-se a que já existia
    let imagem = item.imagem || "";
    if (ficheiroImagem) {
      tipo = "imagem";
      imagem = await lerComoBase64(ficheiroImagem);
    }

    await pedido("PUT", `/items/${item._id}`, {
      tipo: tipo,
      titulo: titulo,
      conteudo: descricao,
      link: link,
      imagem: imagem,
      tags: tags,
    });
    await abrirBoard(boardAtual);
  } catch (falha) {
    erro.textContent = falha.message;
  } finally {
    botao.disabled = false;
  }
});

document.getElementById("apagar-item-btn").addEventListener("click", async () => {
  try {
    await pedido("DELETE", `/items/${itemEmEdicao._id}`);
    await abrirBoard(boardAtual);
  } catch (falha) {
    document.getElementById("editar-erro").textContent = falha.message;
  }
});

document.getElementById("cancelar-editar-btn").addEventListener("click", () => {
  mostrarArea(areaAnterior);
});

// filtro por tag: clicar numa tag filtra, clicar outra vez mostra tudo
let tagAtiva = "";

// cria um botão para cada tag que existe na board, sem repetir
function desenharFiltroTags(items) {
  const filtro = document.getElementById("tag-filter");
  filtro.innerHTML = "";

  const tags = [];
  for (const item of items) {
    for (const tag of item.tags || []) {
      if (!tags.includes(tag)) tags.push(tag);
    }
  }
  tags.sort();

  for (const tag of tags) {
    const botao = document.createElement("button");
    botao.className = "card-tag";
    botao.textContent = tag;
    botao.addEventListener("click", () => {
      tagAtiva = tagAtiva === tag ? "" : tag;
      desenharFiltroTags(items);
      mostrarItens(items);
    });
    filtro.append(botao);
  }
  marcarTagAtiva();
}

// destaca a tag escolhida
function marcarTagAtiva() {
  for (const botao of document.getElementById("tag-filter").children) {
    botao.classList.toggle("ativa", botao.textContent === tagAtiva);
  }
}

// mostra só os itens com a tag ativa e com o texto pesquisado (sem filtros, mostra todos)
function mostrarItens(items) {
  grid.innerHTML = "";
  const texto = pesquisa.value.trim().toLowerCase();

  for (const item of items) {
    const tags = item.tags || [];
    if (tagAtiva && !tags.includes(tagAtiva)) continue;

    const textoItem = item.titulo + " " + item.conteudo + " " + item.link + " " + tags.join(" ");
    if (textoItem.toLowerCase().includes(texto)) grid.append(criarCartaoItem(item));
  }
}

pesquisa.addEventListener("input", () => mostrarItens(itemsAtuais));

document.getElementById("criar-board-btn").addEventListener("click", abrirCriarBoard);
document.getElementById("add-board-btn").addEventListener("click", abrirCriarBoard);
document.getElementById("cancelar-board-btn").addEventListener("click", () => {
  mostrarArea(areaAnterior);
});

// Login e registo
contaBtn.addEventListener("click", () => {
  if (!token) return mostrarPagina(paginaLogin);
  temaMenu.hidden = !temaMenu.hidden;
});

// menu dos temas: fecha ao escolher, ao clicar fora e com Esc
for (const tema of ["light", "dark"]) {
  document.getElementById("tema-" + tema).addEventListener("click", () => {
    temaMenu.hidden = true;
    escolherTema(tema);
  });
}

// Custom: abre o seletor de cores, mostra a cor enquanto se escolhe e guarda-a no fim
corTemaInput.addEventListener("click", () => escolherTema("custom"));
corTemaInput.addEventListener("input", () => aplicarTema("custom", corTemaInput.value));
corTemaInput.addEventListener("change", () => {
  temaMenu.hidden = true;
  escolherTema("custom");
});

document.addEventListener("click", (evento) => {
  if (!document.getElementById("conta").contains(evento.target)) temaMenu.hidden = true;
});

document.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape") temaMenu.hidden = true;
});

logoutBtn.addEventListener("click", terminarSessao);

document.getElementById("ir-registo-btn").addEventListener("click", (evento) => {
  evento.preventDefault();
  document.getElementById("registo-erro").textContent = "";
  mostrarPagina(paginaRegisto);
  document.getElementById("registo-nome").focus();
});

document.getElementById("voltar-login-btn").addEventListener("click", (evento) => {
  evento.preventDefault();
  mostrarPagina(paginaLogin);
});

document.getElementById("sem-sessao-btn").addEventListener("click", () => {
  mostrarPagina(paginaLogin);
});

document.getElementById("voltar-btn").addEventListener("click", (evento) => {
  evento.preventDefault();
  mostrarPagina(paginaPrincipal);
});

loginForm.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("login-erro");
  const botao = document.getElementById("login-submit");
  if (botao.disabled) return; // já há um pedido a decorrer

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  if (!email || !password) {
    erro.textContent = "Enter your email and password";
    return;
  }

  // enquanto espera pelo servidor, o botão fica bloqueado
  erro.textContent = "";
  botao.disabled = true;
  botao.textContent = "Logging in...";
  try {
    const resposta = await pedido("POST", "/login", { email: email, password: password });
    await iniciarSessao(resposta);
    loginForm.reset();
  } catch (falha) {
    erro.textContent = falha.message;
  } finally {
    botao.disabled = false;
    botao.textContent = "Log in";
  }
});

registoForm.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const erro = document.getElementById("registo-erro");
  const botao = document.getElementById("registo-submit");
  if (botao.disabled) return; // já há um pedido a decorrer

  const nome = document.getElementById("registo-nome").value.trim();
  const email = document.getElementById("registo-email").value.trim();
  const password = document.getElementById("registo-password").value;
  if (!nome || !email || !password) {
    erro.textContent = "Enter your name, email and password";
    return;
  }
  if (!email.includes("@")) {
    erro.textContent = "The email is not valid";
    return;
  }

  erro.textContent = "";
  botao.disabled = true;
  botao.textContent = "Creating account...";
  try {
    const resposta = await pedido("POST", "/registo", { nome: nome, email: email, password: password });
    await iniciarSessao(resposta);
    registoForm.reset();
  } catch (falha) {
    erro.textContent = falha.message;
  } finally {
    botao.disabled = false;
    botao.textContent = "Create account";
  }
});

recuperarSessao();
