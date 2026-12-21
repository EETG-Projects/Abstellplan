for (const button of document.querySelectorAll('[data-password-toggle]')) {
  const field = button.parentElement.querySelector('input');
  const slash = button.querySelector('.eye-slash');
  function setVisible(visible) {
    field.type = visible ? 'text' : 'password';
    button.setAttribute('aria-pressed',String(visible));
    button.setAttribute('aria-label',visible ? 'Passwort verbergen' : 'Passwort anzeigen');
    slash.toggleAttribute('hidden',!visible);
  }
  button.addEventListener('click',()=>setVisible(field.type === 'password'));
  field.form?.addEventListener('reset',()=>setVisible(false));
}
