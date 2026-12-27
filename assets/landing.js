/*
  Daybook landing page.
  The page reads and the form posts without this file. It adds three things:
  the Source value from the URL, text validation, and an inline confirmation.
*/
(function () {
  'use strict';

  var doc = document;

  // ---- URL parameters: only short plain tokens are accepted
  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(window.location.search);
    if (!m) { return ''; }
    var v;
    try { v = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { return ''; }
    return /^[A-Za-z0-9_-]{1,40}$/.test(v) ? v : '';
  }

  var src = param('src');
  var angle = param('a');

  // ---- Source field: landing, landing|src=..., landing|src=...|a=...
  var source = doc.getElementById('f-source');
  if (source) {
    var value = 'landing';
    if (src) { value += '|src=' + src; }
    if (angle) { value += '|a=' + angle; }
    source.value = value;
  }

  // ---- Headline variant for communities with plate-reader exposure
  if (angle === 'privacy') {
    var h1 = doc.getElementById('headline');
    if (h1) {
      h1.innerHTML = '<span class="h1-line">Camera review with no</span> <span class="h1-line">license plate reading.</span>';
    }
  }

  // ---- Form
  var form = doc.getElementById('pilot-form');
  var sink = doc.getElementById('daybook-response');
  var done = doc.getElementById('pilot-done');
  if (!form || !sink || !done) { return; }

  var button = form.querySelector('button[type="submit"]');
  var buttonText = button.querySelector('.btn__text');
  var formError = doc.getElementById('form-error');
  var trap = doc.getElementById('f-website');
  var note = doc.getElementById('form-note');
  var sending = false;
  var timer = null;

  form.setAttribute('novalidate', '');

  var MESSAGES = {
    'f-name': 'Error: enter your name.',
    'f-email': 'Error: enter an email address we can reply to, such as name@example.org.',
    'f-role': 'Error: choose your role.',
    'f-community': 'Error: enter the community name and city.',
    'f-homes': 'Error: enter the number of homes. An estimate is fine.',
    'f-cameras': 'Error: say what cameras and services the community has today. "Not sure" is fine.'
  };

  function errorNode(field) {
    return doc.getElementById(field.id + '-error');
  }

  function setError(field, message) {
    var node = errorNode(field);
    if (!node) { return; }
    var help = field.getAttribute('data-help');
    if (message) {
      node.textContent = message;
      node.hidden = false;
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', (help ? help + ' ' : '') + node.id);
    } else {
      node.textContent = '';
      node.hidden = true;
      field.removeAttribute('aria-invalid');
      if (help) { field.setAttribute('aria-describedby', help); } else { field.removeAttribute('aria-describedby'); }
    }
  }

  function check(field) {
    var v = (field.value || '').replace(/^\s+|\s+$/g, '');
    var ok = v.length > 0;
    if (ok && field.type === 'email') { ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
    setError(field, ok ? '' : MESSAGES[field.id]);
    return ok;
  }

  var required = Array.prototype.slice.call(form.querySelectorAll('[required]'));

  required.forEach(function (field) {
    field.addEventListener('blur', function () {
      if (field.getAttribute('aria-invalid') === 'true') { check(field); }
    });
  });

  function setSending(on) {
    sending = on;
    buttonText.textContent = on ? 'Sending' : 'Request a pilot';
    if (on) { button.setAttribute('aria-disabled', 'true'); } else { button.removeAttribute('aria-disabled'); }
  }

  function showDone() {
    window.clearTimeout(timer);
    sending = false;
    form.hidden = true;
    if (note) { note.hidden = true; }
    done.hidden = false;
    done.focus();
  }

  function showFailure() {
    setSending(false);
    formError.textContent = 'Error: we could not confirm that the request was sent. Try again, or open the request form directly using the link below.';
    formError.hidden = false;
  }

  form.addEventListener('submit', function (event) {
    if (sending) { event.preventDefault(); return; }
    formError.hidden = true;

    // A filled trap field means an automated submission: show the confirmation, send nothing.
    if (trap && trap.value) { event.preventDefault(); showDone(); return; }

    var firstBad = null;
    required.forEach(function (field) {
      if (!check(field) && !firstBad) { firstBad = field; }
    });
    if (firstBad) { event.preventDefault(); firstBad.focus(); return; }

    // The browser now posts the form into the hidden frame.
    setSending(true);
    timer = window.setTimeout(showFailure, 15000);
  });

  // The frame's document is on another origin, so the only signal is that it loaded.
  sink.addEventListener('load', function () {
    if (sending) { showDone(); }
  });
})();
