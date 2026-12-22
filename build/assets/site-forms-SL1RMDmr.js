/* Formulaires du site : onglets contact/devis, étapes, listes déroulantes, envoi Web3Forms. */

const ACCESS_KEY = '73eeb7e5-f4d3-4aa6-8ff1-5d9d8e37aa2e';
const FORM_ENDPOINT = 'https://api.web3forms.com/submit';

const TYPE_LABELS = {
  devis: 'Demande de devis',
  contact: 'Prise de contact',
  audit: 'Demande d’audit SEO',
  brief: 'Cahier des charges'
};

const FALLBACK_LABELS = {
  first_name: 'Prénom',
  last_name: 'Nom',
  email: 'E-mail',
  phone: 'Téléphone',
  company: 'Entreprise',
  website: 'Site actuel',
  sector: 'Secteur d’activité',
  message: 'Message',
  source: 'Comment m’avez-vous connu ?',
  expertise: 'Expertise',
  services: 'Expertises concernées',
  budget: 'Budget envisagé',
  deadline: 'Échéance',
  subject: 'Objet',
  privacy_consent: 'Consentement données personnelles',
  marketing_consent: 'Actualités par e-mail'
};

const SUCCESS_MESSAGE = 'Merci, votre message est bien envoyé. Je reviens vers vous rapidement.';
const ERROR_MESSAGE = 'L’envoi n’a pas abouti. Réessayez dans un instant ou écrivez à contact@studioinemore.fr.';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cleanLabel(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .replace(/\s*\*\s*$/, '')
    .trim();
}

function createGlobalListeners() {
  document.addEventListener('pointerdown', (event) => {
    document.querySelectorAll('[data-form-dropdown].is-open').forEach((root) => {
      if (root.contains(event.target)) return;
      root.classList.remove('is-open');
      const trigger = root.querySelector('[data-filter-trigger]');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
      const panel = root.querySelector('[data-filter-panel]');
      if (panel) panel.inert = true;
    });
  });
}

function initSwitcher(prefersReduced) {
  const switcher = document.querySelector('[data-contact-switch]');
  const panels = Array.from(document.querySelectorAll('[data-switch-panel]'));
  const tabs = Array.from(document.querySelectorAll('[data-switch-tab]'));
  if (!switcher || !panels.length || !tabs.length) return;

  const panelWrap = document.querySelector('[data-switch-panels]');
  const tabNames = tabs.map((tab) => tab.dataset.switchTab);
  const defaultName = tabs[0].dataset.switchTab;
  let currentName = null;
  let timer = null;

  const fromUrl = () => {
    const type = new URLSearchParams(window.location.search).get('type');
    return type && panels.some((panel) => panel.dataset.switchPanel === type) ? type : defaultName;
  };

  const urlFor = (name) => {
    const base = window.location.pathname;
    return name === defaultName ? base : `${base}?type=${encodeURIComponent(name)}`;
  };

  const apply = (name, options = {}) => {
    const { updateUrl = false, replace = false } = options;
    const changed = name !== currentName;
    currentName = name;

    panels.forEach((panel) => {
      panel.hidden = panel.dataset.switchPanel !== name;
    });
    tabs.forEach((tab) => {
      if (tab.dataset.switchTab === name) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    switcher.style.setProperty('--switch-index', String(Math.max(0, tabNames.indexOf(name))));

    if (updateUrl) {
      const url = urlFor(name);
      if (url !== window.location.pathname + window.location.search) {
        if (replace) window.history.replaceState(null, '', url);
        else window.history.pushState(null, '', url);
      }
    }

    if (changed && panelWrap) {
      if (prefersReduced()) {
        panelWrap.classList.remove('is-transitioning');
      } else {
        panelWrap.classList.add('is-transitioning');
        window.clearTimeout(timer);
        timer = window.setTimeout(() => panelWrap.classList.remove('is-transitioning'), 360);
      }
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      apply(tab.dataset.switchTab, { updateUrl: true });
    });
  });

  window.addEventListener('popstate', () => apply(fromUrl()));
  apply(fromUrl());
}

function initForm(form, prefersReduced) {
  const isStepped = form.hasAttribute('data-form-steps');
  const steps = isStepped ? Array.from(form.querySelectorAll('[data-form-step]')) : [];
  const viewport = form.querySelector('[data-form-viewport]');
  const dialog = form.querySelector('[data-send-choice]');
  const dropdowns = [];

  let current = 0;
  let sending = false;

  /* La validation est gérée par le script (messages et étapes) */
  form.noValidate = true;

  /* ---------- Statut ---------- */
  const ensureStatus = () => {
    let el = form.querySelector('[data-form-status]');
    if (!el) {
      el = document.createElement('p');
      el.className = 'site-form__status';
      el.setAttribute('role', 'status');
      el.hidden = true;
      form.appendChild(el);
    }
    return el;
  };
  const statusEl = ensureStatus();

  const setStatus = (text, kind = '') => {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.hidden = !text;
    statusEl.className = 'site-form__status' + (kind ? ' is-' + kind : '');
  };

  /* ---------- Erreurs de champ ---------- */
  const setError = (field, message) => {
    const error = field.querySelector('[data-form-error]');
    field.classList.add('is-invalid');
    field.querySelectorAll('input, select, textarea').forEach((input) => input.setAttribute('aria-invalid', 'true'));
    if (error) {
      error.textContent = message;
      error.classList.remove('is-entering');
      void error.offsetWidth;
      error.classList.add('is-entering');
    }
  };

  const clearError = (field) => {
    field.classList.remove('is-invalid');
    const error = field.querySelector('[data-form-error]');
    if (error) {
      error.textContent = '';
      error.classList.remove('is-entering');
    }
    field.querySelectorAll('[aria-invalid]').forEach((input) => input.removeAttribute('aria-invalid'));
  };

  const isValidUrl = (value) => {
    if (!value || /\s/.test(value)) return false;
    const candidate = /^https?:\/\//i.test(value) ? value : 'https://' + value;
    try {
      const url = new URL(candidate);
      return url.hostname.includes('.') && !url.hostname.startsWith('.') && !url.hostname.endsWith('.');
    } catch (error) {
      return false;
    }
  };

  const validateField = (field) => {
    const requiredMessage = field.dataset.requiredMessage || 'Ce champ est à remplir.';

    if (field.hasAttribute('data-form-choices')) {
      const choices = Array.from(field.querySelectorAll('input[type="checkbox"], input[type="radio"]'));
      const required = field.hasAttribute('data-required') || choices.some((choice) => choice.required);
      if (required && !choices.some((choice) => choice.checked)) {
        setError(field, requiredMessage);
        return false;
      }
      clearError(field);
      return true;
    }

    const control = field.querySelector('input:not([type="hidden"]):not([name="fax"]), select, textarea');
    if (!control) {
      clearError(field);
      return true;
    }

    const value = String(control.value || '').trim();
    const required = field.hasAttribute('data-required') || control.required;

    if (required && !value) {
      setError(field, requiredMessage);
      return false;
    }

    if (value) {
      if (control.type === 'email' && !/^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(value)) {
        setError(field, field.dataset.formatMessage || 'Cette adresse e-mail ne semble pas complète.');
        return false;
      }
      if (control.type === 'url' && !isValidUrl(value)) {
        setError(field, field.dataset.formatMessage || 'Cette adresse ne semble pas valide.');
        return false;
      }
    }

    clearError(field);
    return true;
  };

  const focusField = (field) => {
    if (!field) return;
    const target =
      field.querySelector('[data-filter-trigger]') ||
      field.querySelector('input:not([type="hidden"]):not([name="fax"]), select, textarea') ||
      field.querySelector('button');
    if (!target) return;
    try {
      target.focus({ preventScroll: true });
    } catch (error) {
      target.focus();
    }
    const rect = target.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      target.scrollIntoView({ block: 'center', behavior: prefersReduced() ? 'auto' : 'smooth' });
    }
  };

  const firstInvalidField = (scope) => {
    let first = null;
    scope.querySelectorAll('[data-form-field]').forEach((field) => {
      if (!validateField(field) && !first) first = field;
    });
    return first;
  };

  /* ---------- Listes déroulantes ---------- */
  Array.from(form.querySelectorAll('[data-form-dropdown]')).forEach((root) => {
    const trigger = root.querySelector('[data-filter-trigger]');
    const panel = root.querySelector('[data-filter-panel]');
    const currentEl = root.querySelector('[data-filter-current]');
    const native = root.querySelector('[data-filter-select]');
    const options = Array.from(root.querySelectorAll('[data-filter-option]'));
    if (!trigger || !panel || !native) return;

    panel.hidden = false;
    panel.inert = true;

    const setOpen = (open, returnFocus = false) => {
      root.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      panel.inert = !open;
      if (open) {
        const selected = options.find((option) => option.getAttribute('aria-selected') === 'true') || options[0];
        if (selected) selected.focus({ preventScroll: true });
      } else if (returnFocus) {
        trigger.focus({ preventScroll: true });
      }
    };

    const sync = () => {
      const value = native.value;
      const selected = options.find((option) => (option.dataset.filterOption || '') === value) || options[0];
      if (!selected) return;
      options.forEach((option) => option.setAttribute('aria-selected', String(option === selected)));
      if (currentEl) {
        currentEl.textContent = selected.textContent.trim();
        currentEl.classList.toggle('is-placeholder', value === '');
      }
      root.classList.toggle('is-active', value !== '');
    };

    const select = (option) => {
      const value = option.dataset.filterOption || '';
      options.forEach((item) => item.setAttribute('aria-selected', String(item === option)));
      if (currentEl) {
        currentEl.textContent = option.textContent.trim();
        currentEl.classList.toggle('is-placeholder', value === '');
      }
      root.classList.toggle('is-active', value !== '');
      if (native.value !== value) {
        native.value = value;
        native.dispatchEvent(new Event('change', { bubbles: true }));
        native.dispatchEvent(new Event('input', { bubbles: true }));
      }
      setOpen(false, true);
      const field = root.closest('[data-form-field]');
      if (field) {
        if (value !== '') clearError(field);
        else if (field.classList.contains('is-invalid')) validateField(field);
      }
    };

    const move = (direction) => {
      const focused = document.activeElement;
      const index = options.indexOf(focused);
      if (index < 0) {
        if (options[0]) options[0].focus();
        return;
      }
      const next = options[(index + direction + options.length) % options.length];
      if (next) next.focus();
    };

    trigger.addEventListener('click', () => setOpen(!root.classList.contains('is-open')));
    options.forEach((option) => option.addEventListener('click', () => select(option)));

    root.addEventListener('keydown', (event) => {
      const open = root.classList.contains('is-open');
      const inside = panel.contains(event.target);
      if (event.key === 'Escape' && open) {
        event.preventDefault();
        setOpen(false, true);
      } else if (!inside && (event.key === 'ArrowDown' || event.key === 'ArrowUp') && !open) {
        event.preventDefault();
        setOpen(true);
      } else if (inside && event.key === 'ArrowDown') {
        event.preventDefault();
        move(1);
      } else if (inside && event.key === 'ArrowUp') {
        event.preventDefault();
        move(-1);
      } else if (inside && event.key === 'Home') {
        event.preventDefault();
        if (options[0]) options[0].focus();
      } else if (inside && event.key === 'End') {
        event.preventDefault();
        if (options[options.length - 1]) options[options.length - 1].focus();
      } else if (event.key === 'Tab' && open) {
        setOpen(false);
      }
    });

    root.__sync = sync;
    root.__close = () => setOpen(false);
    sync();
    dropdowns.push(root);
  });

  /* ---------- Étapes ---------- */
  const updateProgress = () => {
    if (!isStepped) return;
    const progress = form.querySelector('.contact-progress, [data-form-progress]');
    if (progress) progress.style.setProperty('--form-progress', String((current + 1) / steps.length));
    const count = form.querySelector('[data-form-progress-count]');
    if (count) count.textContent = `Étape ${current + 1}/${steps.length}`;
  };

  const showStep = (index, options = {}) => {
    const { focus = true } = options;
    if (!isStepped || index < 0 || index >= steps.length) return;
    const previous = steps[current];
    current = index;
    const next = steps[current];
    if (previous !== next) {
      previous.classList.remove('is-current');
      previous.classList.remove('is-leaving');
      next.classList.remove('is-leaving');
      next.classList.add('is-current');
      if (viewport && !prefersReduced()) {
        viewport.classList.add('is-transitioning');
        window.setTimeout(() => {
          if (!viewport.querySelector('.site-form__step.is-leaving')) viewport.classList.remove('is-transitioning');
        }, 320);
      }
    }
    updateProgress();
    if (focus) {
      try {
        next.focus({ preventScroll: true });
      } catch (error) {
        next.focus();
      }
    }
  };

  if (isStepped && steps.length) {
    form.classList.add('is-stepped');
    steps.forEach((step, index) => step.classList.toggle('is-current', index === 0));
    current = 0;
    updateProgress();
  }

  /* ---------- Navigation entre étapes ---------- */
  form.addEventListener('click', (event) => {
    const nextButton = event.target.closest('[data-form-next]');
    if (nextButton && form.contains(nextButton)) {
      const step = nextButton.closest('[data-form-step]');
      if (!step || !isStepped) return;
      const index = steps.indexOf(step);
      const invalid = firstInvalidField(step);
      if (invalid) {
        focusField(invalid);
        return;
      }
      setStatus('', null);
      showStep(index + 1);
      return;
    }

    const prevButton = event.target.closest('[data-form-prev]');
    if (prevButton && form.contains(prevButton)) {
      const step = prevButton.closest('[data-form-step]');
      if (!step || !isStepped) return;
      const index = steps.indexOf(step);
      showStep(index - 1);
    }
  });

  /* Entrée dans un champ = étape suivante (ou validation sur la dernière étape) */
  form.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    const target = event.target;
    if (!target || !target.matches('input')) return;
    if (target.matches('[type="checkbox"], [type="radio"], [type="submit"], [type="button"]')) return;
    const step = target.closest('[data-form-step]');
    if (!step) return;
    const nextButton = step.querySelector('[data-form-next]');
    if (nextButton) {
      event.preventDefault();
      nextButton.click();
    }
  });

  /* Effacement des erreurs à la saisie */
  const handleEdit = (event) => {
    const field = event.target.closest && event.target.closest('[data-form-field]');
    if (field && field.classList.contains('is-invalid')) validateField(field);
    if (event.type === 'change' && event.target.matches && event.target.matches('[data-filter-select]')) {
      const root = event.target.closest('[data-form-dropdown]');
      if (root && root.__sync) root.__sync();
    }
  };
  form.addEventListener('input', handleEdit);
  form.addEventListener('change', handleEdit);

  /* ---------- Dialogue d'envoi ---------- */
  if (dialog) {
    dialog.querySelectorAll('[data-dialog-close]').forEach((button) => {
      button.addEventListener('click', () => {
        if (dialog.open) dialog.close();
      });
    });
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog && dialog.open) dialog.close();
    });
  }

  /* ---------- Collecte et e-mail ---------- */
  const groupLabel = (element) => {
    if (element.type === 'checkbox' || element.type === 'radio') {
      const field = element.closest('[data-form-field]');
      const legend = field ? field.querySelector('legend, .site-form__label') : null;
      if (legend) return cleanLabel(legend.textContent);
      return FALLBACK_LABELS[element.name] || element.name;
    }
    if (element.id) {
      const label = form.querySelector(`label[for="${element.id.replace(/"/g, '\\"')}"]`);
      if (label) return cleanLabel(label.textContent);
    }
    const field = element.closest('[data-form-field]');
    const fieldLabel = field ? field.querySelector('.site-form__label') : null;
    if (fieldLabel) return cleanLabel(fieldLabel.textContent);
    return FALLBACK_LABELS[element.name] || element.name;
  };

  const collectRows = () => {
    const rows = [];
    const index = new Map();
    const skip = new Set(['fax', 'then', '_started']);
    const controls = Array.from(form.elements).filter((element) => {
      if (!element.name || element.disabled || skip.has(element.name)) return false;
      if (['hidden', 'submit', 'button', 'file', 'reset', 'image'].includes(element.type)) return false;
      if (element.closest('.site-form__trap')) return false;
      return true;
    });

    controls.forEach((element) => {
      if (element.type === 'checkbox' || element.type === 'radio') {
        if (!element.checked) return;
      }
      if (element.tagName === 'SELECT' && !element.value) return;
      let value = '';
      if (element.tagName === 'SELECT') {
        value = element.options[element.selectedIndex] ? element.options[element.selectedIndex].textContent.trim() : '';
      } else if (element.type === 'checkbox') {
        const choiceLabel = element.closest('label') ? element.closest('label').textContent.trim() : '';
        value = element.value === '1' ? 'Oui' : choiceLabel || element.value;
      } else if (element.type === 'radio') {
        const choiceLabel = element.closest('label') ? element.closest('label').textContent.trim() : '';
        value = choiceLabel || element.value;
      } else {
        value = String(element.value || '').trim();
      }
      if (!value) return;

      const key = element.name;
      if (!index.has(key)) {
        index.set(key, rows.length);
        rows.push({ key, label: groupLabel(element), values: [] });
      }
      const row = rows[index.get(key)];
      if (!row.values.includes(value)) row.values.push(value);
    });

    return rows;
  };

  const valueOf = (rows, key) => {
    const row = rows.find((item) => item.key === key);
    return row ? row.values.join(', ') : '';
  };

  const buildEmailHtml = (rows, wantsBrief) => {
    const lines = rows.map((row) => {
      const raw = row.values.join(', ');
      let valueHtml = `<strong>${escapeHtml(raw)}</strong>`;
      if (row.key === 'email' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
        valueHtml = `<a href="mailto:${escapeHtml(raw)}">${escapeHtml(raw)}</a>`;
      } else if (row.key === 'website' && raw) {
        const href = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw;
        valueHtml = `<a href="${escapeHtml(href)}">${escapeHtml(raw)}</a>`;
      }
      return `<tr><td style="padding:7px 14px 7px 0;color:#6b7280;vertical-align:top;width:190px;">${escapeHtml(row.label)}</td><td style="padding:7px 0;">${valueHtml}</td></tr>`;
    });
    if (wantsBrief) {
      lines.push('<tr><td style="padding:7px 14px 7px 0;color:#6b7280;vertical-align:top;width:190px;">Souhait</td><td style="padding:7px 0;"><strong>Cahier des charges demandé à la suite du devis</strong></td></tr>');
    }
    return `
            <div style="font-family:'Albert Sans',Arial,sans-serif;max-width:640px;margin:0 auto;color:#111;">
                <h2 style="color:#5c5cd6;">Nouvelle demande depuis le site</h2>
                <p style="color:#6b7280;">Studio Inemore - ${escapeHtml(new Date().toLocaleString('fr-FR'))}</p>
                <table style="width:100%;border-collapse:collapse;margin:20px 0;">
                    ${lines.join('\n                    ')}
                </table>
                <p style="color:#6b7280;font-size:13px;">Page : ${escapeHtml(window.location.pathname + window.location.search)}</p>
            </div>
        `;
  };

  const resetFormState = () => {
    form.reset();
    form.querySelectorAll('[data-form-field].is-invalid').forEach(clearError);
    dropdowns.forEach((root) => {
      if (root.__sync) root.__sync();
    });
    if (isStepped) {
      steps.forEach((step, index) => {
        step.classList.remove('is-leaving');
        step.classList.toggle('is-current', index === 0);
      });
      current = 0;
      updateProgress();
      if (viewport) viewport.classList.remove('is-transitioning');
    }
  };

  /* ---------- Envoi ---------- */
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (sending) return;

    const submitter = event.submitter || null;

    /* Validation de toutes les étapes */
    if (isStepped) {
      let firstField = null;
      let firstStep = -1;
      steps.forEach((step, index) => {
        const invalid = firstInvalidField(step);
        if (invalid && !firstField) {
          firstField = invalid;
          firstStep = index;
        }
      });
      if (firstField) {
        if (current !== firstStep) showStep(firstStep, { focus: false });
        window.requestAnimationFrame(() => focusField(firstField));
        return;
      }
    } else {
      const scope = form.querySelector('.site-form__step') || form;
      const invalid = firstInvalidField(scope);
      if (invalid) {
        focusField(invalid);
        return;
      }
      const nativeInvalid = Array.from(form.querySelectorAll('input, select, textarea')).find((element) => {
        if (element.type === 'hidden' || element.disabled) return false;
        if (element.closest('.site-form__trap')) return false;
        return element.willValidate && !element.checkValidity();
      });
      if (nativeInvalid) {
        if (nativeInvalid.reportValidity) nativeInvalid.reportValidity();
        focusField(nativeInvalid.closest('[data-form-field]') || nativeInvalid.parentElement);
        return;
      }
    }

    /* Étape intermédiaire : demander devis seul ou cahier des charges */
    const submitterInDialog = !!(dialog && submitter && dialog.contains(submitter));
    if (dialog && !dialog.open && !submitterInDialog) {
      if (typeof dialog.showModal === 'function') {
        try {
          dialog.showModal();
          return;
        } catch (error) {
          /* continue sans dialogue */
        }
      }
    }

    const wantsBrief = !!(submitter && submitter.name === 'then' && submitter.value === 'brief');
    let briefUnavailable = false;
    if (wantsBrief) {
      const draft = {};
      collectRows().forEach((row) => {
        draft[row.key] = row.values.join(', ');
      });
      try {
        window.sessionStorage.setItem('cahier-des-charges:nouveau', JSON.stringify(draft));
      } catch (error) {
        /* stockage indisponible */
      }
      let briefPageExists = false;
      try {
        const probe = await fetch('/cahier-des-charges', { method: 'HEAD', cache: 'no-store', redirect: 'manual' });
        briefPageExists = probe.type === 'basic' && probe.status === 200;
      } catch (error) {
        briefPageExists = false;
      }
      if (briefPageExists) {
        window.location.href = '/cahier-des-charges';
        return;
      }
      briefUnavailable = true;
    }

    const rows = collectRows();
    const type = form.dataset.siteForm || 'contact';
    const typeLabel = TYPE_LABELS[type] || 'Message';
    const firstName = valueOf(rows, 'first_name');
    const lastName = valueOf(rows, 'last_name');
    const email = valueOf(rows, 'email');
    const personName = [firstName, lastName].filter(Boolean).join(' ') || valueOf(rows, 'company') || 'Visiteur';

    let subject = `${typeLabel} — ${personName}`;
    if (type === 'audit') subject = `Demande d’audit SEO — ${valueOf(rows, 'website') || personName}`;

    const payload = {
      access_key: ACCESS_KEY,
      subject,
      from_name: personName,
      message: buildEmailHtml(rows, briefUnavailable)
    };
    if (email) {
      payload.from_email = email;
      payload.replyto = email;
    } else {
      payload.from_email = 'contact@studioinemore.fr';
    }

    const submitButtons = Array.from(form.querySelectorAll('button[type="submit"], [data-form-submit]'));
    const activeButton = submitter && submitter.tagName === 'BUTTON' ? submitter : null;
    sending = true;
    form.setAttribute('aria-busy', 'true');
    submitButtons.forEach((button) => {
      button.disabled = true;
    });
    if (activeButton) activeButton.classList.add('is-sending');
    setStatus('', null);

    try {
      const response = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      });
      let data = null;
      try {
        data = await response.json();
      } catch (error) {
        data = null;
      }
      if (!response.ok || (data && data.success === false)) {
        throw new Error((data && data.message) || 'send-failed');
      }

      if (dialog && dialog.open) dialog.close();
      resetFormState();

      const success = form.parentElement ? form.parentElement.querySelector('[data-form-success]') : null;
      if (success) {
        form.hidden = true;
        success.hidden = false;
        try {
          success.focus({ preventScroll: true });
        } catch (error) {
          success.focus();
        }
      } else {
        setStatus(SUCCESS_MESSAGE, 'success');
      }
    } catch (error) {
      if (dialog && dialog.open) dialog.close();
      setStatus(ERROR_MESSAGE, 'error');
    } finally {
      sending = false;
      form.removeAttribute('aria-busy');
      submitButtons.forEach((button) => {
        button.disabled = false;
      });
      if (activeButton) activeButton.classList.remove('is-sending');
    }
  });

  /* ---------- « Faire une autre demande » ---------- */
  const successBox = form.parentElement ? form.parentElement.querySelector('[data-form-success]') : null;
  if (successBox) {
    successBox.querySelectorAll('[data-form-again]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        successBox.hidden = true;
        form.hidden = false;
        setStatus('', null);
        resetFormState();
        if (isStepped) showStep(0, { focus: false });
        const href = link.getAttribute('href');
        if (href && href !== window.location.pathname + window.location.search) {
          window.history.replaceState(null, '', href);
        }
        const firstInput = form.querySelector(
          '.site-form__step.is-current input:not([type="hidden"]):not([name="fax"]), .site-form__step input:not([type="hidden"]):not([name="fax"]), select, textarea'
        );
        if (firstInput) {
          try {
            firstInput.focus({ preventScroll: true });
          } catch (error) {
            firstInput.focus();
          }
        }
      });
    });
  }
}

export function initSiteForms(options = {}) {
  const reduced = options.reducedMotion;
  const prefersReduced = () => {
    if (reduced && typeof reduced === 'object' && 'matches' in reduced) return reduced.matches;
    if (typeof reduced === 'boolean') return reduced;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  };

  createGlobalListeners();
  initSwitcher(prefersReduced);
  document.querySelectorAll('[data-site-form]').forEach((form) => initForm(form, prefersReduced));
}
