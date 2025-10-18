(() => {
  // 1) Only run on the homepage
  const onHome = () => window.location.pathname.replace(/\/+$/, "") === "";
  if (!onHome()) {
    console.log("wrong page");
    return;
  }

  // 2) Settings
  const settings = {
    id: "carousel-v1",
    heroAnchor: ".Section1.has-components", // place after this section
    openInNewTab: true,
    text: {
      title: "Beğenebileceğinizi düşündüklerimiz",
      freeShipping: "Ücretsiz Kargo",
      loading: "Öneriler yükleniyor…",
      loadError: "Ürünleri yüklerken bir sorun oluştu.",
      retry: "Tekrar Dene",
      prev: "Önceki",
      next: "Sonraki",
    },
    dataUrl:
      "https://gist.githubusercontent.com/sevindi/8bcbde9f02c1d4abe112809c974e1f49/raw/9bf93b58df623a9b16f1db721cd0a7a539296cf0/products.json",
    lsKeyProducts: "products_cache", // 2nd run reads from here
    lsKeyFavs: "favorites_cache", // favorites array
    card: { width: 245.2, gap: 16, imgH: 220, maxVisible: 5 }, // matches site
  };

  // small helpers
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);

  const readJson = (k, fallback = null) => {
    try {
      const raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  };
  const writeJson = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };

  const parsePrice = (x) => {
    if (typeof x === "number") return x;
    if (x == null) return null;
    const s = String(x)
      .replace(/[^\d,.-]/g, "")
      .replaceAll(".", "")
      .replace(",", ".");
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : null;
  };
  // Price format
  const formatTRY = (n) =>
    n == null || !isFinite(n)
      ? ""
      : n.toLocaleString("tr-TR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }) + " TL";
  const percentOff = (price, original) =>
    isFinite(price) && isFinite(original) && original > price
      ? Math.round((1 - price / original) * 100)
      : null;

  // favorites live as an array in localStorage
  const favorites = new Set(
    (() => {
      const raw = readJson(settings.lsKeyFavs, []);
      return Array.isArray(raw) ? raw.filter(Boolean) : [];
    })()
  );

  // data load (2nd run uses local, no fetch)
  async function getProducts() {
    const cached = readJson(settings.lsKeyProducts, null);
    if (Array.isArray(cached) && cached.length) return cached;

    const res = await fetch(settings.dataUrl, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
    });
    if (!res.ok) throw new Error("fetch failed: " + res.status);
    const json = await res.json();
    const arr = Array.isArray(json) ? json : [];

    const products = arr.map((p, i) => ({
      id: p.id ?? p.sku ?? p.code ?? `prod-${i}`,
      brand: p.brand ?? "",
      title: p.title ?? p.name ?? "",
      image: p.image ?? p.img ?? p.thumbnail ?? "",
      url: p.url ?? p.link ?? "#",
      price: parsePrice(p.price),
      original_price: parsePrice(p.original_price ?? p.old_price),
      rating: p.rating ?? p.stars ?? null,
      reviews: p.reviews ?? p.review_count ?? null,
      freeShipment: Boolean(p.freeShipment ?? p.free_shipping),
      promoText: p.promoText ?? p.promotion ?? "",
    }));

    writeJson(settings.lsKeyProducts, products);
    return products;
  }

  // tiny DOM builder
  const h = (tag, opts = {}) => {
    const n = document.createElement(tag);
    const { className, attrs, style, text, html } = opts;
    if (className) n.className = className;
    if (attrs)
      Object.entries(attrs).forEach(
        ([k, v]) => v != null && n.setAttribute(k, String(v))
      );
    if (style) Object.assign(n.style, style);
    if (text != null) n.textContent = text;
    if (html != null) n.innerHTML = html;
    return n;
  };

  // price block
  function renderPrice(price, original) {
    const wrap = h("div", {
      className: "product-item__price list-view ng-star-inserted",
    });
    const show = h("eb-price-show", { className: "ng-star-inserted" });
    const box = h("div", { className: "price-box price-box--list" });
    const gc = h("div", { className: "price-group-container" });
    const g1 = h("div", { className: "price-group-1" });

    const blockOriginal = h("div", { className: "original-price" });
    const hasDiscount =
      isFinite(original) && isFinite(price) && original > price;

    if (hasDiscount) {
      // old price + % badge
      blockOriginal.append(
        h("span", { className: "old-price", text: " " + formatTRY(original) }),
        h("span", {
          className: "discount ng-star-inserted",
          text: "%" + percentOff(price, original),
        })
      );
      // current discounted
      const d = h("div", { className: "discounted-price ng-star-inserted" });
      d.append(h("strong", { text: " " + formatTRY(price) }));
      g1.append(blockOriginal, d);
    } else {
      // current non-discounted
      blockOriginal.append(
        h("span", {
          className: "current-price bigger-price",
          text: " " + formatTRY(price),
        })
      );
      g1.append(blockOriginal);
    }

    gc.append(g1);
    box.append(gc);
    show.append(box);
    wrap.append(show);
    return wrap;
  }

  // favorites (heart)
  function renderHeart(id) {
    const shell = h("div", {
      style: { position: "absolute", top: "8px", right: "8px" },
    });
    const btn = h("button", {
      className: "heart",
      attrs: {
        type: "button",
        "aria-pressed": "false",
        title: "Favorilere ekle / çıkar",
      },
      style: {
        cursor: "pointer",
        background: "none",
        border: "none",
        padding: "0",
      },
    });
    const iconW = h("div", { className: "icon-wrapper" });
    const outline = h("i", { className: "toys-icon toys-icon-heart-outline" });
    const filled = h("i", {
      className: "toys-icon toys-icon-heart-orange-outline hovered",
    });

    const sync = () => {
      const active = favorites.has(id);
      outline.style.display = active ? "none" : "inline-block";
      filled.style.display = active ? "inline-block" : "none";
      btn.setAttribute("aria-pressed", String(active));
    };

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      favorites.has(id) ? favorites.delete(id) : favorites.add(id);
      writeJson(settings.lsKeyFavs, [...favorites]);
      sync();
    });

    iconW.append(outline, filled);
    btn.append(iconW);
    shell.append(btn);
    sync();
    return shell;
  }

  // product card
  function renderCard(p) {
    const owlItem = h("div", {
      className: "owl-item ng-star-inserted active",
      style: {
        width: settings.card.width + "px",
        marginRight: settings.card.gap + "px",
      },
    });

    const outer = h("div", {
      className: "ins-web-smart-recommender-box-item ng-star-inserted",
    });
    const box = h("div", {
      className:
        "ins-product-box ins-element-link ins-add-to-cart-wrapper ins-sr-api",
      attrs: { "ins-product-id": p.id || "" },
    });
    const citem = h("eb-carousel-product-item");
    const litem = h("eb-product-list-item");
    const item = h("div", {
      className: "product-item",
      style: {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      },
    });

    const linkWrap = h("eb-generic-link", {
      className: "product-item-anchor",
      attrs: { tabindex: "-1" },
    });
    const a = h("a", {
      className: "product-item-anchor ng-star-inserted",
      attrs: {
        href: p.url || "#",
        target: settings.openInNewTab ? "_blank" : "_self",
        rel: settings.openInNewTab ? "noopener" : undefined,
        "aria-label": p.title || "ürün",
      },
    });

    // image + badges
    const info = h("div", {
      className: "poduct-item-info-group ng-star-inserted",
    });
    const fig = h("figure", {
      className: "product-item__img list-view",
      style: {
        height: settings.card.imgH + "px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "8px",
      },
    });

    const line = h("div", { className: "product-item__line-badge" });
    if (p.freeShipment) {
      const free = h("div", {
        className: "line-badge free-shipment ng-star-inserted",
      });
      free.append(
        h("i", { className: "toys-icon toys-icon-truck" }),
        h("span", { text: settings.text.freeShipping })
      );
      line.append(free);
    }

    const cxm = h("cx-media", {
      className: "is-initialized",
      style: { display: "contents", maxWidth: "50%" },
      attrs: { format: "product" },
    });
    cxm.append(
      h("img", {
        className: "ng-star-inserted lazyloaded",
        attrs: {
          alt: p.title || "ürün",
          title: p.title || "ürün",
          src: p.image || "",
          srcset: p.image || "",
          loading: "lazy",
        },
        style: { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" },
      })
    );
    fig.append(line, cxm);

    // text bits
    const content = h("div", { className: "product-item-content" });
    const h2 = h("h2", { className: "product-item__brand" });
    h2.append(
      h("b", { text: p.brand ? p.brand + " - " : "" }),
      h("span", { className: "description plist-desc", text: p.title || "" })
    );

    const stars = h("div", {
      className: "d-flex stars-wrapper align-items-center",
    });
    if (p.rating != null) {
      const s = h("cx-star-rating", { attrs: { disabled: "true" } });
      s.style.setProperty(
        "--star-fill",
        String(clamp(Number(p.rating) || 0, 0, 5))
      );
      for (let i = 0; i < 5; i++)
        s.append(
          h("cx-icon", {
            className: "star cx-icon fas fa-star ng-star-inserted",
            attrs: { role: "button", "aria-label": "\u00A0" },
          })
        );
      stars.append(s);
    }
    if (p.reviews != null)
      stars.append(
        h("p", {
          className: "review-count ng-star-inserted",
          text: `(${p.reviews})`,
        })
      );

    const promos = h("div", { className: "promotions" });
    if (p.promoText) {
      const pc = h("div", {
        className: "promotion-container ng-star-inserted",
      });
      pc.append(
        h("i", { className: "toys-icon toys-icon-money" }),
        h("span", { text: p.promoText })
      );
      promos.append(pc);
    }

    content.append(h2, stars, promos);
    info.append(fig, content);

    a.append(info, renderPrice(p.price, p.original_price));
    linkWrap.append(a);

    item.append(linkWrap, renderHeart(p.id));
    litem.append(item);
    citem.append(litem);
    box.append(citem);
    outer.append(box);
    owlItem.append(outer);

    // Card click & keyboard open (not when clicking the heart)
    owlItem.tabIndex = 0;
    owlItem.addEventListener("click", (e) => {
      if (e.target instanceof Element && e.target.closest(".heart")) return;
      const href = a.getAttribute("href");
      if (href && href !== "#")
        window.open(
          href,
          settings.openInNewTab ? "_blank" : "_self",
          settings.openInNewTab ? "noopener" : undefined
        );
    });
    owlItem.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const href = a.getAttribute("href");
        if (href && href !== "#")
          window.open(
            href,
            settings.openInNewTab ? "_blank" : "_self",
            settings.openInNewTab ? "noopener" : undefined
          );
      }
    });

    return owlItem;
  }

  // shell: title, stage, arrows, css
  function buildShell() {
    const section = h("section", {
      attrs: { id: settings.id },
      style: {
        width: "100%",
        position: "relative",
        margin: "24px 0",
        overflow: "visible",
      },
    });
    const title = h("h2", {
      text: settings.text.title,
      style: {
        fontWeight: "700",
        fontSize: "24px",
        lineHeight: "1.2",
        margin: "0 0 12px",
      },
    });

    const outer = h("div", {
      className: "owl-stage-outer",
      style: { overflow: "hidden", width: "100%", margin: "0 auto" },
    });
    const stage = h("div", {
      className: "owl-stage",
      style: {
        display: "flex",
        transform: "translate3d(0px,0px,0px)",
        transition: "transform 400ms cubic-bezier(.2,.6,.2,1)",
      },
    });

    const css = h("style", {
      html: `
      #${settings.id} .owl-item { flex: 0 0 auto; }
      #${settings.id} .product-item__img.list-view img { width:100%; height:auto; display:block; }

      /* Old price as-is; CURRENT price (normal or discounted) at 20px */
      #${settings.id} .price-box--list .old-price { color: var(--Neutral-600, #A2B1BC); }
      #${settings.id} .discounted-price strong,
      #${settings.id} .current-price.bigger-price { font-size: 20px; line-height: 1.2; font-weight: 700; color: var(--Primary-Black, #2B2F33); }
      #${settings.id} .discounted-price strong { color: var(--Success-400, #00A365); }

      /* % badge: white text on green circle, like the site */
      #${settings.id} .original-price .discount {
        display:inline-flex; align-items:center; justify-content:center;
        min-width:26px; height:26px; padding:0 8px; margin-left:8px;
        border-radius:999px; background: var(--Success-400, #00A365); color:#fff;
        font-weight:700; font-size:12px; line-height:1;
      }

      /* Arrows */
      #${settings.id} .ebx-nav-btn {
        position:absolute; z-index:5;
        width:44px; height:44px; border-radius:50%;
        border:1px solid var(--Neutral-300, #E1E6EA); background:#fff; cursor:pointer;
        box-shadow:0 2px 6px rgba(0,0,0,.10); display:grid; place-items:center;
      }
      #${settings.id} .ebx-nav-btn[disabled] { opacity:.4; cursor:default; }
    `,
    });

    const prevBtn = h("button", {
      className: "ebx-nav-btn",
      text: "<",
      attrs: { type: "button", "aria-label": settings.text.prev },
    });
    const nextBtn = h("button", {
      className: "ebx-nav-btn",
      text: ">",
      attrs: { type: "button", "aria-label": settings.text.next },
    });

    // Place arrows
    const placeArrows = () => {
      const sRect = section.getBoundingClientRect();
      const oRect = outer.getBoundingClientRect();

      const leftEdge = oRect.left - sRect.left;
      const rightEdge = leftEdge + oRect.width;
      const midY = outer.offsetTop + outer.clientHeight / 2;
      const belowY = outer.offsetTop + outer.clientHeight + 20;

      const vw = window.innerWidth;

      if (vw >= 1200) {
        prevBtn.style.left = leftEdge - 56 + "px";
        nextBtn.style.left = rightEdge + 12 + "px";
        prevBtn.style.top = nextBtn.style.top = midY - 22 + "px";
      } else if (vw >= 768) {
        prevBtn.style.left = leftEdge + 8 + "px";
        nextBtn.style.left = rightEdge - 44 - 8 + "px";
        prevBtn.style.top = nextBtn.style.top = midY - 22 + "px";
      } else {
        prevBtn.style.left = leftEdge + "px";
        nextBtn.style.left = rightEdge - 44 + "px";
        prevBtn.style.top = nextBtn.style.top = belowY + "px";
      }
    };

    const status = h("div", {
      className: "ebx-status",
      text: settings.text.loading,
      style: { marginBottom: "8px", color: "#596268", fontSize: ".9375rem" },
    });

    section.append(title, status, outer, css, prevBtn, nextBtn);
    outer.append(stage);
    return { section, outer, stage, status, prevBtn, nextBtn, placeArrows };
  }

  function insertAfterHero(node) {
    const hero = document.querySelector(settings.heroAnchor);
    if (hero) hero.insertAdjacentElement("afterend", node);
    else (document.querySelector("main") || document.body).prepend(node);
  }

  // slider
  function makeSlider(section, outer, stage, total, prevBtn, nextBtn) {
    const STEP = settings.card.width + settings.card.gap;
    let perView = 1;
    let index = 0;

    const measure = () => {
      const vw = section.getBoundingClientRect().width;
      perView = clamp(
        Math.floor((vw + settings.card.gap) / STEP),
        1,
        settings.card.maxVisible
      );

      const viewportW = Math.max(
        0,
        Math.round(perView * STEP - settings.card.gap)
      );
      Object.assign(outer.style, {
        width: viewportW + "px",
        maxWidth: viewportW + "px",
        marginLeft: "auto",
        marginRight: "auto",
      });

      const stageW = Math.max(0, Math.round(total * STEP - settings.card.gap));
      stage.style.width = stageW + "px";

      clampIndex();
      apply();
      reflect();
    };

    const clampIndex = () => {
      index = clamp(index, 0, Math.max(0, total - perView));
    };
    const apply = () => {
      stage.style.transform = `translate3d(${-Math.round(index * STEP)}px,0,0)`;
    };
    const reflect = () => {
      prevBtn.disabled = index <= 0;
      nextBtn.disabled = index >= total - perView;
    };

    const next = () => {
      index += 1;
      clampIndex();
      apply();
      reflect();
    };
    const prev = () => {
      index -= 1;
      clampIndex();
      apply();
      reflect();
    };

    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", () => setTimeout(measure, 50));
    measure();

    return { next, prev, refresh: measure };
  }

  // boot**
  (async () => {
    const ui = buildShell();
    insertAfterHero(ui.section);

    // fetch or read from localStorage
    let products = [];
    try {
      products = await getProducts();
    } catch (err) {
      console.error("[carousel] product fetch failed", err);
    }

    if (!Array.isArray(products) || !products.length) {
      ui.status.style.color = "#b42318";
      ui.status.textContent = settings.text.loadError + " ";
      const retry = h("button", {
        text: settings.text.retry,
        style: {
          border: "1px solid #d0d7de",
          background: "#fff",
          padding: "6px 10px",
          borderRadius: "8px",
          cursor: "pointer",
        },
      });
      retry.addEventListener("click", () => location.reload());
      ui.status.append(retry);
      return;
    }

    // mount cards
    const frag = document.createDocumentFragment();
    products.forEach((p) => frag.append(renderCard(p)));
    ui.stage.append(frag);

    // equalize heights so card bottoms line up
    const equalizeHeights = () => {
      const cards = $$(".ins-web-smart-recommender-box-item", ui.stage);
      if (!cards.length) return;
      let maxH = 0;
      cards.forEach((c) => {
        const pi = c.querySelector(".product-item");
        if (pi) {
          pi.style.height = "";
          maxH = Math.max(maxH, pi.getBoundingClientRect().height);
        }
      });
      cards.forEach((c) => {
        const pi = c.querySelector(".product-item");
        if (pi) pi.style.height = maxH + "px";
      });
    };
    equalizeHeights();
    $$("img", ui.stage).forEach((img) => {
      if (!img.complete)
        img.addEventListener("load", equalizeHeights, { once: true });
    });
    new ResizeObserver(() => requestAnimationFrame(equalizeHeights)).observe(
      ui.stage
    );

    // ready
    ui.status.remove();

    // slider + arrows
    const slider = makeSlider(
      ui.section,
      ui.outer,
      ui.stage,
      products.length,
      ui.prevBtn,
      ui.nextBtn
    );
    ui.prevBtn.addEventListener("click", slider.prev);
    ui.nextBtn.addEventListener("click", slider.next);

    const placeAll = () => {
      slider.refresh();
      ui.placeArrows();
    };
    placeAll();
    window.addEventListener("resize", placeAll);
    new ResizeObserver(placeAll).observe(ui.outer);
  })();
})();
