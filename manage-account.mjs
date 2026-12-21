import { normalizeUsername, removeAccount, saveAccount } from './accounts.mjs';

const [operation, input] = process.argv.slice(2);
const username = normalizeUsername(input);
if (!['create','password','remove'].includes(operation) || !username) {
  console.error('Verwendung: node manage-account.mjs create|password|remove BENUTZERNAME');
  process.exitCode = 1;
} else {
  let success;
  if (operation === 'remove') {
    success = await removeAccount(username);
  } else {
    if (process.stdin.isTTY) {
      console.error('Passwort über die Standardeingabe übergeben. Details stehen in README.md.');
      process.exit(1);
    }
    let inputPassword = '';
    for await (const chunk of process.stdin.setEncoding('utf8')) {
      inputPassword += chunk;
      if (inputPassword.length > 514) break;
    }
    const password = inputPassword.replace(/\r?\n$/, '');
    if (password.length < 12 || password.length > 512) {
      console.error('Das Passwort muss zwischen 12 und 512 Zeichen lang sein.');
      process.exit(1);
    }
    success = await saveAccount(operation, username, password);
  }
  console[success ? 'log' : 'error'](success ? 'Konto gespeichert.' :
    (operation === 'create' ? 'Der Benutzername ist bereits vergeben.' : 'Das Konto wurde nicht gefunden.'));
  process.exitCode = success ? 0 : 1;
}

