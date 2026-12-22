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
    throw new Error("Não foi possível ligar ao servidor");
  }

  let resultado;
  try {
    resultado = await resposta.json();
  } catch {
    throw new Error("Resposta inesperada do servidor");
  }

  // o token deixou de ser válido (por exemplo, o servidor foi reiniciado)
  if (resposta.status === 401 && token) {
    terminarSessao();
    document.getElementById("login-erro").textContent = "A sessão terminou, faz login outra vez";
    throw new Error("A sessão terminou, faz login outra vez");
  }

  if (!resposta.ok) throw new Error(resultado.erro || "Resposta inesperada do servidor");

  return resultado;
}

// Sessão
async function iniciarSessao(dados) {
  if (!dados || !dados.token || !dados.utilizador || !dados.utilizador.nome) {
    throw new Error("Resposta inesperada do servidor");
  }

  token = dados.token;
  utilizador = dados.utilizador;
  // só o necessário para retomar a sessão: o token e o nome a mostrar
  localStorage.setItem("sessao", JSON.stringify({ token: token, utilizador: { nome: utilizador.nome } }));

  contaNome.textContent = utilizador.nome;
  logoutBtn.hidden = false;
  mostrarPagina(paginaPrincipal);

  try {
    await carregarBoards();
  } catch (falha) {
    terminarSessao();
    document.getElementById("login-erro").textContent = falha.message;
  }
}

// apaga tudo o que era do utilizador e volta ao login
function terminarSessao() {
  token = null;
  utilizador = null;
  boards = [];
  boardAtual = null;
  itemsAtuais = [];
  localStorage.removeItem("sessao");

  contaNome.textContent = "Login";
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

// desenha um cartão para cada item; o tipo diz como é desenhado
function criarCartaoItem(item) {
  const card = document.createElement("div");
  card.className = "card";

  // clicar no cartão abre o item (exceto no link e no botão de editar)
  card.addEventListener("click", (evento) => {
    if (!evento.target.closest("a, button")) abrirItem(item);
  });

  // botão de editar no canto superior direito
  const editar = document.createElement("button");
  editar.className = "card-editar";
  const icone = document.createElement("img");
  icone.src = "icon/edit_icon.svg";
  icone.alt = "Editar";
  editar.append(icone);
  editar.addEventListener("click", () => abrirEditarItem(item));
  card.append(editar);

  const titulo = document.createElement("h2");
  titulo.textContent = item.titulo;
  card.append(titulo);

  // descrição: só texto simples, sem barras verticais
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

  // link, música e artigo: só o link, sem preview
  if (item.link) {
    const ligacao = document.createElement("a");
    ligacao.className = "card-link";
    ligacao.href = item.link;
    ligacao.target = "_blank";
    ligacao.rel = "noopener";
    ligacao.textContent = item.link;
    card.append(ligacao);
  }

  // etiquetas pequenas por baixo do cartão, lado a lado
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
  itemAberto.showModal();
  itemAberto.scrollTop = 0;
}

document.getElementById("aberto-fechar-btn").addEventListener("click", () => itemAberto.close());

document.getElementById("aberto-editar-btn").addEventListener("click", () => {
  itemAberto.close();
  abrirEditarItem(itemVisivel);
});

// clicar no fundo escuro, fora da janela, também fecha
itemAberto.addEventListener("mousedown", (evento) => {
  const caixa = itemAberto.getBoundingClientRect();
  const dentro = evento.clientX >= caixa.left && evento.clientX <= caixa.right
    && evento.clientY >= caixa.top && evento.clientY <= caixa.bottom;
  if (!dentro) itemAberto.close();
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
    erro.textContent = "A board precisa de um nome";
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

// só aceita endereços http e https
function linkValido(link) {
  return /^https?:\/\/\S+$/i.test(link) && URL.canParse(link);
}

// o botão "+" abre um formulário igual ao de nova board, mas para itens
const criarItem = document.getElementById("criar-item");
const itemForm = document.getElementById("item-form");

document.getElementById("add-item-btn").addEventListener("click", () => {
  if (!boardAtual) return; // sem board aberta não há onde meter o item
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
    erro.textContent = "O item precisa de um título";
    return;
  }
  if (link && !linkValido(link)) {
    erro.textContent = "O link não é válido (tem de começar por http:// ou https://)";
    return;
  }

  // tags separadas por vírgulas viram uma lista de strings
  const tags = document.getElementById("item-tags").value
    .split(",").map((tag) => tag.trim()).filter(Boolean);

  // o ficheiro de imagem é guardado em texto (base64)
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

// lê um ficheiro de imagem e devolve-o como data URL (base64) para guardar no item
function lerComoBase64(ficheiro) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(new Error("Não foi possível ler a imagem"));
    leitor.readAsDataURL(ficheiro);
  });
}

// editar um item: o mesmo formulário, mas pré-preenchido e com botão apagar
const editarItem = document.getElementById("editar-item");
const editarForm = document.getElementById("editar-item-form");
let itemEmEdicao = null;

function abrirEditarItem(item) {
  itemEmEdicao = item;
  document.getElementById("editar-titulo").value = item.titulo || "";
  document.getElementById("editar-descricao").value = item.conteudo;
  document.getElementById("editar-link").value = item.link;
  document.getElementById("editar-tags").value = (item.tags || []).join(", ");
  document.getElementById("editar-imagem").value = ""; // limpa a escolha anterior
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
    erro.textContent = "O item precisa de um título";
    return;
  }
  if (link && !linkValido(link)) {
    erro.textContent = "O link não é válido (tem de começar por http:// ou https://)";
    return;
  }

  const tags = document.getElementById("editar-tags").value
    .split(",").map((tag) => tag.trim()).filter(Boolean);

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

// ---- tags: tudo num só sítio ----
// o filtro do topo é um toggle: clicar numa tag filtra, clicar outra vez mostra tudo
let tagAtiva = "";

// desenha o toggle com todas as tags existentes na board
function desenharFiltroTags(items) {
  const filtro = document.getElementById("tag-filter");
  filtro.innerHTML = "";
  const tags = [...new Set(items.flatMap((item) => item.tags || []))].sort();

  for (const tag of tags) {
    const botao = document.createElement("button");
    botao.className = "card-tag";
    botao.textContent = tag;
    botao.addEventListener("click", () => {
      tagAtiva = tagAtiva === tag ? "" : tag; // toggle: clicar outra vez desliga
      desenharFiltroTags(items);
      mostrarItens(items);
    });
    filtro.append(botao);
  }
  marcarTagAtiva();
}

// pinta a tag ativa para se ver qual está ligada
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

    const pesquisavel = [item.titulo, item.conteudo, item.link, ...tags].join(" ").toLowerCase();
    if (pesquisavel.includes(texto)) grid.append(criarCartaoItem(item));
  }
}

pesquisa.addEventListener("input", () => mostrarItens(itemsAtuais));

document.getElementById("criar-board-btn").addEventListener("click", abrirCriarBoard);
document.getElementById("add-board-btn").addEventListener("click", abrirCriarBoard);
document.getElementById("cancelar-board-btn").addEventListener("click", () => {
  mostrarArea(areaAnterior);
});

// Login e registo
document.getElementById("conta-btn").addEventListener("click", () => {
  if (!token) mostrarPagina(paginaLogin);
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
    erro.textContent = "Preenche o email e a password";
    return;
  }

  // enquanto espera pelo servidor, o botão fica bloqueado
  erro.textContent = "";
  botao.disabled = true;
  botao.textContent = "A entrar...";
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
    erro.textContent = "Preenche o nome, o email e a password";
    return;
  }
  if (!email.includes("@")) {
    erro.textContent = "O email não é válido";
    return;
  }

  erro.textContent = "";
  botao.disabled = true;
  botao.textContent = "A criar conta...";
  try {
    const resposta = await pedido("POST", "/registo", { nome: nome, email: email, password: password });
    await iniciarSessao(resposta);
    registoForm.reset();
  } catch (falha) {
    erro.textContent = falha.message;
  } finally {
    botao.disabled = false;
    botao.textContent = "Criar conta";
  }
});

recuperarSessao();
