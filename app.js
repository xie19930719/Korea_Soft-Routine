const products = window.STORE_PRODUCTS;
if (!Array.isArray(products) || products.length === 0) {
  throw new Error("商品示意資料未載入，請確認 products.js 已先載入。");
}

const FREE_SHIPPING_THRESHOLD = 2000;
const DEMO_SHIPPING_FEE = 80;
const CART_STORAGE_KEY = "everyday-essentials-demo-cart-v1";
const FAVORITES_STORAGE_KEY = "everyday-essentials-demo-favorites-v1";
const productIds = new Set(products.map((product) => product.id));
const productById = new Map(products.map((product) => [product.id, product]));
const pageSections = [...document.querySelectorAll(".page-section")];
const navigation = document.querySelector(".primary-navigation");
const menuToggle = document.querySelector(".menu-toggle");
const searchToggle = document.querySelector(".search-toggle");
const searchPanel = document.querySelector("#search-panel");
const searchInput = document.querySelector("#site-search");
const filterToggle = document.querySelector(".filter-toggle");
const filterPanel = document.querySelector("#filter-form");
const filterBackdrop = document.querySelector("#filter-backdrop");
const statusMessage = document.querySelector("#status-message");
const detailRoot = document.querySelector("#product-detail");
const imageDialog = document.querySelector("#image-dialog");
const dialogImage = document.querySelector("#dialog-image");
const cartDrawer = document.querySelector("#cart-drawer");
const siteHeader = document.querySelector(".site-header");
const hero = document.querySelector(".hero");
const heroVideoLayer = document.querySelector("#hero-video-layer");
const heroVideo = document.querySelector("#hero-video");
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const heroLayers = [
  {
    picture: document.querySelector("#hero-picture-primary"),
    image: document.querySelector("#hero-image"),
    mobileSource: document.querySelector("#hero-mobile-source")
  },
  {
    picture: document.querySelector("#hero-picture-secondary"),
    image: document.querySelector("#hero-image-secondary"),
    mobileSource: document.querySelector("#hero-mobile-source-secondary")
  }
];
const filterState = { category: "", size: "", colors: [], min: "", max: "" };

let favorites = readStoredValue(
  FAVORITES_STORAGE_KEY,
  [],
  (value) => Array.isArray(value) && value.every((id) => productIds.has(id)),
  "收藏資料格式不正確。"
);
let cart = readStoredValue(
  CART_STORAGE_KEY,
  [],
  (value) =>
    Array.isArray(value) &&
    value.every(
      (item) =>
        item &&
        productIds.has(item.productId) &&
        productById.get(item.productId).sizes.includes(item.size) &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0
    ),
  "購物車資料格式不正確。"
);
let currentProduct = null;
let selectedSize = "";
let searchTerm = "";
let onlyNewArrivals = false;
let heroIndex = 0;
let activeHeroLayer = 0;
let heroTransitionId = 0;
let motionObserver = null;
let scrollFrame = 0;
let statusTimer;

const heroSlides = [
  {
    image: "./形象資料夾/Gemini_Generated_Image_ycrjmjycrjmjycrj.jfif",
    mobileImage: "./形象資料夾/Gemini_Generated_Image_n9zrszn9zrszn9zr.jfif",
    video: true,
    alt: "冬日午後，兩位朋友在草地與樹影間散步",
    eyebrow: "A QUIETER KIND OF EVERYDAY",
    description: "為每一個平凡日子，挑選剛剛好的衣著。",
    cta: "探索日常選品",
    href: "#shop"
  },
  {
    image: "./形象資料夾/Gemini_Generated_Image_mi2a2wmi2a2wmi2a.jfif",
    mobileImage: "./形象資料夾/Gemini_Generated_Image_tr8xn5tr8xn5tr8x.jfif",
    alt: "城市水泥建築旁的日常穿搭",
    eyebrow: "BETWEEN MOMENTS",
    description: "在熟悉的風景裡，慢慢穿出自己的步調。",
    cta: "閱讀 Lookbook",
    href: "#lookbook"
  },
  {
    image: "./形象資料夾/Gemini_Generated_Image_e54q62e54q62e54q.jfif",
    mobileImage: "./形象資料夾/Gemini_Generated_Image_skobajskobajskob.jfif",
    alt: "午後草地上的簡約日常穿搭",
    eyebrow: "MADE FOR EVERYDAY",
    description: "簡單、自在，讓喜歡的衣服成為日常。",
    cta: "認識 일상의 미",
    href: "#about"
  }
];

function showStatus(message) {
  window.clearTimeout(statusTimer);
  statusMessage.textContent = message;
  statusMessage.classList.add("is-visible");
  statusTimer = window.setTimeout(() => {
    statusMessage.classList.remove("is-visible");
  }, 3200);
}

function readStoredValue(key, fallback, validate, invalidMessage) {
  let serialized;
  try {
    serialized = window.localStorage.getItem(key);
  } catch (error) {
    showStatus("瀏覽器無法讀取本機儲存資料，這次瀏覽期間仍可操作。");
    return fallback;
  }

  if (serialized === null) return fallback;

  try {
    const value = JSON.parse(serialized);
    if (!validate(value)) {
      showStatus(`${invalidMessage}本次不載入該筆資料。`);
      return fallback;
    }
    return value;
  } catch (error) {
    showStatus(`${invalidMessage}本次不載入該筆資料。`);
    return fallback;
  }
}

function persistValue(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    showStatus("瀏覽器無法儲存資料，重新整理後可能無法保留此次變更。");
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };
    return entities[character];
  });
}

function formatPrice(amount) {
  return `NT$ ${amount.toLocaleString("zh-TW")}`;
}

function getProduct(id) {
  return productById.get(id);
}

function navigateTo(hash) {
  const nextHash = hash.startsWith("#") ? hash : `#${hash}`;
  if (window.location.hash === nextHash) {
    showPage();
  } else {
    window.location.hash = nextHash;
  }
}

function renderCounts() {
  document.querySelector("#favorite-count").textContent = String(favorites.length);
  document.querySelector("#cart-count").textContent = String(
    cart.reduce((total, item) => total + item.quantity, 0)
  );
}

function updateHeroCopy(slide) {
  document.querySelector("#hero-eyebrow").textContent = slide.eyebrow;
  document.querySelector("#hero-description").textContent = slide.description;
  document.querySelector("#hero-link").href = slide.href;
  document.querySelector("#hero-link").firstChild.textContent = `${slide.cta} `;
  document.querySelector("#hero-index").textContent =
    `${String(heroIndex + 1).padStart(2, "0")} — ${String(heroSlides.length).padStart(2, "0")}`;
  document.querySelector("#hero-dots").innerHTML = heroSlides
    .map(
      (_, index) =>
        `<button class="hero-dot" type="button" data-hero-index="${index}" aria-label="顯示第 ${index + 1} 張 Banner" aria-current="${index === heroIndex}"></button>`
    )
    .join("");
}

function syncHeroVideo() {
  const homeIsActive = !document.querySelector("#home").hidden;
  const shouldPlay =
    homeIsActive &&
    !document.hidden &&
    !reducedMotionPreference.matches &&
    Boolean(heroSlides[heroIndex].video);

  heroVideoLayer.classList.toggle("is-active", shouldPlay);
  if (!shouldPlay) {
    heroVideo.pause();
    return;
  }

  const slide = heroSlides[heroIndex];
  const isMobileImage = window.matchMedia("(max-width: 640px)").matches;
  heroVideo.poster = isMobileImage ? slide.mobileImage : slide.image;
  if (heroVideo.paused) {
    heroVideo.play().catch(() => {
      heroVideoLayer.classList.remove("is-active");
      showStatus("影片無法自動播放，已改用靜態封面。");
    });
  }
}

function renderHero(animate = false) {
  const slide = heroSlides[heroIndex];
  if (!animate) {
    const activeLayer = heroLayers[activeHeroLayer];
    activeLayer.mobileSource.srcset = slide.mobileImage;
    activeLayer.image.src = slide.image;
    activeLayer.image.alt = slide.alt;
    activeLayer.picture.setAttribute("aria-hidden", "false");
    updateHeroCopy(slide);
    return;
  }

  const transitionId = ++heroTransitionId;
  const nextLayerIndex = 1 - activeHeroLayer;
  const currentLayer = heroLayers[activeHeroLayer];
  const nextLayer = heroLayers[nextLayerIndex];
  const nextImage = nextLayer.image;
  let revealed = false;
  const revealNextLayer = () => {
    if (revealed || transitionId !== heroTransitionId) return;
    revealed = true;
    window.requestAnimationFrame(() => {
      if (transitionId !== heroTransitionId) return;
      nextImage.alt = slide.alt;
      nextLayer.picture.setAttribute("aria-hidden", "false");
      nextLayer.picture.classList.add("is-active");
      currentLayer.picture.classList.remove("is-active");
      currentLayer.picture.setAttribute("aria-hidden", "true");
      activeHeroLayer = nextLayerIndex;
      updateHeroCopy(slide);
      syncHeroVideo();
    });
  };

  nextLayer.picture.classList.remove("is-active");
  nextLayer.picture.setAttribute("aria-hidden", "true");
  nextImage.alt = "";
  nextImage.addEventListener("load", revealNextLayer, { once: true });
  nextImage.addEventListener("error", revealNextLayer, { once: true });
  nextLayer.mobileSource.srcset = slide.mobileImage;
  nextImage.src = slide.image;

  const isMobileImage = window.matchMedia("(max-width: 640px)").matches;
  const expectedSource = new URL(
    isMobileImage ? slide.mobileImage : slide.image,
    document.baseURI
  ).href;
  if (nextImage.complete && nextImage.currentSrc === expectedSource) {
    window.requestAnimationFrame(revealNextLayer);
  }
}

function observeMotionTargets(root = document) {
  if (!motionObserver) return;

  const revealTargets = root.querySelectorAll(
    ".home-intro, .featured-block, .page-heading, .lookbook-grid, .about-layout, .related-block, .cart-layout"
  );
  revealTargets.forEach((element) => {
    if (element.classList.contains("motion-reveal")) return;
    element.classList.add("motion-reveal");
    motionObserver.observe(element);
  });

  root.querySelectorAll(".product-card").forEach((card) => {
    if (!card.classList.contains("motion-reveal")) {
      card.classList.add("motion-reveal");
      motionObserver.observe(card);
    }
    const image = card.querySelector(".product-photo-link img");
    if (image && !image.classList.contains("image-reveal")) {
      image.classList.add("image-reveal");
      motionObserver.observe(image);
    }
  });

  root.querySelectorAll(
    ".lookbook-tile img, .about-image, .detail-main-photo img, .cart-item-image"
  ).forEach((image) => {
    if (image.classList.contains("image-reveal")) return;
    image.classList.add("image-reveal");
    motionObserver.observe(image);
  });
}

function initMotionEffects() {
  const supportsMotion = window.matchMedia(
    "(min-width: 641px) and (prefers-reduced-motion: no-preference)"
  ).matches;
  if (!supportsMotion || !("IntersectionObserver" in window)) return;

  document.documentElement.classList.add("motion-enabled");
  motionObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add(
        entry.target.classList.contains("image-reveal") ? "is-revealed" : "is-visible"
      );
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08, rootMargin: "0px 0px -8% 0px" });
  observeMotionTargets();
}

function updateScrollEffects() {
  scrollFrame = 0;
  const scrolled = window.scrollY > 40;
  siteHeader.classList.toggle("is-scrolled", scrolled);

  const allowParallax = window.matchMedia(
    "(min-width: 801px) and (prefers-reduced-motion: no-preference)"
  ).matches;
  if (!allowParallax) {
    hero.style.setProperty("--hero-parallax-y", "0px");
    return;
  }

  const bounds = hero.getBoundingClientRect();
  if (bounds.bottom < 0 || bounds.top > window.innerHeight) return;
  const distanceFromCenter = bounds.top + bounds.height / 2 - window.innerHeight / 2;
  const offset = Math.max(-8, Math.min(8, distanceFromCenter * -0.018));
  hero.style.setProperty("--hero-parallax-y", `${offset.toFixed(2)}px`);
}

function scheduleScrollEffects() {
  if (scrollFrame) return;
  scrollFrame = window.requestAnimationFrame(updateScrollEffects);
}

function startBrandIntro() {
  document.body.classList.add("intro-active");
  window.setTimeout(() => document.body.classList.remove("intro-active"), 760);
}

function renderProductCard(product) {
  const isFavorite = favorites.includes(product.id);
  return `
    <article class="product-card"${product.hoverImage ? ' data-hover-image="true"' : ""}>
      <a class="product-photo-link" href="#product/${product.id}" aria-label="查看${escapeHtml(product.name)}">
        <img class="product-photo-primary" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" />
        ${product.hoverImage ? `<img class="product-photo-hover" src="${escapeHtml(product.hoverImage)}" alt="" loading="lazy" />` : ""}
      </a>
      <button class="favorite-toggle" type="button" data-action="favorite" data-product-id="${product.id}" aria-label="${isFavorite ? "取消收藏" : "加入收藏"}：${escapeHtml(product.name)}" aria-pressed="${isFavorite}">${isFavorite ? "♥" : "♡"}</button>
      ${product.isNew ? '<span class="new-badge">NEW</span>' : ""}
      <div class="product-meta">
        <a class="product-name" href="#product/${product.id}">${escapeHtml(product.name)}</a>
        <span class="product-price">${formatPrice(product.price)}<small class="demo-price">示意價</small></span>
      </div>
    </article>
  `;
}

function renderGrid(element, items) {
  element.innerHTML = items.map(renderProductCard).join("");
  observeMotionTargets(element);
}

function renderHome() {
  renderGrid(document.querySelector("#home-products"), products.slice(0, 4));
}

function renderColorFilters() {
  const colors = [...new Map(products.map((product) => [product.color, product.colorHex])).entries()]
    .sort(([first], [second]) => first.localeCompare(second, "zh-Hant"));
  document.querySelector("#color-filter-options").innerHTML = colors
    .map(
      ([color, hex]) => `
        <label class="color-choice">
          <input type="checkbox" name="color" value="${escapeHtml(color)}" ${filterState.colors.includes(color) ? "checked" : ""} />
          <span class="color-sample" style="background:${escapeHtml(hex)}" aria-hidden="true"></span>
          <span>${escapeHtml(color)}</span>
        </label>
      `
    )
    .join("");
}

function getFilteredProducts() {
  const minimum = filterState.min === "" ? null : Number(filterState.min);
  const maximum = filterState.max === "" ? null : Number(filterState.max);
  const query = searchTerm.trim().toLocaleLowerCase();

  let result = products.filter((product) => {
    const searchable = `${product.name} ${product.category} ${product.color}`.toLocaleLowerCase();
    return (
      (!onlyNewArrivals || product.isNew) &&
      (!filterState.category || product.category === filterState.category) &&
      (!filterState.size || product.sizes.includes(filterState.size)) &&
      (!filterState.colors.length || filterState.colors.includes(product.color)) &&
      (minimum === null || product.price >= minimum) &&
      (maximum === null || product.price <= maximum) &&
      (!query || searchable.includes(query))
    );
  });

  const sort = document.querySelector("#sort-select").value;
  if (sort === "price-asc") result = [...result].sort((a, b) => a.price - b.price);
  if (sort === "price-desc") result = [...result].sort((a, b) => b.price - a.price);
  if (sort === "newest") result = [...result].sort((a, b) => Number(b.isNew) - Number(a.isNew));
  return result;
}

function syncFilterInputs() {
  document.querySelector("#category-filter").value = filterState.category;
  document.querySelector("#size-filter").value = filterState.size;
  document.querySelector("#min-price").value = filterState.min;
  document.querySelector("#max-price").value = filterState.max;
  renderColorFilters();
}

function renderShop() {
  const heading = document.querySelector("#shop-title");
  const eyebrow = document.querySelector("#shop-eyebrow");
  heading.textContent = onlyNewArrivals ? "新品選品" : "日常選品";
  eyebrow.textContent = onlyNewArrivals ? "NEW ARRIVALS · DEMO" : "SHOP ALL";
  document.querySelector("#result-count").textContent = `共 ${getFilteredProducts().length} 件示意商品`;
  const matches = getFilteredProducts();
  renderGrid(document.querySelector("#shop-products"), matches);
  document.querySelector("#shop-empty").hidden = matches.length > 0;
}

function renderWishlist() {
  const items = favorites.map(getProduct).filter(Boolean);
  renderGrid(document.querySelector("#wishlist-products"), items);
  document.querySelector("#wishlist-empty").hidden = items.length > 0;
  document.querySelector("#wishlist-products").hidden = items.length === 0;
}

function renderProductDetail(productId) {
  currentProduct = getProduct(productId);
  selectedSize = "";
  if (!currentProduct) {
    detailRoot.innerHTML = '<div class="empty-state"><h2>找不到這項商品</h2><p>請從商品列表重新選擇。</p><a class="button button-dark" href="#shop">回到商品列表</a></div>';
    document.querySelector("#related-products").innerHTML = "";
    document.querySelector("#product-breadcrumb").textContent = "商品不存在";
    return;
  }

  const product = currentProduct;
  document.querySelector("#product-breadcrumb").textContent = product.name;
  detailRoot.innerHTML = `
    <div class="product-detail">
      <div class="detail-gallery">
        <button class="detail-main-photo" id="detail-main-photo" type="button" aria-label="開啟${escapeHtml(product.name)}圖片放大檢視">
          <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}白底商品照" />
        </button>
        <div class="gallery-tools" aria-label="商品圖片檢視模式">
          <button class="gallery-mode" type="button" data-gallery-mode="fit" aria-pressed="true">商品全貌</button>
          <button class="gallery-mode" type="button" data-gallery-mode="zoom" aria-pressed="false">局部放大</button>
          <button class="text-link zoom-open" type="button" aria-label="放大商品圖片">放大檢視 ↗</button>
        </div>
        <p class="detail-gallery-note">目前素材每款僅有一張白底商品照；放大與局部檢視使用同一原圖，不代表其他角度。</p>
      </div>
      <div class="detail-info">
        <p class="eyebrow">${product.isNew ? "NEW ARRIVAL · DEMO" : "EVERYDAY ESSENTIALS"}</p>
        <h1 id="product-title">${escapeHtml(product.name)}</h1>
        <p class="detail-price">${formatPrice(product.price)} <small>示意價格</small></p>
        <p class="detail-description">${escapeHtml(product.category)}・${escapeHtml(product.color)}。商品說明與規格僅供前端互動示意。</p>
        <div class="option-row"><span class="option-label">顏色</span><span class="product-color-chip"><span class="color-sample" style="background:${escapeHtml(product.colorHex)}" aria-hidden="true"></span>${escapeHtml(product.color)}（依現有商品圖）</span></div>
        <div class="option-row size-row"><span class="option-label">尺寸</span><div class="size-options">${product.sizes.map((size) => `<button class="size-option" type="button" data-size="${size}" aria-pressed="false">${size}</button>`).join("")}</div><span class="size-note">示意選項</span></div>
        <button class="button button-dark add-to-cart" id="add-to-cart" type="button" disabled>請先選擇尺寸</button>
        <div class="detail-notes"><p>價格、尺寸與庫存均為前端展示資料。</p><p>此頁沒有連接付款、訂單或物流服務。</p></div>
      </div>
    </div>
  `;

  const related = products
    .filter((item) => item.category === product.category && item.id !== product.id)
    .slice(0, 4);
  renderGrid(document.querySelector("#related-products"), related);
}

function renderCart() {
  const hasItems = cart.length > 0;
  document.querySelector("#cart-layout").hidden = !hasItems;
  document.querySelector("#cart-empty").hidden = hasItems;
  const cartList = document.querySelector("#cart-list");
  if (!hasItems) {
    cartList.innerHTML = "";
    document.querySelector("#cart-summary").innerHTML = "";
    renderCartDrawer();
    return;
  }

  cartList.innerHTML = cart
    .map((item) => {
      const product = getProduct(item.productId);
      return `
        <article class="cart-item" data-cart-key="${product.id}:${item.size}">
          <a href="#product/${product.id}" aria-label="查看${escapeHtml(product.name)}"><img class="cart-item-image" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" loading="lazy" /></a>
          <div class="cart-item-info">
            <h2 class="cart-item-title"><a href="#product/${product.id}">${escapeHtml(product.name)}</a></h2>
            <p class="cart-item-variant">顏色：${escapeHtml(product.color)}　尺寸：${escapeHtml(item.size)}（示意）</p>
            <p class="cart-item-price">${formatPrice(product.price)} <span>示意單價</span></p>
            <div class="cart-item-controls">
              <div class="quantity-control" aria-label="調整${escapeHtml(product.name)}數量">
                <button type="button" data-cart-action="decrease" data-product-id="${product.id}" data-size="${item.size}" aria-label="減少數量">−</button>
                <output>${item.quantity}</output>
                <button type="button" data-cart-action="increase" data-product-id="${product.id}" data-size="${item.size}" aria-label="增加數量">＋</button>
              </div>
              <button class="remove-item" type="button" data-cart-action="remove" data-product-id="${product.id}" data-size="${item.size}">移除</button>
            </div>
          </div>
          <strong class="cart-line-total">${formatPrice(product.price * item.quantity)}</strong>
        </article>
      `;
    })
    .join("");

  const subtotal = cart.reduce((sum, item) => sum + getProduct(item.productId).price * item.quantity, 0);
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEMO_SHIPPING_FEE;
  const remaining = Math.max(FREE_SHIPPING_THRESHOLD - subtotal, 0);
  const progress = Math.min((subtotal / FREE_SHIPPING_THRESHOLD) * 100, 100);
  document.querySelector("#cart-summary").innerHTML = `
    <h2>購物車摘要</h2>
    <div class="summary-row"><span>商品小計</span><span>${formatPrice(subtotal)}</span></div>
    <div class="shipping-progress">${remaining > 0 ? `再選購 ${formatPrice(remaining)} 即達示意免運門檻` : "已達示意免運門檻"}<div class="shipping-track"><span style="width:${progress}%"></span></div></div>
    <div class="summary-row"><span>運費（示意）</span><span>${shipping === 0 ? "免運" : formatPrice(shipping)}</span></div>
    <div class="summary-row summary-total"><strong>總金額（示意）</strong><strong>${formatPrice(subtotal + shipping)}</strong></div>
    <a class="button button-outline continue-shopping" href="#shop">繼續購物</a>
    <p class="cart-disclaimer">僅為瀏覽器中的購物車示範。未成立訂單、未扣款。</p>
  `;
  observeMotionTargets(cartList);
  renderCartDrawer();
}

function renderCartDrawer() {
  const hasItems = cart.length > 0;
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  const drawerList = document.querySelector("#cart-drawer-list");
  const drawerSummary = document.querySelector("#cart-drawer-summary");
  drawerList.innerHTML = document.querySelector("#cart-list").innerHTML;
  drawerSummary.innerHTML = document.querySelector("#cart-summary").innerHTML;
  const continueShopping = drawerSummary.querySelector(".continue-shopping");
  const duplicateDisclaimer = drawerSummary.querySelector(".cart-disclaimer");
  if (continueShopping) continueShopping.remove();
  if (duplicateDisclaimer) duplicateDisclaimer.remove();

  document.querySelector("#cart-drawer-count").textContent =
    itemCount > 0 ? `（${itemCount} 件）` : "";
  document.querySelector("#cart-drawer-empty").hidden = hasItems;
  drawerSummary.hidden = !hasItems;
  document.querySelector("#cart-drawer-page-link").hidden = !hasItems;
}

function openCartDrawer() {
  renderCartDrawer();
  if (cartDrawer.open) return;
  document.body.classList.add("cart-drawer-open");
  cartDrawer.showModal();
}

function closeCartDrawer() {
  if (cartDrawer.open) cartDrawer.close();
  document.body.classList.remove("cart-drawer-open");
}

function renderRelatedProducts() {
  if (!currentProduct) return;
  const related = products
    .filter((product) => product.category === currentProduct.category && product.id !== currentProduct.id)
    .slice(0, 4);
  renderGrid(document.querySelector("#related-products"), related);
}

function toggleFavorite(productId) {
  if (!productIds.has(productId)) {
    showStatus("找不到要收藏的商品。");
    return;
  }
  favorites = favorites.includes(productId)
    ? favorites.filter((id) => id !== productId)
    : [...favorites, productId];
  persistValue(FAVORITES_STORAGE_KEY, favorites);
  renderCounts();
  renderHome();
  renderShop();
  renderWishlist();
  renderRelatedProducts();
  showStatus(favorites.includes(productId) ? "已加入收藏清單。" : "已從收藏清單移除。");
}

function addToCart(product, size) {
  const existing = cart.find((item) => item.productId === product.id && item.size === size);
  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({ productId: product.id, size, quantity: 1 });
  }
  persistValue(CART_STORAGE_KEY, cart);
  renderCounts();
  renderCart();
  showStatus(`${product.name}（${size}，示意尺寸）已加入購物車。`);
}

function updateCart(productId, size, action) {
  const itemIndex = cart.findIndex((entry) => entry.productId === productId && entry.size === size);
  if (itemIndex === -1) {
    showStatus("購物車中找不到這個品項。");
    return;
  }

  if (action === "remove") {
    cart.splice(itemIndex, 1);
  } else {
    const nextQuantity = cart[itemIndex].quantity + (action === "increase" ? 1 : -1);
    if (nextQuantity <= 0) {
      cart.splice(itemIndex, 1);
    } else {
      cart[itemIndex].quantity = nextQuantity;
    }
  }
  persistValue(CART_STORAGE_KEY, cart);
  renderCounts();
  renderCart();
}

function setFilterPanel(open) {
  filterToggle.setAttribute("aria-expanded", String(open));
  filterPanel.hidden = !open;
  filterBackdrop.hidden = !open;
  document.body.classList.toggle("menu-open", open && window.innerWidth <= 640);
}

function showPage() {
  closeCartDrawer();
  const segments = decodeURIComponent(window.location.hash.slice(1) || "home").split("/");
  const requestedPage = segments[0];
  const allowedPages = new Set(["home", "shop", "new-arrivals", "product", "wishlist", "cart", "lookbook", "about"]);
  const page = allowedPages.has(requestedPage) ? requestedPage : "home";
  onlyNewArrivals = page === "new-arrivals";
  if (onlyNewArrivals) {
    searchTerm = "";
    searchInput.value = "";
    filterState.category = "";
    filterState.size = "";
    filterState.colors = [];
    filterState.min = "";
    filterState.max = "";
    document.querySelector("#sort-select").value = "featured";
    syncFilterInputs();
  }
  const sectionId = onlyNewArrivals ? "shop" : page;

  pageSections.forEach((section) => {
    const active = section.id === sectionId;
    section.hidden = !active;
    section.classList.toggle("is-active", active);
  });

  navigation.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "開啟手機選單");
  document.body.classList.remove("menu-open");
  searchPanel.hidden = true;
  searchToggle.setAttribute("aria-expanded", "false");
  setFilterPanel(false);

  if (page === "shop" || onlyNewArrivals) renderShop();
  if (page === "product") renderProductDetail(segments[1] || products[0].id);
  if (page === "wishlist") renderWishlist();
  if (page === "cart") renderCart();
  if (page === "lookbook") renderGrid(document.querySelector("#lookbook-products"), products.slice(0, 4));
  const activeSection = pageSections.find((section) => section.id === sectionId);
  if (activeSection) observeMotionTargets(activeSection);
  syncHeroVideo();
  window.scrollTo(0, 0);
}

function updateFilterStateFromInputs() {
  filterState.category = document.querySelector("#category-filter").value;
  filterState.size = document.querySelector("#size-filter").value;
  filterState.min = document.querySelector("#min-price").value;
  filterState.max = document.querySelector("#max-price").value;
  filterState.colors = [...document.querySelectorAll('input[name="color"]:checked')].map((input) => input.value);
  renderShop();
}

function handleSearch(event) {
  event.preventDefault();
  searchTerm = searchInput.value.trim();
  searchPanel.hidden = true;
  searchToggle.setAttribute("aria-expanded", "false");
  navigateTo("#shop");
  showStatus(searchTerm ? `搜尋「${searchTerm}」的商品結果。` : "已顯示所有商品。");
}

function handleProductInteraction(event) {
  const favoriteButton = event.target.closest('[data-action="favorite"]');
  if (favoriteButton) {
    event.preventDefault();
    toggleFavorite(favoriteButton.dataset.productId);
    return;
  }
}

function handleDetailInteraction(event) {
  const sizeButton = event.target.closest(".size-option");
  if (sizeButton && currentProduct) {
    selectedSize = sizeButton.dataset.size;
    detailRoot.querySelectorAll(".size-option").forEach((button) => {
      button.setAttribute("aria-pressed", String(button === sizeButton));
    });
    const addButton = document.querySelector("#add-to-cart");
    addButton.disabled = false;
    addButton.textContent = `加入購物車 · ${selectedSize}（示意）`;
    return;
  }

  const galleryButton = event.target.closest("[data-gallery-mode]");
  if (galleryButton) {
    const zoomed = galleryButton.dataset.galleryMode === "zoom";
    document.querySelector("#detail-main-photo").classList.toggle("is-zoomed", zoomed);
    detailRoot.querySelectorAll("[data-gallery-mode]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button === galleryButton));
    });
    return;
  }

  if (event.target.closest("#detail-main-photo, .zoom-open")) {
    if (!currentProduct) return;
    dialogImage.src = currentProduct.image;
    dialogImage.alt = `${currentProduct.name}放大檢視`;
    imageDialog.showModal();
    return;
  }

  if (event.target.closest("#add-to-cart")) {
    if (!currentProduct || !selectedSize) {
      showStatus("請先選擇尺寸。");
      return;
    }
    addToCart(currentProduct, selectedSize);
  }
}

function handleCartInteraction(event) {
  const button = event.target.closest("[data-cart-action]");
  if (!button) return;
  updateCart(button.dataset.productId, button.dataset.size, button.dataset.cartAction);
}

document.querySelector("#hero-dots").addEventListener("click", (event) => {
  const button = event.target.closest("[data-hero-index]");
  if (!button) return;
  heroIndex = Number(button.dataset.heroIndex);
  renderHero(true);
});

document.querySelector(".hero-controls").addEventListener("click", (event) => {
  const button = event.target.closest("[data-hero-step]");
  if (!button) return;
  heroIndex = (heroIndex + Number(button.dataset.heroStep) + heroSlides.length) % heroSlides.length;
  renderHero(true);
});

menuToggle.addEventListener("click", () => {
  const open = menuToggle.getAttribute("aria-expanded") !== "true";
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.setAttribute("aria-label", open ? "關閉手機選單" : "開啟手機選單");
  navigation.classList.toggle("is-open", open);
  document.body.classList.toggle("menu-open", open);
});

searchToggle.addEventListener("click", () => {
  const open = searchToggle.getAttribute("aria-expanded") !== "true";
  searchToggle.setAttribute("aria-expanded", String(open));
  searchPanel.hidden = !open;
  if (open) searchInput.focus();
});

document.querySelector(".search-close").addEventListener("click", () => {
  searchPanel.hidden = true;
  searchToggle.setAttribute("aria-expanded", "false");
});
document.querySelector("#search-form").addEventListener("submit", handleSearch);

document.querySelector(".primary-navigation").addEventListener("click", (event) => {
  const searchButton = event.target.closest("[data-open-search]");
  if (!searchButton) return;
  navigation.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  document.body.classList.remove("menu-open");
  searchPanel.hidden = false;
  searchToggle.setAttribute("aria-expanded", "true");
  searchInput.focus();
});

filterToggle.addEventListener("click", () => setFilterPanel(filterToggle.getAttribute("aria-expanded") !== "true"));
document.querySelector(".filter-close").addEventListener("click", () => setFilterPanel(false));
filterBackdrop.addEventListener("click", () => setFilterPanel(false));
document.querySelector("#filter-form").addEventListener("submit", (event) => {
  event.preventDefault();
  updateFilterStateFromInputs();
  setFilterPanel(false);
});
document.querySelector("#filter-form").addEventListener("change", updateFilterStateFromInputs);
document.querySelector("#filter-form").addEventListener("input", (event) => {
  if (event.target.matches('input[type="number"]')) updateFilterStateFromInputs();
});
document.querySelector("#filter-form").addEventListener("reset", (event) => {
  event.preventDefault();
  filterState.category = "";
  filterState.size = "";
  filterState.colors = [];
  filterState.min = "";
  filterState.max = "";
  syncFilterInputs();
  renderShop();
});
document.querySelector("#sort-select").addEventListener("change", renderShop);
document.querySelectorAll("#home-products, #shop-products, #wishlist-products, #related-products, #lookbook-products")
  .forEach((grid) => grid.addEventListener("click", handleProductInteraction));
detailRoot.addEventListener("click", handleDetailInteraction);
document.querySelector("#cart-list").addEventListener("click", handleCartInteraction);
document.querySelector("#cart-drawer-list").addEventListener("click", handleCartInteraction);
document.querySelector(".header-cart").addEventListener("click", (event) => {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) return;
  event.preventDefault();
  openCartDrawer();
});
document.querySelector("#cart-drawer-close").addEventListener("click", closeCartDrawer);
document.querySelector("#cart-drawer").addEventListener("close", () => {
  document.body.classList.remove("cart-drawer-open");
});
document.querySelector("#cart-drawer").addEventListener("click", (event) => {
  if (event.target === cartDrawer) closeCartDrawer();
});
cartDrawer.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", closeCartDrawer);
});
document.querySelector("#dialog-close").addEventListener("click", () => imageDialog.close());
imageDialog.addEventListener("click", (event) => {
  if (event.target === imageDialog) imageDialog.close();
});
document.querySelector("#back-to-top").addEventListener("click", () => {
  window.scrollTo(0, 0);
});
reducedMotionPreference.addEventListener("change", syncHeroVideo);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    heroVideo.pause();
  } else {
    syncHeroVideo();
  }
});
window.addEventListener("scroll", () => {
  document.querySelector("#back-to-top").hidden = window.scrollY < 320;
  scheduleScrollEffects();
}, { passive: true });
window.addEventListener("resize", scheduleScrollEffects);
window.addEventListener("hashchange", showPage);
window.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (searchPanel.hidden === false) {
    searchPanel.hidden = true;
    searchToggle.setAttribute("aria-expanded", "false");
  }
  if (filterPanel.hidden === false) setFilterPanel(false);
  if (navigation.classList.contains("is-open")) {
    navigation.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  }
});

initMotionEffects();
startBrandIntro();
renderHero();
renderHome();
renderColorFilters();
syncFilterInputs();
renderCounts();
renderCart();
showPage();
updateScrollEffects();
