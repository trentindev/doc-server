// Seul JavaScript côté client : thème clair ou sombre, mémorisé dans le navigateur.
// Chargé dans <head> pour appliquer le thème avant l'affichage de la page.
(function () {
  var KEY = 'doc-server-theme';
  var root = document.documentElement;

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function save(value) {
    try { localStorage.setItem(KEY, value); } catch (e) { /* stockage indisponible : thème non mémorisé */ }
  }

  var preferred = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  var initial = stored();
  root.dataset.theme = initial === 'dark' || initial === 'light' ? initial : preferred;

  document.addEventListener('DOMContentLoaded', function () {
    var button = document.getElementById('theme-toggle');
    if (!button) return;
    function label() {
      button.textContent = root.dataset.theme === 'dark' ? 'Thème clair' : 'Thème sombre';
    }
    label();
    button.addEventListener('click', function () {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      save(root.dataset.theme);
      label();
    });
  });
})();
