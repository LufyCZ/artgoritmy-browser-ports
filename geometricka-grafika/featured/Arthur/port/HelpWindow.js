const manuals = new Map();
let current;

const labels = {
  en: {
    title: 'Arthur Help', summary: 'Summary', contents: 'Contents', index: 'Index',
    back: 'Back', print: 'Print', exit: 'Exit', topic: 'Help topic', keywords: 'Keywords',
    filter: 'Find a keyword', matches: 'Matching topics', close: 'Close', empty: 'No matching keywords',
  },
  cz: {
    title: 'Nápověda k programu Arthur', summary: 'Úvod', contents: 'Obsah', index: 'Rejstřík',
    back: 'Zpět', print: 'Tisk', exit: 'Konec', topic: 'Téma nápovědy', keywords: 'Klíčová slova',
    filter: 'Najít klíčové slovo', matches: 'Nalezená témata', close: 'Zavřít', empty: 'Žádná odpovídající klíčová slova',
  },
};

function make(parent, tag, attrs = {}) {
  const node = Object.assign(document.createElement(tag), attrs);
  parent.append(node);
  return node;
}

async function manual(lang) {
  if (!manuals.has(lang)) {
    const pending = fetch(new URL(`help-data/${lang}.json`, import.meta.url)).then(response => {
      if (!response.ok) throw new Error('Cannot open Arthur Help');
      return response.json();
    }).catch(error => {
      manuals.delete(lang);
      throw error;
    });
    manuals.set(lang, pending);
  }
  return manuals.get(lang);
}

export async function showArthurHelp(lang) {
  const data = await manual(lang);
  if (current?.lang === lang) {
    current.article.focus({preventScroll: true});
    return;
  }
  current?.close();

  const returnTo = document.activeElement;
  const words = labels[lang], locale = lang === 'cz' ? 'cs' : 'en';
  const frame = make(document.body, 'dialog', {className: 'dialog arthur-help', lang: locale});
  frame.setAttribute('aria-label', words.title);
  const title = make(frame, 'div', {className: 'title', textContent: words.title});
  const closeButton = make(title, 'button', {type: 'button', textContent: '×', ariaLabel: words.close});
  const toolbar = make(frame, 'nav', {className: 'help-toolbar', ariaLabel: words.title});
  function command(name) { return make(toolbar, 'button', {type: 'button', textContent: words[name]}); }

  const summary = command('summary');
  const contents = command('contents');
  const index = command('index');
  const back = command('back');
  const print = lang === 'en' ? command('print') : null;
  const exit = command('exit');
  const layout = make(frame, 'div', {className: 'help-layout'});
  const pane = make(layout, 'aside', {className: 'help-navigation', hidden: true});
  pane.id = 'arthur-help-navigation';
  for (const button of [contents, index]) button.setAttribute('aria-controls', pane.id);
  const article = make(layout, 'article', {className: 'help-article', tabIndex: 0, ariaLabel: words.topic});
  const history = [];
  let active, navigation;

  function close() {
    frame.close();
    frame.remove();
    current = null;
    if (returnTo?.isConnected) returnTo.focus({preventScroll: true});
  }
  function display(topic, scroll = 0) {
    active = topic;
    article.dataset.helpTopic = topic;
    // The local build escapes every text run and validates every target.
    article.innerHTML = data.topics[topic].html;
    article.scrollTop = scroll;
    back.disabled = history.length === 0;
  }
  function hideNavigation() {
    navigation = null;
    pane.hidden = true;
    for (const button of [contents, index]) button.setAttribute('aria-expanded', 'false');
  }
  function jump(topic) {
    const scroll = article.scrollTop;
    hideNavigation();
    if (topic !== active) {
      history.push([active, scroll]);
      display(topic);
    }
    article.focus({preventScroll: true});
  }
  function link(parent, text, topic) {
    const a = make(parent, 'a', {textContent: text, href: '#help-' + topic});
    a.dataset.helpTopic = topic;
  }
  function openContents() {
    let list;
    for (const node of data.contents) {
      if (node.level === 1) {
        const group = make(pane, 'details', {open: true});
        make(group, 'summary', {textContent: node.label});
        list = make(group, 'ul');
      } else {
        link(make(list, 'li'), node.label, node.topic);
      }
    }
  }
  function openIndex() {
    const input = make(pane, 'input', {type: 'search', placeholder: words.filter, ariaLabel: words.filter});
    const options = make(pane, 'ul', {className: 'help-keywords', ariaLabel: words.keywords});
    const matches = make(pane, 'div', {ariaLabel: words.matches});
    function search() {
      const prefix = input.value.trim().toLocaleLowerCase(locale);
      options.replaceChildren();
      matches.replaceChildren();
      for (const [term, targets] of Object.entries(data.keywords)) {
        if (!term.toLocaleLowerCase(locale).includes(prefix)) continue;
        const entry = make(options, 'li');
        if (targets.length === 1) {
          link(entry, term, targets[0]);
        } else {
          const button = make(entry, 'button', {type: 'button', textContent: term});
          button.onclick = () => {
            matches.replaceChildren();
            make(matches, 'h3', {textContent: term});
            const group = make(matches, 'ul');
            for (const key of targets) link(make(group, 'li'), data.topics[key].title, key);
            group.querySelector('a').focus();
          };
        }
      }
      if (!options.childElementCount) make(options, 'li', {textContent: words.empty});
    }
    input.oninput = search;
    search();
    input.focus({preventScroll: true});
  }
  function toggle(kind) {
    if (navigation === kind) { hideNavigation(); return; }
    navigation = kind;
    pane.replaceChildren();
    pane.hidden = false;
    contents.setAttribute('aria-expanded', String(kind === 'contents'));
    index.setAttribute('aria-expanded', String(kind === 'index'));
    if (kind === 'contents') openContents();
    else openIndex();
  }

  contents.onclick = () => toggle('contents');
  index.onclick = () => toggle('index');
  summary.onclick = () => jump(data.home);
  back.onclick = () => {
    hideNavigation();
    display(...history.pop());
    article.focus({preventScroll: true});
  };
  if (print) print.onclick = () => window.print();
  exit.onclick = closeButton.onclick = close;
  layout.onclick = event => {
    const a = event.target.closest('a[data-help-topic]');
    if (!a) return;
    event.preventDefault();
    jump(a.dataset.helpTopic);
  };
  frame.onkeydown = event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    if (navigation) { hideNavigation(); article.focus(); }
    else close();
  };

  hideNavigation();
  display(data.home);
  frame.show();
  current = {lang, article, close};
  article.focus({preventScroll: true});
}
