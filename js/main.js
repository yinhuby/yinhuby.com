/* ==========================================================================
   Silverlake Industrial Co., Limited — Global Behaviour Layer
   Site: https://yinhuby.com/
   --------------------------------------------------------------------------
   [复用-B] This is the ONLY JavaScript file in the project.
   Every HTML page references it with <script src="js/main.js" defer></script>
   and must not contain inline script logic.

   Responsibilities:
     A) Inject shared header           F) Nav toggle, smooth scroll, back-to-top,
     B) Inject shared footer              news filter, contact form validation
     C) SEO config + JSON-LD injection  G) Active nav from location.pathname
     D) IntersectionObserver reveals    H) app-ads.txt is NOT handled here
     E) SVG sprite loader
   ========================================================================== */
(function () {
  'use strict';

  /* Mark the document as script-enabled immediately. The hidden state of
     reveal animations is gated behind this class, so a visitor without JS
     (or with a failed script) always sees the complete page. */
  document.documentElement.classList.add('js');

  /* ----------------------------------------------------------------------
     0. SITE DATA — single source of truth for company information.
        Placeholder tokens ({{...}}) used across HTML resolve from here.
     ---------------------------------------------------------------------- */
  var SITE = {
    company: 'Silverlake Industrial Co., Limited',
    companyShort: 'Silverlake Industrial',
    address: 'Rm 316 3/F 143 WAI YIP ST, Kwun Tong, HK',
    website: 'yinhuby.com',
    siteUrl: 'https://yinhuby.com/',
    emailSupport: 'support@yinhuby.com',
    emailAccount: 'caoyong@yinhuby.com',
    phone: '+852 2748 6620',
    scope:
      'Industrial investment and supply chain operation; international trade and ' +
      'distribution of various goods; product research and development, brand operation; ' +
      'business consultation and project planning'
  };

  var TOKENS = {
    COMPANY_NAME: SITE.company,
    COMPANY_SHORT: SITE.companyShort,
    ADDRESS: SITE.address,
    WEBSITE: SITE.website,
    EMAIL_SUPPORT: SITE.emailSupport,
    EMAIL_ACCOUNT: SITE.emailAccount,
    PHONE: SITE.phone,
    BUSINESS_SCOPE: SITE.scope
  };

  var TOKEN_RE = /\{\{\s*([A-Z_]+)\s*\}\}/g;

  /* ----------------------------------------------------------------------
     1. HELPERS
     ---------------------------------------------------------------------- */
  function el(tag, attrs, html) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === 'class') node.className = attrs[key];
        else if (key === 'href' || key === 'src' || key === 'id' || key === 'type' ||
                 key === 'rel' || key === 'target' || key === 'aria-label' ||
                 key === 'aria-expanded' || key === 'aria-controls' || key === 'role') {
          node.setAttribute(key, attrs[key]);
        } else {
          node.setAttribute(key, attrs[key]);
        }
      });
    }
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

  function icon(id, cls) {
    return '<svg class="ico ' + (cls || '') + '" aria-hidden="true" focusable="false"><use href="#' + id + '"></use></svg>';
  }

  function mascot(id, extraClass) {
    return '<span class="mascot ' + (extraClass || '') + '" data-mascot="' + id + '"></span>';
  }

  function currentPath() {
    var path = window.location.pathname;
    if (!path || path === '/') return '/';
    if (/\/index\.html$/i.test(path)) return '/';
    return path;
  }

  /* ----------------------------------------------------------------------
     2. [复用-C] SHARED HEADER
     ---------------------------------------------------------------------- */
  function buildHeader() {
    var header = document.getElementById('site-header');
    if (!header) return;

    header.className = 'site-header';
    header.setAttribute('role', 'banner');

    var links = [
      { href: '/', label: 'Home', key: 'home' },
      { href: '/services.html', label: 'Services', key: 'services' },
      { href: '/culture.html', label: 'Culture', key: 'culture' },
      { href: '/news.html', label: 'News', key: 'news' },
      { href: '/contact.html', label: 'Contact', key: 'contact' }
    ];

    var navItems = links.map(function (item) {
      return '<li><a href="' + item.href + '" data-nav="' + item.key + '">' + item.label + '</a></li>';
    }).join('');

    header.innerHTML =
      '<div class="container header-inner">' +
        '<a class="brand" href="/" aria-label="' + SITE.company + ' — home">' +
          '<svg class="brand-mark" aria-hidden="true" focusable="false"><use href="#logo"></use></svg>' +
          '<span class="brand-name">Silverlake<span>Industrial</span></span>' +
        '</a>' +
        '<nav class="nav" id="primary-nav" aria-label="Primary">' +
          '<ul>' + navItems + '</ul>' +
        '</nav>' +
        '<div class="header-actions">' +
          '<a class="btn btn--primary btn--sm" href="/contact.html">' +
            'Talk to us' + icon('arrow-right') +
          '</a>' +
          '<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="primary-nav" aria-label="Open navigation menu">' +
            '<svg class="ico ico-menu" aria-hidden="true" focusable="false"><use href="#menu"></use></svg>' +
            '<svg class="ico ico-close" aria-hidden="true" focusable="false"><use href="#close"></use></svg>' +
          '</button>' +
        '</div>' +
      '</div>';
  }

  /* ----------------------------------------------------------------------
     3. [复用-D] SHARED FOOTER
     ---------------------------------------------------------------------- */
  function buildFooter() {
    var footer = document.getElementById('site-footer');
    if (!footer) return;

    footer.className = 'site-footer';
    footer.setAttribute('role', 'contentinfo');

    footer.innerHTML =
      '<div class="container">' +
        '<div class="footer-inner">' +
          '<div class="footer-brand">' +
            '<a class="brand" href="/">' +
              '<svg class="brand-mark" aria-hidden="true" focusable="false"><use href="#logo"></use></svg>' +
              '<span class="brand-name">Silverlake<span>Industrial</span></span>' +
            '</a>' +
            '<p>' + SITE.company + ' operates industrial investment, supply chain operation and international trade networks for partners across Asia-Pacific and beyond.</p>' +
            '<p class="footer-scope">Business scope: ' + SITE.scope + '.</p>' +
          '</div>' +
          '<div class="footer-col">' +
            '<h4>Explore</h4>' +
            '<ul>' +
              '<li><a href="/">Home</a></li>' +
              '<li><a href="/services.html">Services</a></li>' +
              '<li><a href="/culture.html">Culture</a></li>' +
              '<li><a href="/news.html">News</a></li>' +
              '<li><a href="/contact.html">Contact</a></li>' +
            '</ul>' +
          '</div>' +
          '<div class="footer-col">' +
            '<h4>Business Lines</h4>' +
            '<ul>' +
              '<li><a href="/services.html#industrial-investment">Industrial Investment</a></li>' +
              '<li><a href="/services.html#supply-chain">Supply Chain Operation</a></li>' +
              '<li><a href="/services.html#international-trade">International Trade</a></li>' +
              '<li><a href="/services.html#distribution">Distribution of Goods</a></li>' +
              '<li><a href="/services.html#rnd">Product R&amp;D</a></li>' +
              '<li><a href="/services.html#brand">Brand Operation</a></li>' +
              '<li><a href="/services.html#consulting">Business Consultation</a></li>' +
              '<li><a href="/services.html#planning">Project Planning</a></li>' +
            '</ul>' +
          '</div>' +
          '<div class="footer-col">' +
            '<h4>Get in touch</h4>' +
            '<ul class="footer-contact">' +
              '<li>' + icon('map-pin') + '<span>' + SITE.address + '</span></li>' +
              '<li>' + icon('mail') + '<a href="mailto:' + SITE.emailSupport + '">' + SITE.emailSupport + '</a></li>' +
              '<li>' + icon('users') + '<a href="mailto:' + SITE.emailAccount + '">' + SITE.emailAccount + '</a></li>' +
              '<li>' + icon('globe') + '<a href="https://' + SITE.website + '" rel="noopener">' + SITE.website + '</a></li>' +
            '</ul>' +
          '</div>' +
        '</div>' +
        '<div class="footer-legal">' +
          '<p>© <span data-year></span> ' + SITE.company + '. All rights reserved.</p>' +
          '<nav aria-label="Legal">' +
            '<a href="/privacy.html">Privacy Policy</a>' +
            '<a href="/terms.html">Terms of Service</a>' +
          '</nav>' +
        '</div>' +
      '</div>';
  }

  /* ----------------------------------------------------------------------
     4. TOKEN RESOLUTION — replaces {{TOKEN}} left in static HTML.
     ---------------------------------------------------------------------- */
  function resolveTokens(root) {
    var scope = root || document.body;
    if (!scope) return;

    var walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT, null);
    var textNodes = [];
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && TOKEN_RE.test(node.nodeValue)) {
        TOKEN_RE.lastIndex = 0;
        textNodes.push(node);
      }
      TOKEN_RE.lastIndex = 0;
    }

    textNodes.forEach(function (textNode) {
      textNode.nodeValue = textNode.nodeValue.replace(TOKEN_RE, function (match, key) {
        return Object.prototype.hasOwnProperty.call(TOKENS, key) ? TOKENS[key] : match;
      });
    });

    var withAttrs = scope.querySelectorAll ? scope.querySelectorAll('[href],[title],[placeholder],[aria-label],[data-value]') : [];
    Array.prototype.forEach.call(withAttrs, function (node) {
      ['href', 'title', 'placeholder', 'aria-label', 'data-value'].forEach(function (attr) {
        var value = node.getAttribute(attr);
        if (value && TOKEN_RE.test(value)) {
          TOKEN_RE.lastIndex = 0;
          node.setAttribute(attr, value.replace(TOKEN_RE, function (match, key) {
            return Object.prototype.hasOwnProperty.call(TOKENS, key) ? TOKENS[key] : match;
          }));
          TOKEN_RE.lastIndex = 0;
        }
      });
    });
  }

  /* ----------------------------------------------------------------------
     5. [复用-F] SEO CONFIG + JSON-LD
     ---------------------------------------------------------------------- */
  var SEO = {
    '/': {
      title: 'Silverlake Industrial — Industrial Investment & Global Supply Chain',
      description: 'Silverlake Industrial Co., Limited delivers industrial investment, supply chain operation, international trade and distribution, product R&D, brand operation, business consultation and project planning.',
      og: 'website'
    },
    '/services.html': {
      title: 'Services — 8 Integrated Business Lines & Management App',
      description: 'Eight integrated business lines, from industrial investment and supply chain operation to international trade, distribution, R&D, brand operation, consulting and project planning — all managed through the Silverlake mobile app.',
      og: 'website'
    },
    '/culture.html': {
      title: 'Culture — Mission, Values & Milestones',
      description: 'The mission, vision and values behind Silverlake Industrial, our milestone timeline, team spirit and global compliance and CSR commitments.',
      og: 'website'
    },
    '/news.html': {
      title: 'Newsroom — Trade, Supply Chain & Company Updates',
      description: 'Company announcements, international trade briefings, supply chain updates, product R&D notes and investment news from Silverlake Industrial Co., Limited.',
      og: 'website'
    },
    '/contact.html': {
      title: 'Contact — Talk to Our Investment & Trade Desk',
      description: 'Reach Silverlake Industrial Co., Limited in Kwun Tong, Hong Kong. Business support, key account enquiries, partnership requests and project consultation.',
      og: 'website'
    },
    '/privacy.html': {
      title: 'Privacy Policy',
      description: 'How Silverlake Industrial Co., Limited collects, uses, shares and protects personal data across our website and mobile applications, including advertising and regional privacy rights.',
      og: 'article'
    },
    '/terms.html': {
      title: 'Terms of Service',
      description: 'Terms governing your use of the Silverlake Industrial website and mobile management applications, including accounts, subscriptions, third-party services and dispute resolution.',
      og: 'article'
    }
  };

  function setMeta(attr, key, content) {
    var node = document.querySelector('meta[' + attr + '="' + key + '"]');
    if (!node) {
      node = document.createElement('meta');
      node.setAttribute(attr, key);
      document.head.appendChild(node);
    }
    node.setAttribute('content', content);
  }

  function applySEO() {
    var path = currentPath();
    var entry = SEO[path];
    if (!entry) return;

    document.title = entry.title;

    setMeta('name', 'description', entry.description);
    setMeta('property', 'og:title', entry.title);
    setMeta('property', 'og:description', entry.description);
    setMeta('property', 'og:type', entry.og);
    setMeta('property', 'og:site_name', SITE.company);
    setMeta('property', 'og:url', SITE.siteUrl + path.replace(/^\//, ''));
    setMeta('property', 'og:image', SITE.siteUrl + 'images/hero.png');
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', entry.title);
    setMeta('name', 'twitter:description', entry.description);
    setMeta('name', 'twitter:image', SITE.siteUrl + 'images/hero.png');

    var canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', SITE.siteUrl + path.replace(/^\//, ''));
  }

  function injectJSONLD() {
    var data = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: SITE.company,
      legalName: SITE.company,
      url: SITE.siteUrl,
      logo: SITE.siteUrl + 'images/favicon.svg',
      description: SITE.scope,
      email: SITE.emailSupport,
      telephone: SITE.phone,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Rm 316, 3/F, 143 Wai Yip St',
        addressLocality: 'Kwun Tong',
        addressRegion: 'Hong Kong',
        addressCountry: 'HK'
      },
      sameAs: ['https://' + SITE.website],
      contactPoint: [{
        '@type': 'ContactPoint',
        contactType: 'business support',
        email: SITE.emailSupport,
        availableLanguage: ['English', 'Chinese']
      }],
      knowsAbout: [
        'Industrial investment',
        'Supply chain operation',
        'International trade',
        'Distribution of various goods',
        'Product research and development',
        'Brand operation',
        'Business consultation',
        'Project planning'
      ]
    };

    var script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data);
    document.head.appendChild(script);
  }

  /* ----------------------------------------------------------------------
     6. [复用-E] SPRITE LOADER
     ---------------------------------------------------------------------- */
  function loadSprite() {
    var root = document.documentElement;
    root.classList.add('sprite-pending');

    return fetch('images/sprite.svg')
      .then(function (response) {
        if (!response.ok) throw new Error('sprite ' + response.status);
        return response.text();
      })
      .then(function (text) {
        var holder = document.createElement('div');
        holder.innerHTML = text;
        var svg = holder.querySelector('svg');
        if (!svg) throw new Error('sprite parse failed');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        svg.style.position = 'absolute';
        svg.style.width = '0';
        svg.style.height = '0';
        svg.style.overflow = 'hidden';
        document.body.insertBefore(svg, document.body.firstChild);

        Array.prototype.forEach.call(document.querySelectorAll('[data-mascot]'), function (node) {
          var id = node.getAttribute('data-mascot');
          node.classList.add('mascot');
          node.innerHTML =
            '<svg class="mascot-svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><use href="#' + id + '"></use></svg>';
          node.setAttribute('data-mascot-ready', '1');
        });

        root.classList.remove('sprite-pending');
        root.classList.add('sprite-ready');
      })
      .catch(function () {
        root.classList.remove('sprite-pending');
        root.classList.add('sprite-missing');
        Array.prototype.forEach.call(document.querySelectorAll('[data-mascot]'), function (node) {
          node.setAttribute('data-mascot-ready', '0');
        });
      });
  }

  /* ----------------------------------------------------------------------
     7. [复用-G] SCROLL REVEALS
        Three independent safety nets so content can never stay invisible:
        a synchronous in-viewport sweep, an IntersectionObserver, and a
        rAF-throttled scroll/resize sweep.
     ---------------------------------------------------------------------- */
  function initReveals() {
    var items = document.querySelectorAll('.reveal, .fade-up, .fade-in, .slide-left, .slide-right, .zoom-in, .stagger');
    if (!items.length) return;

    var nodes = Array.prototype.slice.call(items);

    function reveal(node) {
      if (!node.classList.contains('in')) node.classList.add('in');
    }

    /* Net 1 — synchronous sweep: reveal whatever is already on screen. */
    function sweep() {
      var vh = window.innerHeight || document.documentElement.clientHeight;
      for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        if (node.classList.contains('in')) continue;
        var rect = node.getBoundingClientRect();
        if (rect.top < vh * 0.94 && rect.bottom > 0) reveal(node);
      }
    }

    sweep();

    /* Net 2 — IntersectionObserver drives the rest of the page. */
    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          reveal(entry.target);
          observer.unobserve(entry.target);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

      nodes.forEach(function (node) { observer.observe(node); });
    }

    /* Net 3 — throttled sweep as a fallback if the observer never fires. */
    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        sweep();
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
  }

  /* ----------------------------------------------------------------------
     8. NAVIGATION, SCROLL, BACK TO TOP
     ---------------------------------------------------------------------- */
  function initNav() {
    var header = document.getElementById('site-header');
    var toggle = header ? header.querySelector('.nav-toggle') : null;
    var nav = header ? header.querySelector('.nav') : null;

    if (toggle && nav) {
      toggle.addEventListener('click', function () {
        var open = nav.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
        header.classList.toggle('is-open', open);
        document.body.classList.toggle('nav-open', open);
      });

      nav.addEventListener('click', function (event) {
        if (event.target.closest('a')) {
          nav.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
          header.classList.remove('is-open');
          document.body.classList.remove('nav-open');
        }
      });
    }

    /* Active navigation from pathname */
    var path = currentPath();
    Array.prototype.forEach.call(document.querySelectorAll('[data-nav]'), function (link) {
      var key = link.getAttribute('data-nav');
      var target = key === 'home' ? '/' : '/' + key + '.html';
      if (path === target) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
      }
    });

    /* Header state on scroll */
    var onScroll = function () {
      if (!header) return;
      header.classList.toggle('is-scrolled', window.scrollY > 16);

      var toTop = document.querySelector('.to-top');
      if (toTop) toTop.classList.toggle('is-visible', window.scrollY > 420);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function initSmoothScroll() {
    document.addEventListener('click', function (event) {
      var link = event.target.closest('a[href^="#"]');
      if (!link) return;
      var hash = link.getAttribute('href');
      if (!hash || hash === '#' || hash.length < 2) return;

      var target = document.querySelector(hash);
      if (!target) return;

      event.preventDefault();
      var headerHeight = (document.getElementById('site-header') || {}).offsetHeight || 76;
      var top = target.getBoundingClientRect().top + window.scrollY - headerHeight - 12;
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      if (history.replaceState) history.replaceState(null, '', hash);
    });
  }

  function initBackToTop() {
    if (document.querySelector('.to-top')) return;
    var button = el('button', {
      'class': 'to-top',
      'type': 'button',
      'aria-label': 'Back to top'
    }, icon('arrow-up'));
    document.body.appendChild(button);
    button.addEventListener('click', function () {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  /* ----------------------------------------------------------------------
     9. NEWS FILTER
     ---------------------------------------------------------------------- */
  function initNewsFilter() {
    var bar = document.querySelector('[data-filter-bar]');
    if (!bar) return;

    var buttons = bar.querySelectorAll('[data-filter]');
    var cards = document.querySelectorAll('[data-category]');
    var empty = document.querySelector('[data-filter-empty]');

    Array.prototype.forEach.call(buttons, function (button) {
      button.addEventListener('click', function () {
        var filter = button.getAttribute('data-filter');

        Array.prototype.forEach.call(buttons, function (other) {
          other.classList.toggle('is-active', other === button);
          other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
        });

        var visible = 0;
        Array.prototype.forEach.call(cards, function (card) {
          var match = filter === 'all' || card.getAttribute('data-category') === filter;
          card.hidden = !match;
          if (match) {
            visible++;
            card.classList.remove('in');
            card.style.animation = 'none';
            /* force reflow so the reveal animation replays */
            void card.offsetWidth;
            card.style.animation = '';
            requestAnimationFrame(function () { card.classList.add('in'); });
          }
        });

        if (empty) empty.hidden = visible !== 0;
      });
    });
  }

  /* ----------------------------------------------------------------------
     10. CONTACT FORM VALIDATION
     ---------------------------------------------------------------------- */
  function initContactForm() {
    var form = document.querySelector('[data-contact-form]');
    if (!form) return;

    var status = form.querySelector('[data-form-status]');

    var validators = {
      'full-name': function (value) {
        if (!value.trim()) return 'Please tell us your name.';
        if (value.trim().length < 2) return 'Please enter at least 2 characters.';
        return '';
      },
      email: function (value) {
        if (!value.trim()) return 'We need an email address to reply.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim())) return 'That email address looks incomplete.';
        return '';
      },
      company: function (value) {
        if (!value.trim()) return 'Please provide your company name.';
        return '';
      },
      message: function (value) {
        if (!value.trim()) return 'Please add a short message.';
        if (value.trim().length < 10) return 'A little more detail helps us reply faster (10+ characters).';
        return '';
      },
      consent: function (value) {
        if (!value) return 'Please accept the Privacy Policy and Terms of Service to continue.';
        return '';
      }
    };

    function setError(field, message) {
      var wrap = field.closest('.field') || field.closest('.checkbox');
      if (!wrap) return;
      wrap.classList.toggle('has-error', !!message);
      var slot = wrap.querySelector('.field-error');
      if (slot) slot.textContent = message;
    }

    function validateField(field) {
      var name = field.getAttribute('name');
      var rule = validators[name];
      if (!rule) return true;
      var message = rule(field.type === 'checkbox' ? (field.checked ? 'on' : '') : field.value);
      setError(field, message);
      return !message;
    }

    Array.prototype.forEach.call(form.querySelectorAll('input, textarea, select'), function (field) {
      field.addEventListener('blur', function () { validateField(field); });
      field.addEventListener('input', function () {
        var wrap = field.closest('.field') || field.closest('.checkbox');
        if (wrap && wrap.classList.contains('has-error')) validateField(field);
      });
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var ok = true;
      var firstInvalid = null;

      Array.prototype.forEach.call(form.querySelectorAll('input[name], textarea[name], select[name]'), function (field) {
        if (!validateField(field)) {
          ok = false;
          if (!firstInvalid) firstInvalid = field;
        }
      });

      if (!ok) {
        if (status) {
          status.className = 'form-status form-status--err is-visible';
          status.textContent = 'Please correct the highlighted fields and try again.';
        }
        if (firstInvalid && firstInvalid.focus) firstInvalid.focus();
        return;
      }

      if (status) {
        status.className = 'form-status form-status--ok is-visible';
        status.textContent =
          'Thank you. Your enquiry has been recorded. Our business support team will reply to ' +
          'your email address shortly.';
      }
      form.reset();
    });
  }

  /* ----------------------------------------------------------------------
     11. MISC
     ---------------------------------------------------------------------- */
  function initYear() {
    var year = String(new Date().getFullYear());
    Array.prototype.forEach.call(document.querySelectorAll('[data-year]'), function (node) {
      node.textContent = year;
    });
  }

  function initStatBars() {
    /* Widths are declared inline-free via data attributes mapped to CSS vars. */
    Array.prototype.forEach.call(document.querySelectorAll('.stat-bar i[data-width]'), function (bar) {
      bar.style.setProperty('--w', bar.getAttribute('data-width'));
    });
  }

  /* ----------------------------------------------------------------------
     12. BOOT
        Each step is isolated: one failing feature must never take the
        whole page down with it.
     ---------------------------------------------------------------------- */
  function boot() {
    var steps = [
      ['header', buildHeader],
      ['footer', buildFooter],
      ['tokens', function () { resolveTokens(document.body); }],
      ['year', initYear],
      ['seo', applySEO],
      ['json-ld', injectJSONLD],
      ['reveals', initReveals],
      ['nav', initNav],
      ['smooth-scroll', initSmoothScroll],
      ['back-to-top', initBackToTop],
      ['news-filter', initNewsFilter],
      ['contact-form', initContactForm],
      ['stat-bars', initStatBars],
      ['sprite', loadSprite]
    ];

    steps.forEach(function (step) {
      try {
        step[1]();
      } catch (error) {
        if (window.console && window.console.warn) {
          window.console.warn('[silverlake] init step failed: ' + step[0], error);
        }
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
