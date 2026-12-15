import { hydrateIcons } from './icons.js';
import { Library } from './library.js';
import { Reader } from './reader/reader.js';

hydrateIcons();

const libraryView = document.getElementById('library-view');

const library = new Library({
  onOpen: (book) => {
    libraryView.hidden = true;
    reader.open(book);
  },
});

const reader = new Reader({
  onClose: () => {
    libraryView.hidden = false;
    library.refresh();
  },
});

// Arrastar arquivos para fora da estante não deve abrir o arquivo na janela.
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => e.preventDefault());

library.refresh();

// Gancho usado só pelo autoteste (npm run selftest).
window.__estante = { library, reader };
