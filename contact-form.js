(() => {
  const form = document.getElementById('phaos-enquiry');
  if (!form) return;
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById('enquiry-status');
  const label = button.textContent;
  let busy = false, previous = '', requestId = '';
  function show(message, state) {
    status.textContent = message;
    status.dataset.state = state;
    status.hidden = false;
  }
  function resetCaptcha() {
    if (window.turnstile) try { window.turnstile.reset(); } catch (_) {}
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !form.reportValidity()) return;
    const data = new FormData(form);
    const fields = Object.fromEntries(['name', 'email', 'organisation', 'topic', 'message'].map(k => [k, String(data.get(k) || '').trim()]));
    const captcha = String(data.get('cf-turnstile-response') || '');
    if (!captcha) {
      show('Please complete the security check, then send your enquiry.', 'error');
      return;
    }
    const fingerprint = JSON.stringify(fields);
    if (fingerprint !== previous || !requestId) {
      requestId = crypto.randomUUID();
      previous = fingerprint;
    }
    busy = true;
    button.disabled = true;
    button.textContent = 'Sending…';
    form.setAttribute('aria-busy', 'true');
    show('Sending your enquiry securely…', 'pending');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({...fields, captcha, honey: String(data.get('_honey') || ''), requestId}),
        credentials: 'same-origin',
        cache: 'no-store',
        signal: AbortSignal.timeout(45000)
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        const message = result.code === 'captcha' ? 'The security check expired or failed. Please complete it again — your details are still here.'
          : result.code === 'invalid' ? 'Please check your contact details and try again.'
          : 'We couldn’t confirm delivery. Your details are still here; please try again in a moment, or email daniel@phaosai.org.';
        show(message, 'error');
        return;
      }
      form.reset();
      previous = ''; requestId = '';
      show('Thank you — your enquiry has been sent. Our team will be in touch.', 'success');
      status.focus({preventScroll:true});
    } catch (_) {
      show('We couldn’t confirm delivery. Your details are still here; please try again in a moment, or email daniel@phaosai.org.', 'error');
    } finally {
      resetCaptcha();
      busy = false;
      button.disabled = false;
      button.textContent = label;
      form.removeAttribute('aria-busy');
    }
  });
})();
