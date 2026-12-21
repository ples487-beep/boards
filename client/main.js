// troca entre a interface principal e o login, sem sair do main.html

const paginaPrincipal = document.getElementById("pagina-principal");
const paginaLogin = document.getElementById("pagina-login");

function mostrarPagina(pagina) {
  paginaPrincipal.hidden = pagina !== paginaPrincipal;
  paginaLogin.hidden = pagina !== paginaLogin;
}

document.getElementById("conta-btn").addEventListener("click", () => {
  mostrarPagina(paginaLogin);
});

document.getElementById("voltar-btn").addEventListener("click", (evento) => {
  evento.preventDefault();
  mostrarPagina(paginaPrincipal);
});

// ainda sem autenticação: só evita recarregar a página e volta às boards
document.getElementById("login-form").addEventListener("submit", (evento) => {
  evento.preventDefault();
  mostrarPagina(paginaPrincipal);
});
