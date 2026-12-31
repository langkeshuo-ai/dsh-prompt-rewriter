window.__ModuleLoader__.load({
  id: 'dsh-fold-fix',
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;

    var STYLE_ID = 'dsh-fold-fix';
    var CSS = [
      // The user bubble is near-black (#070707) with white ink. Anything inside it
      // that paints its own dark colour becomes invisible, so pin the ink and make
      // descendants inherit it.
      '.bt-ububble{color:var(--bt-user-ink,#fcfcfc)!important}',
      '.bt-ububble *{color:inherit!important}',
      // Fold previews lose their text to the 40px fade mask, which reads as a solid
      // bar on the dark bubble.
      '[data-folded] .bt-fold-body{mask-image:none!important;-webkit-mask-image:none!important}'
    ].join('');

    // Colour stopgap that does not depend on class names: any descendant of a user
    // bubble whose computed ink is too dark to read on the bubble is repainted with
    // the bubble's own text colour.
    function luminance(color) {
      var m = /rgba?\(([^)]+)\)/.exec(color || '');
      if (!m) return null;
      var parts = m[1].split(',').map(function (v) { return parseFloat(v); });
      if (parts.length < 3) return null;
      if (parts.length > 3 && parts[3] === 0) return null;
      return (0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]) / 255;
    }

    function repaint(root) {
      if (!root || root.nodeType !== 1) return;
      var bubbles = [];
      if (root.classList && root.classList.contains('bt-ububble')) bubbles.push(root);
      if (root.querySelectorAll) {
        var found = root.querySelectorAll('.bt-ububble');
        for (var b = 0; b < found.length; b += 1) bubbles.push(found[b]);
      }
      for (var i = 0; i < bubbles.length; i += 1) {
        var bubble = bubbles[i];
        var ink = getComputedStyle(bubble).color;
        if (luminance(ink) === null || luminance(ink) < 0.6) ink = '#fcfcfc';
        var nodes = bubble.querySelectorAll('*');
        for (var n = 0; n < nodes.length; n += 1) {
          var node = nodes[n];
          if (node.getAttribute('data-fold-fix-ink') === ink) continue;
          var value = luminance(getComputedStyle(node).color);
          if (value === null || value >= 0.6) continue;
          node.style.setProperty('color', ink, 'important');
          node.setAttribute('data-fold-fix-ink', ink);
        }
      }
    }

    function start(ctx) {
      try {
        if (typeof document === 'undefined') return;
        if (!document.getElementById(STYLE_ID)) {
          var el = document.createElement('style');
          el.id = STYLE_ID;
          el.textContent = CSS;
          document.head.appendChild(el);
        }

        repaint(document.body);

        var pending = false;
        var observer = new MutationObserver(function () {
          if (pending) return;
          pending = true;
          requestAnimationFrame(function () {
            pending = false;
            repaint(document.body);
          });
        });
        observer.observe(document.body, { childList: true, subtree: true });

        if (ctx && typeof ctx.effect === 'function') {
          ctx.effect(function () {
            return function () {
              observer.disconnect();
              var node = document.getElementById(STYLE_ID);
              if (node) node.remove();
            };
          }, 'dsh-fold-fix: readable user bubble');
        }
      } catch (error) {
        if (typeof console !== 'undefined') console.warn('[dsh-fold-fix]', error);
      }
    }

    exports.apply = start;
    exports.inject = [];
    return module.exports;
  }
});
