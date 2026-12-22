// Google Analytics, on the real site only: local previews and copies are not counted.

const ID = 'G-YPJ19K8Y1Z';
const live = /(^|\.)shaboodi\.com$/.test(location.hostname);

window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }

if (live) {
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`;
  document.head.append(script);
  gtag('js', new Date());
  gtag('config', ID);
}

export function track(name, details) {
  if (live) gtag('event', name, details);
}

export function trackContacts() {
  for (const link of document.querySelectorAll('[data-contact]')) {
    link.addEventListener('click', () => track('contact_click', { method: link.dataset.contact }));
  }
}
