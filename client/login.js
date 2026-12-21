// alterna entre criar conta e iniciar sessão
let modoLogin = false;

const titulo = document.getElementById("auth-title");
const submit = document.getElementById("auth-submit");
const campoNome = document.getElementById("field-nome");
const link = document.querySelector("#auth-switch a");

function alternar() {
  modoLogin = !modoLogin;
  titulo.textContent = modoLogin ? "Log in" : "Create account";
  submit.textContent = modoLogin ? "Log in" : "Create account";
  campoNome.style.display = modoLogin ? "none" : "flex";
  link.textContent = modoLogin ? "Create account" : "Log in";
}

link.addEventListener("click", (evento) => {
  evento.preventDefault();
  alternar();
});