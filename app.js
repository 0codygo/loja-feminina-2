/*
 * 05-app.js — Loja Feminina: catálogo, busca, favoritos, carrinho e WhatsApp.
 *
 * DADOS ESPERADOS (globais definidos em 02-produtos.js, carregado ANTES deste arquivo):
 *   const CATEGORIAS        = [{ nome: "Lingerie", icone: "👙" }, ...]
 *   const PRODUTOS_PROPRIOS = [{ id, nome, preco, categoria, tamanhos: [], cores: [],
 *                                imagens: [], avaliacoes: [], descricao }, ...]
 *   const ACHADINHOS        = [{ id, nome, precoReferencia, categoria, url,
 *                                imagens: [], avaliacoes: [], descricao }, ...]
 *   imagens: galeria da tela do produto (strings ou {src,alt,posicao,zoom});
 *   avaliacoes: [{nome, nota, comentario, variacao, data}] (vazia = sem avaliações).
 *   Preços em CENTAVOS (7990 = R$ 79,90). Campos alternativos aceitos por
 *   tolerância: name/titulo, price/precoAtual, precoAntigo, imagem/img/foto,
 *   link/linkAfiliado/href, sizes/colors, description, selo/badge, esgotado.
 *
 * IDs ESPERADOS NO HTML (todos opcionais — há aliases e criação automática
 * de modal/drawer/overlay/toast quando ausentes; grades e filtros, se
 * ausentes, são criados ao fim do <main> ou do <body>):
 *   Catálogo ....... #grade-produtos        (aliases: #produtos-grid, #lista-produtos,
 *                                            #catalogo-produtos, [data-grade="proprios"])
 *                    #grade-achadinhos      (aliases: #achadinhos-grid, #lista-achadinhos,
 *                                            [data-grade="achadinhos"])
 *                    #filtros-categoria     (aliases: #lista-categorias, .filtros-categoria,
 *                                            [data-filtros-categoria])
 *                    #resultados-info       texto "N produtos encontrados" (opcional)
 *   Busca .......... #campo-busca           (aliases: #busca, #busca-input, #input-busca,
 *                                            [data-busca]; vários campos são sincronizados)
 *   Contadores ..... #contador-carrinho     (aliases: .contador-carrinho, [data-contador-carrinho])
 *                    #contador-favoritos    (aliases: .contador-favoritos, [data-contador-favoritos])
 *   Carrinho ....... #btn-carrinho          (aliases: .btn-carrinho, [data-abrir-carrinho])
 *                    #drawer-carrinho       (aliases: #carrinho-drawer, .drawer-carrinho)
 *                      dentro dele (criados se faltarem):
 *                      #btn-fechar-carrinho, #itens-carrinho, #carrinho-vazio,
 *                      #subtotal-carrinho, #btn-finalizar, #aviso-whatsapp
 *   Modal produto .. #modal-produto         (alias: .modal-produto; conteúdo é gerado aqui)
 *   Overlay ........ #overlay               (aliases: #fundo-escuro, .overlay)
 *   Favoritos ...... #btn-favoritos         (aliases: .btn-favoritos, [data-filtro-favoritos])
 *                    alterna o filtro "só favoritos" e rola até o catálogo
 *   Menu mobile .... #btn-menu              (aliases: #btn-menu-mobile, .btn-menu, [data-abrir-menu])
 *                    #menu-mobile           (aliases: #nav-mobile, .menu-mobile, #nav-principal)
 *                    #btn-fechar-menu       (aliases: .btn-fechar-menu, [data-fechar-menu])
 *   Newsletter ..... #form-newsletter       (aliases: .form-newsletter, [data-newsletter])
 *                      #newsletter-email    (alias: input[type="email"] dentro do form)
 *                      #newsletter-feedback (alias: .newsletter-feedback, [data-newsletter-feedback])
 *   Categorias ..... qualquer elemento com [data-categoria="Nome"] filtra o catálogo
 *                    ao ser clicado (cards de categoria, links do menu etc.).
 *
 * HOOKS DO HTML ATUAL (06-estrutura.html), também suportados e testados:
 *   grades #best-sellers-grid / #shopee-grid; drawer #cart-drawer com
 *   #cart-items, #cart-empty, #cart-footer, [data-cart-subtotal],
 *   [data-cart-total], [data-cart-count-label], barra de frete grátis
 *   (meta R$ 199); modal #product-modal preenchido campo a campo (grupo
 *   de cores injetado, pois o HTML só traz tamanhos); busca #search-modal
 *   + #search-input + #search-results + [data-search-term]; menu
 *   #mobile-menu; toast #toast/#toast-message; newsletter #newsletter-form;
 *   contadores [data-cart-count]/[data-favorites-count]; ações
 *   [data-action="open-cart|close-cart|checkout-whatsapp|open-favorites|
 *   open-mobile-menu|close-mobile-menu|open-search|close-search|
 *   close-overlays|close-toast|close-product-modal|toggle-favorite|
 *   add-to-cart|open-product|add-to-cart-from-modal|
 *   increase/decrease-modal-quantity|increase/decrease-quantity|
 *   remove-cart-item|load-more-shopee|open-account"];
 *   categorias [data-category-link="slug"]; WhatsApp genérico
 *   [data-whatsapp] (href montado aqui). Overlays alternam [hidden] e
 *   as classes .aberto/.is-open; body ganha .sem-rolagem/.sem-scroll.
 *
 * CLASSES GERADAS (para o CSS): .produto-card, .achadinho-card, .produto-visual,
 *   .produto-emoji, .produto-info, .produto-nome, .produto-categoria,
 *   .produto-preco, .produto-preco-antigo, .produto-selo,
 *   .btn-adicionar, .btn-ver-oferta,
 *   .filtro-categoria (.ativo), .sem-resultados, .item-carrinho,
 *   .modal-produto-caixa, .opcao-tamanho/.opcao-cor (.selecionada),
 *   .seletor-quantidade, .toast-loja (.visivel, .erro).
 *   Estados: drawer/modal/menu ganham .aberto; body ganha .sem-rolagem.
 *
 * REGRAS:
 *   - Só produtos PRÓPRIOS entram no carrinho (com tamanho/cor/quantidade via modal).
 *   - Achadinhos abrem link externo (target="_blank",
 *     rel="sponsored noopener noreferrer") e NUNCA entram no carrinho.
 *   - Favoritos e carrinho persistem em localStorage.
 *   - Finalizar abre o WhatsApp da configuração (número fictício)
 *     com a mensagem codificada; abrir o WhatsApp NÃO confirma o pedido.
 */
(function () {
  "use strict";

  /* ------------------------------ Constantes ------------------------------ */

  /* Número salvo na configuração (produtos.js > CONFIG_LOJA), fictício
     por enquanto e nunca exibido em texto na página. */
  var WHATSAPP_NUMERO = (typeof CONFIG_LOJA !== "undefined" && CONFIG_LOJA &&
    CONFIG_LOJA.whatsappNumero) || "";
  var CHAVE_CARRINHO = "lojaFeminina:carrinho:v1";
  var CHAVE_FAVORITOS = "lojaFeminina:favoritos:v1";
  var CHAVE_MEU_TAMANHO = "lojaFeminina:meuTamanho:v1";
  var CHAVE_VISTOS = "lojaFeminina:vistos:v1";
  var CHAVE_BUSCAS = "lojaFeminina:buscasRecentes:v1";
  var QUANTIDADE_MAXIMA = 99;
  /* Condicoes comerciais de EXEMPLO, a confirmar pela dona antes de valer.
     Valem SO para a Loja Propria; Achadinhos seguem as regras da Shopee. */
  var META_FRETE_GRATIS = 19900;   // exemplo
  var META_BRINDE = 24900;         // exemplo
  var CUPOM_EXEMPLO = { codigo: "BEMVINDA10", percentual: 10, minimo: 9900 };

  /* --------------------------- Acesso aos dados --------------------------- */

  // const/let no topo de outro <script> não vira propriedade de window,
  // por isso a leitura é pelo nome global (typeof evita erro se ausente),
  // com fallback para window caso os dados venham como propriedade.
  function comoArray(valor, nome) {
    if (Array.isArray(valor)) return valor;
    return Array.isArray(window[nome]) ? window[nome] : [];
  }

  var categoriasBrutas = comoArray(
    typeof CATEGORIAS !== "undefined" ? CATEGORIAS : undefined, "CATEGORIAS");
  var propriosBrutos = comoArray(
    typeof PRODUTOS_PROPRIOS !== "undefined" ? PRODUTOS_PROPRIOS : undefined,
    "PRODUTOS_PROPRIOS");
  var achadinhosBrutos = comoArray(
    typeof ACHADINHOS !== "undefined" ? ACHADINHOS : undefined, "ACHADINHOS");
  var bannersBrutos = comoArray(
    typeof BANNERS_HERO !== "undefined" ? BANNERS_HERO : undefined, "BANNERS_HERO");
  var videosBrutos = comoArray(
    typeof VIDEOS !== "undefined" ? VIDEOS : undefined, "VIDEOS");

  /* ------------------------------ Utilidades ------------------------------ */

  function $(seletor, raiz) { return (raiz || document).querySelector(seletor); }
  function $$(seletor, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(seletor));
  }
  function primeiro(seletores) {
    for (var i = 0; i < seletores.length; i++) {
      var el = $(seletores[i]);
      if (el) return el;
    }
    return null;
  }

  function escaparHTML(texto) {
    return String(texto == null ? "" : texto)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  /* Fundo proprio de cada foto (Edvaldo 02:11): a peca fica
     inteira (contain) e o fundo DELA preenche todo o campo da
     foto -- largura e altura -- sem faixa no meio e sem emenda,
     em vez de um fundo unico igual para todas. Cada campo recebe
     somente a cor amostrada das bordas da imagem, chapada e
     uniforme, sem camada desfocada e sem degrade nenhum
     (Edvaldo 02:22: ele nao mandou colocar degrade). Vale para cards, Quick View,
     galeria, miniaturas, carrinho, favoritos,
     busca, Achadinhos e loja propria, celular e PC. Hero e
     banners, que ja ocupam a area inteira, ficam de fora. */
  /* Videos NUNCA recebem fundo (Edvaldo 02:48): cards de video,
     poster, molde/tela cheia e miniatura da faixa ficam limpos,
     sem padrao nem cor amostrada atras/ao redor. Fundo unico e
     so dos cards de produto/produto e fundo de categoria. */
  var CAMPOS_FOTO = ".produto-visual,.product-card__media," +
    ".quickview__slide,.quickview__miniatura," +
    ".product-gallery__slide,.zoom-foto__slide," +
    ".lista-lateral__foto,.item-visual,.resultado-busca__foto," +
    ".complete-conjunto__foto,.menu-categoria__foto";
  var FOTOS_ELEMENTO = "img.categoria-pagina__foto," +
    "img.category-card__foto,img.cart-item__image," +
    "img.product-card__image";
  function ehContextoVideo(el) {
    return !!(el && el.closest && el.closest(
      ".video-card,.videos,.molde-videos,#molde-videos," +
      ".video-card__placeholder,.molde-videos__placeholder," +
      ".molde-videos__item"));
  }
  function amostrarFundoFoto(img, alvo) {
    function pintar() {
      try {
        var c = document.createElement("canvas");
        c.width = 32; c.height = 40;
        var ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, 32, 40);
        var d = ctx.getImageData(0, 0, 32, 40).data;
        var pontos = [];
        for (var x = 0; x < 32; x++) {
          pontos.push([x, 0]); pontos.push([x, 39]);
        }
        for (var y = 1; y < 39; y++) {
          pontos.push([0, y]); pontos.push([31, y]);
        }
        var canais = [[], [], []];
        pontos.forEach(function (p) {
          var i = (p[1] * 32 + p[0]) * 4;
          canais[0].push(d[i]); canais[1].push(d[i + 1]);
          canais[2].push(d[i + 2]);
        });
        var cor = canais.map(function (lista) {
          lista.sort(function (a, b) { return a - b; });
          return lista[Math.floor(lista.length / 2)];
        });
        alvo.style.backgroundColor =
          "rgb(" + cor[0] + "," + cor[1] + "," + cor[2] + ")";
      } catch (e) { /* sem amostra: fica a cor base do CSS */ }
    }
    if (img.complete && img.naturalWidth) pintar();
    else img.addEventListener("load", pintar, { once: true });
  }
  /* Fundo UNICO de cada item (Edvaldo 02:34): cada um dos 66
     produtos tem o seu proprio fundo de imagem, nenhum repete o
     do outro. Tecnica leve, sem arquivo novo: padrao desenhado
     por codigo (SVG gerado na hora, semente = posicao do item no
     catalogo + id), tons suaves da identidade (rosa/vinho
     clarinho na loja, laranja clarinho na Shopee), aplicado em
     multiply bem leve sobre o fundo clarinho da foto -- aparece
     no fundo da imagem inteira, sem degrade, sem cortar a peca
     e quase sem tocar em peca escura. O fundo acompanha o item
     em cards, Quick View, galeria/miniaturas, zoom, carrinho,
     favoritos, busca e complete o conjunto (data-fundo-item
     nos templates). NUNCA em videos (Edvaldo 02:48). */
  var FUNDO_ITEM_INDICE = {};
  propriosBrutos.forEach(function (p, i) {
    if (p && p.id) FUNDO_ITEM_INDICE[p.id] = { indice: i, shopee: false };
  });
  achadinhosBrutos.forEach(function (p, i) {
    if (p && p.id) {
      FUNDO_ITEM_INDICE[p.id] = {
        indice: propriosBrutos.length + i, shopee: true
      };
    }
  });
  var fundoUnicoCache = {};
  function fundoUnicoItem(id) {
    if (!id || !FUNDO_ITEM_INDICE[id]) return null;
    if (fundoUnicoCache[id]) return fundoUnicoCache[id];
    var info = FUNDO_ITEM_INDICE[id];
    var semente = (info.indice + 1) * 2654435761;
    for (var k = 0; k < id.length; k++) {
      semente = (semente ^ id.charCodeAt(k)) * 16777619;
    }
    var estadoRng = semente >>> 0;
    function rng() {
      estadoRng = (estadoRng + 0x6D2B79F5) >>> 0;
      var t = estadoRng;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    var matiz = info.shopee
      ? 14 + ((info.indice * 11) % 31)
      : 322 + ((info.indice * 7) % 37);
    var saturacao = info.shopee ? 62 + (info.indice % 4) * 6
      : 42 + (info.indice % 4) * 7;
    var base = "hsl(" + matiz + "," + saturacao + "%,94%)";
    var forma = "hsl(" + matiz + "," + (saturacao + 8) + "%,80%)";
    var forma2 = "hsl(" + ((matiz + 18) % 360) + "," +
      saturacao + "%,86%)";
    var tipo = info.indice % 8;
    var tamanho = 96 + (info.indice % 5) * 12;
    var pecas = ['<rect width="120" height="120" fill="' + base + '"/>'];
    var total = 7 + Math.floor(rng() * 6);
    for (var n = 0; n < total; n++) {
      var x = Math.round(10 + rng() * 100);
      var y = Math.round(10 + rng() * 100);
      var r = 3 + rng() * 5;
      var cor = n % 3 === 2 ? forma2 : forma;
      var op = (0.32 + rng() * 0.3).toFixed(2);
      var giro = Math.round(rng() * 360);
      if (tipo === 0) { /* bolinhas */
        pecas.push('<circle cx="' + x + '" cy="' + y + '" r="' +
          r.toFixed(1) + '" fill="' + cor + '" opacity="' + op + '"/>');
      } else if (tipo === 1) { /* petalas */
        pecas.push('<ellipse cx="' + x + '" cy="' + y + '" rx="' +
          (r * 0.55).toFixed(1) + '" ry="' + (r * 1.5).toFixed(1) +
          '" fill="' + cor + '" opacity="' + op +
          '" transform="rotate(' + giro + " " + x + " " + y + ')"/>');
      } else if (tipo === 2) { /* ondinhas */
        pecas.push('<path d="M' + (x - 14) + " " + y + " q7 -7 14 0 t14 0" +
          '" fill="none" stroke="' + cor + '" stroke-width="2.4" ' +
          'stroke-linecap="round" opacity="' + op + '"/>');
      } else if (tipo === 3) { /* brilhos */
        pecas.push('<path d="M' + x + " " + (y - r * 1.8) + " L" +
          (x + r * 0.45) + " " + (y - r * 0.45) + " L" + (x + r * 1.8) +
          " " + y + " L" + (x + r * 0.45) + " " + (y + r * 0.45) +
          " L" + x + " " + (y + r * 1.8) + " L" + (x - r * 0.45) +
          " " + (y + r * 0.45) + " L" + (x - r * 1.8) + " " + y +
          " L" + (x - r * 0.45) + " " + (y - r * 0.45) + ' Z" fill="' +
          cor + '" opacity="' + op + '"/>');
      } else if (tipo === 4) { /* coracoes */
        var e = (r / 5).toFixed(2);
        pecas.push('<path d="M0 3 C0 1 -2 -1 -4 -1 C-7 -1 -8 1 -8 3 ' +
          'C-8 6 -4 8 0 11 C4 8 8 6 8 3 C8 1 7 -1 4 -1 C2 -1 0 1 0 3 Z" ' +
          'fill="' + cor + '" opacity="' + op + '" transform="translate(' +
          x + " " + y + ") scale(" + e + ") rotate(" + (giro % 40 - 20) +
          ')"/>');
      } else if (tipo === 5) { /* risquinhos */
        pecas.push('<path d="M' + x + " " + y + " l" +
          Math.round(r * 2.4) + " " + Math.round(-r * 2.4) +
          '" stroke="' + cor + '" stroke-width="2.6" ' +
          'stroke-linecap="round" opacity="' + op + '"/>');
      } else if (tipo === 6) { /* arcos */
        pecas.push('<path d="M' + (x - r * 1.6) + " " + y + " a" +
          (r * 1.6).toFixed(1) + " " + (r * 1.6).toFixed(1) +
          " 0 0 1 " + (r * 3.2).toFixed(1) + ' 0" fill="none" stroke="' +
          cor + '" stroke-width="2.4" stroke-linecap="round" opacity="' +
          op + '"/>');
      } else { /* florzinhas */
        var flor = "";
        for (var p = 0; p < 5; p++) {
          var ang = (p / 5) * Math.PI * 2 + giro * Math.PI / 180;
          flor += '<circle cx="' + (x + Math.cos(ang) * r).toFixed(1) +
            '" cy="' + (y + Math.sin(ang) * r).toFixed(1) + '" r="' +
            (r * 0.62).toFixed(1) + '" fill="' + cor + '" opacity="' +
            op + '"/>';
        }
        pecas.push(flor);
      }
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" ' +
      'height="120" viewBox="0 0 120 120">' + pecas.join("") + "</svg>";
    var fundo = {
      imagem: 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")',
      tamanho: tamanho + "px",
      base: base
    };
    fundoUnicoCache[id] = fundo;
    return fundo;
  }
  function idFundoDoCampo(el) {
    if (!el || !el.closest) return null;
    var dono = el.closest("[data-fundo-item]");
    if (dono) return dono.getAttribute("data-fundo-item");
    var cartao = el.closest("[data-product-card][data-id]," +
      ".lista-lateral__foto[data-id],.complete-conjunto__foto[data-id]," +
      ".resultado-busca[data-id]");
    if (cartao) return cartao.getAttribute("data-id");
    var itemCarrinho = el.closest("[data-cart-item][data-chave]");
    if (itemCarrinho) {
      var partes = String(itemCarrinho.getAttribute("data-chave"))
        .split("|");
      for (var i = 0; i < partes.length; i++) {
        if (FUNDO_ITEM_INDICE[partes[i]]) return partes[i];
      }
    }
    return null;
  }
  function pintarFundoUnico(campo, id) {
    if (ehContextoVideo(campo)) return false;
    var fundo = fundoUnicoItem(id);
    if (!fundo) return false;
    campo.style.setProperty("--fundo-unico", fundo.imagem);
    campo.style.setProperty("--fundo-tamanho", fundo.tamanho);
    campo.classList.add("fundo-unico");
    campo.dataset.fundoUnicoItem = id;
    return true;
  }
  function aplicarFundoProprio(raiz) {
    if (!raiz || !raiz.querySelectorAll) return;
    raiz.querySelectorAll(CAMPOS_FOTO).forEach(function (campo) {
      if (ehContextoVideo(campo)) return;
      var img = campo.querySelector(":scope > img");
      if (!img || !img.getAttribute("src")) return;
      var id = idFundoDoCampo(campo);
      var chave = (id || "") + "|" + img.getAttribute("src");
      if (campo.dataset.fundoFoto === chave) return;
      campo.dataset.fundoFoto = chave;
      campo.classList.add("foto-campo");
      amostrarFundoFoto(img, campo);
      if (id) pintarFundoUnico(campo, id);
    });
    raiz.querySelectorAll(FOTOS_ELEMENTO).forEach(function (img) {
      if (ehContextoVideo(img)) return;
      if (!img.getAttribute("src")) return;
      var id = idFundoDoCampo(img);
      var chave = (id || "") + "|" + img.getAttribute("src");
      if (img.dataset.fundoFoto === chave) return;
      img.dataset.fundoFoto = chave;
      img.classList.add("foto-propria");
      amostrarFundoFoto(img, img);
      if (id && img.parentNode &&
          !img.parentNode.classList.contains("fundo-unico-mini")) {
        var capa = document.createElement("span");
        capa.className = "fundo-unico-mini";
        img.parentNode.insertBefore(capa, img);
        capa.appendChild(img);
        pintarFundoUnico(capa, id);
      }
    });
  }
  if (document.body && window.MutationObserver) {
    aplicarFundoProprio(document.body);
    var fundoTimer = null;
    new MutationObserver(function () {
      window.clearTimeout(fundoTimer);
      fundoTimer = window.setTimeout(function () {
        aplicarFundoProprio(document.body);
      }, 30);
    }).observe(document.body, { childList: true, subtree: true });
  } else if (document.body) {
    aplicarFundoProprio(document.body);
  }

  function normalizar(texto) {
    return String(texto == null ? "" : texto)
      .toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .trim();
  }

  // Preços do catálogo vêm em centavos (7990). Valor com casas decimais
  // (79.9) é interpretado como reais, por tolerância.
  function paraCentavos(valor) {
    var n = Number(valor);
    if (!isFinite(n) || n < 0) return 0;
    return Number.isInteger(n) ? n : Math.round(n * 100);
  }

  function formatarPreco(centavos) {
    return (centavos / 100).toLocaleString("pt-BR", {
      style: "currency", currency: "BRL"
    });
  }

  function lerStorage(chave, padrao) {
    try {
      var bruto = window.localStorage.getItem(chave);
      if (!bruto) return padrao;
      var valor = JSON.parse(bruto);
      return valor == null ? padrao : valor;
    } catch (e) { return padrao; }
  }

  function salvarStorage(chave, valor) {
    try { window.localStorage.setItem(chave, JSON.stringify(valor)); }
    catch (e) { /* armazenamento indisponível: segue só em memória */ }
  }

  function listaDeOpcoes(valor) {
    if (!Array.isArray(valor)) return [];
    return valor.map(function (opcao) {
      if (opcao && typeof opcao === "object") {
        return {
          nome: String(opcao.nome || opcao.name || opcao.valor || ""),
          hex: opcao.hex || opcao.corHex || null,
          disponivel: opcao.disponivel !== false && opcao.esgotado !== true
        };
      }
      return { nome: String(opcao), hex: null, disponivel: true };
    }).filter(function (opcao) { return opcao.nome !== ""; });
  }

  /* ------------------------- Normalização dos itens ------------------------ */

  // Galeria: aceita imagens: ["foto.jpg", { src, alt, posicao, zoom }]
  // (painel administrador) e cai para a foto única imagem/img/foto.
  function listaDeImagens(bruto) {
    var lista = bruto.imagens || bruto.images || bruto.galeria || bruto.fotos;
    var imagens = [];
    if (Array.isArray(lista)) {
      lista.forEach(function (item) {
        if (!item) return;
        if (typeof item === "string") { imagens.push({ src: item }); return; }
        var src = item.src || item.url || item.imagem || item.img || item.foto;
        if (src) {
          imagens.push({
            src: String(src),
            alt: item.alt ? String(item.alt) : "",
            posicao: item.posicao || item.position || "",
            zoom: Number(item.zoom || item.escala) || 1,
            cor: item.cor || item.color || ""
          });
        }
      });
    }
    if (!imagens.length) {
      var unica = bruto.imagem || bruto.img || bruto.foto || bruto.image;
      if (unica) imagens.push({ src: String(unica) });
    }
    return imagens;
  }

  // Avaliações reais vindas do painel: [{ nome, nota, comentario, variacao, data }]
  function listaDeAvaliacoes(bruto) {
    var lista = bruto.avaliacoes || bruto.reviews || bruto.comentarios;
    if (!Array.isArray(lista)) return [];
    return lista.filter(function (a) { return a && typeof a === "object"; })
      .map(function (a) {
        return {
          nome: String(a.nome || a.name || a.autor || "Cliente"),
          nota: Math.min(5, Math.max(1, Number(a.nota || a.rating || a.estrelas) || 5)),
          comentario: String(a.comentario || a.texto || a.comment || ""),
          variacao: String(a.variacao || a.variation || ""),
          data: String(a.data || a.date || "")
        };
      });
  }

  function mapaPrecos(valor) {
    var mapa = {};
    if (valor && typeof valor === "object" && !Array.isArray(valor)) {
      Object.keys(valor).forEach(function (chave) {
        var centavos = paraCentavos(valor[chave]);
        if (centavos > 0) mapa[normalizar(chave)] = centavos;
      });
    }
    return mapa;
  }
  function textoOuNulo(valor) {
    if (valor === true) return "Sim";
    if (valor === false) return "Não";
    var texto = String(valor == null ? "" : valor).trim();
    return texto ? texto : null;
  }
  function rotuloBojoAro(valor, comRotulo, semRotulo) {
    if (valor === true) return comRotulo;
    if (valor === false) return semRotulo;
    var texto = String(valor == null ? "" : valor).trim();
    return texto ? texto : null;
  }

  function normalizarProduto(bruto, tipo, indice) {
    bruto = bruto || {};
    var precoBruto = bruto.preco != null ? bruto.preco
      : bruto.precoAtual != null ? bruto.precoAtual
      : bruto.precoReferencia != null ? bruto.precoReferencia
      : bruto.price;
    var precoAntigoBruto = bruto.precoAntigo != null ? bruto.precoAntigo
      : bruto.precoDe != null ? bruto.precoDe : bruto.oldPrice;
    return {
      tipo: tipo, // "proprio" | "achadinho"
      id: String(bruto.id != null ? bruto.id : tipo + "-" + (indice + 1)),
      nome: String(bruto.nome || bruto.name || bruto.titulo || "Produto"),
      preco: paraCentavos(precoBruto),
      precoAntigo: precoAntigoBruto != null ? paraCentavos(precoAntigoBruto) : null,
      categoria: String(bruto.categoria || bruto.category || ""),
      descricao: String(bruto.descricao || bruto.description || ""),
      imagens: listaDeImagens(bruto),
      imagem: (listaDeImagens(bruto)[0] || {}).src || null,
      avaliacoes: listaDeAvaliacoes(bruto),
      emoji: bruto.emoji || "🛍️",
      gradiente: bruto.gradiente || bruto.gradient || null,
      selo: bruto.selo || bruto.badge || null,
      loja: bruto.loja || bruto.store || null,
      url: bruto.url || bruto.link || bruto.linkAfiliado || bruto.href || null,
      tamanhos: (function () {
        var lista = listaDeOpcoes(bruto.tamanhos || bruto.sizes);
        var indisponiveis = {};
        (Array.isArray(bruto.tamanhosIndisponiveis)
          ? bruto.tamanhosIndisponiveis : []).forEach(function (t) {
          indisponiveis[normalizar(t && typeof t === "object"
            ? (t.nome || t.name || "") : t)] = true;
        });
        lista.forEach(function (opcao) {
          if (indisponiveis[normalizar(opcao.nome)]) opcao.disponivel = false;
        });
        Object.keys(indisponiveis).forEach(function (chave) {
          if (chave && !lista.some(function (o) {
            return normalizar(o.nome) === chave;
          })) lista.push({ nome: chave.toUpperCase(), hex: null, disponivel: false });
        });
        return lista;
      })(),
      cores: (function () {
        var lista = listaDeOpcoes(bruto.cores || bruto.colors);
        var detalhes = Array.isArray(bruto.coresDetalhe) ? bruto.coresDetalhe : [];
        detalhes.forEach(function (detalhe) {
          if (!detalhe || typeof detalhe !== "object") return;
          var nome = String(detalhe.nome || detalhe.name || "");
          if (!nome) return;
          var existente = lista.filter(function (o) {
            return normalizar(o.nome) === normalizar(nome);
          })[0];
          if (existente) {
            if (detalhe.hex) existente.hex = detalhe.hex;
            if (detalhe.disponivel === false) existente.disponivel = false;
          } else {
            lista.push({ nome: nome, hex: detalhe.hex || null,
              disponivel: detalhe.disponivel !== false });
          }
        });
        return lista;
      })(),
      precosPorTamanho: mapaPrecos(bruto.precosPorTamanho),
      precosPorCor: mapaPrecos(bruto.precosPorCor),
      tipoPeca: textoOuNulo(bruto.tipoPeca),
      tecido: textoOuNulo(bruto.tecido),
      bojo: rotuloBojoAro(bruto.bojo, "Com bojo", "Sem bojo"),
      aro: rotuloBojoAro(bruto.aro, "Com aro", "Sem aro"),
      sustentacao: textoOuNulo(bruto.sustentacao),
      modeloCalcinha: textoOuNulo(bruto.modeloCalcinha),
      plusSize: bruto.plusSize === true,
      ocasioes: (Array.isArray(bruto.ocasioes) ? bruto.ocasioes : [])
        .map(function (o) { return String(o || "").trim(); }).filter(Boolean),
      ficha: (bruto.ficha && typeof bruto.ficha === "object") ? bruto.ficha : {},
      conjuntoPar: bruto.conjuntoPar != null ? String(bruto.conjuntoPar) : null,
      kit: (bruto.kit && typeof bruto.kit === "object" &&
          Number(bruto.kit.quantidade) > 1)
        ? { quantidade: parseInt(bruto.kit.quantidade, 10),
            precoPorPeca: bruto.kit.precoPorPeca != null
              ? paraCentavos(bruto.kit.precoPorPeca) : null }
        : null,
      criadoEm: bruto.criadoEm || bruto.dataCadastro || bruto.createdAt || null,
      vendas: Number(bruto.vendas != null ? bruto.vendas : bruto.sales) || 0,
      destaque: bruto.destaque === true,
      ordem: indice,
      esgotado: bruto.esgotado === true || bruto.estoque === 0
    };
  }

  function precoVariacao(produto, tamanho, cor) {
    if (!produto) return 0;
    if (tamanho && produto.precosPorTamanho[normalizar(tamanho)] != null) {
      return produto.precosPorTamanho[normalizar(tamanho)];
    }
    if (cor && produto.precosPorCor[normalizar(cor)] != null) {
      return produto.precosPorCor[normalizar(cor)];
    }
    return produto.preco;
  }
  function temVariacaoPreco(produto) {
    return Object.keys(produto.precosPorTamanho).length > 0 ||
      Object.keys(produto.precosPorCor).length > 0;
  }

  var produtosProprios = propriosBrutos.map(function (p, i) {
    return normalizarProduto(p, "proprio", i);
  });
  var achadinhos = achadinhosBrutos.map(function (p, i) {
    return normalizarProduto(p, "achadinho", i);
  });

  var categorias = categoriasBrutas.map(function (c) {
    if (c && typeof c === "object") {
      return {
        nome: String(c.nome || c.name || ""), icone: c.icone || c.icon || "",
        imagem: c.imagem || c.foto || c.image || "", posicao: c.posicao || "center 25%",
        descricao: String(c.descricao || ""), virtual: c.virtual === true
      };
    }
    return { nome: String(c), icone: "", imagem: "", posicao: "center 25%", descricao: "", virtual: false };
  }).filter(function (c) { return c.nome !== ""; });

  var banners = bannersBrutos.filter(function (b) { return b && (b.imagem || b.src); })
    .map(function (b) {
      return {
        imagem: String(b.imagem || b.src), posicao: b.posicao || "center 25%",
        titulo: String(b.titulo || "Seu estilo, sua essência"),
        subtitulo: String(b.subtitulo || ""),
        categoria: String(b.categoria || "Lingerie"),
        botao: String(b.botao || "Explorar coleção")
      };
    });

  // Categorias presentes nos produtos mas ausentes da lista também viram filtro.
  produtosProprios.concat(achadinhos).forEach(function (p) {
    if (p.categoria && !categorias.some(function (c) {
      return normalizar(c.nome) === normalizar(p.categoria);
    })) categorias.push({ nome: p.categoria, icone: "" });
  });

  function buscarProduto(tipo, id) {
    var lista = tipo === "achadinho" ? achadinhos : produtosProprios;
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].id === String(id)) return lista[i];
    }
    return null;
  }

  /* --------------------------------- Estado -------------------------------- */

  var opcoesProdutoPendentes = null; // escolhas da quick view p/ a página completa
  var estado = {
    categoria: "todas",
    paginaCategoria: null, // nome da categoria aberta como pagina propria
    paginaFavoritos: false, // pagina propria Minha lista de desejos aberta
    origemCategoria: "todas", // todas | proprio | achadinho
    ordenacao: "destaque",
    filtroCores: {},
    filtroTamanhos: {},
    filtroLingerie: { bojo: {}, aro: {}, modelo: {}, tecido: {},
      sustentacao: {}, plusSize: false, soDisponiveis: false },
    carrinhoAchadinhos: [], // achadinhos salvos antigos: grupo separado, fora do total
    cupomAplicado: null,
    embalagemDiscreta: false,
    embalagemPresente: false,
    mensagemCartao: "",
    conjuntoTamanho: null,
    conjuntoCor: null,
    precoMin: null,
    precoMax: null,
    busca: "",
    somenteFavoritos: false,
    favoritos: {},   // { "proprio:id": true, "achadinho:id": true }
    carrinho: [],    // [{ chave, id, nome, preco, emoji, gradiente, imagem, tamanho, cor, quantidade }]
    modalProduto: null,
    modalTipo: null,
    galeriaIndice: 0,
    modalTamanho: null,
    modalCor: null,
    modalQuantidade: 1,
    /* Quick view (espiada sem sair da página) */
    quickProduto: null,
    quickFoto: 0,
    quickCor: null,
    quickTamanho: null,
    quickQuantidade: 1,
    cardCores: {} // cor escolhida no card, por id (vale na quick view)
  };

  (function carregarEstado() {
    var favoritosSalvos = lerStorage(CHAVE_FAVORITOS, []);
    if (Array.isArray(favoritosSalvos)) {
      favoritosSalvos.forEach(function (chave) {
        // Descarta favorito de produto que saiu do catálogo.
        var partes = String(chave).split(":");
        var tipo = partes.shift();
        if (buscarProduto(tipo, partes.join(":"))) {
          estado.favoritos[String(chave)] = true;
        }
      });
    }
    var carrinhoSalvo = lerStorage(CHAVE_CARRINHO, []);
    if (Array.isArray(carrinhoSalvo)) {
      estado.carrinho = carrinhoSalvo.filter(function (item) {
        // Só produto próprio, ainda existente no catálogo, volta à sacola.
        return item && item.tipo !== "achadinho" &&
          buscarProduto("proprio", item.id) && Number(item.quantidade) > 0;
      }).map(function (item) {
        var produto = buscarProduto("proprio", item.id);
        return {
          chave: String(item.chave || chaveItem(item.id, item.tamanho, item.cor)),
          tipo: "proprio",
          id: produto.id,
          nome: produto.nome,
          preco: precoVariacao(produto, item.tamanho, item.cor),
          emoji: produto.emoji,
          gradiente: produto.gradiente,
          imagem: produto.imagem,
          tamanho: item.tamanho || null,
          cor: item.cor || null,
          quantidade: Math.min(QUANTIDADE_MAXIMA, Math.max(1, parseInt(item.quantidade, 10) || 1))
        };
      });
      /* Achadinho salvo em versao antiga: grupo separado na sacola, com
         aviso e link Shopee, NUNCA somado no total da Loja Propria. */
      estado.carrinhoAchadinhos = carrinhoSalvo.filter(function (item) {
        return item && (item.tipo === "achadinho" ||
          (!buscarProduto("proprio", item.id) &&
           buscarProduto("achadinho", item.id)));
      }).map(function (item) {
        var produto = buscarProduto("achadinho", item.id);
        return {
          chave: "achadinho|" + String(item.chave || item.id),
          tipo: "achadinho",
          id: produto ? produto.id : String(item.id),
          nome: produto ? produto.nome : String(item.nome || "Achadinho"),
          preco: produto ? produto.preco : paraCentavos(item.preco),
          imagem: produto ? produto.imagem : (item.imagem || null),
          emoji: produto ? produto.emoji : (item.emoji || "🛍️"),
          gradiente: produto ? produto.gradiente : (item.gradiente || null),
          url: produto ? produto.url : (item.url || null),
          tamanho: item.tamanho || null,
          cor: item.cor || null,
          quantidade: Math.min(QUANTIDADE_MAXIMA, Math.max(1, parseInt(item.quantidade, 10) || 1))
        };
      });
    }
  })();

  function chaveItem(id, tamanho, cor) {
    return [id, tamanho || "", cor || ""].join("|");
  }
  function chaveFavorito(tipo, id) { return tipo + ":" + id; }
  function ehFavorito(tipo, id) { return !!estado.favoritos[chaveFavorito(tipo, id)]; }

  function persistirFavoritos() {
    salvarStorage(CHAVE_FAVORITOS, Object.keys(estado.favoritos));
  }
  function persistirCarrinho() {
    salvarStorage(CHAVE_CARRINHO,
      estado.carrinho.concat(estado.carrinhoAchadinhos));
  }

  function linkWhatsApp(mensagem) {
    return "https://wa.me/" + WHATSAPP_NUMERO + "?text=" +
      encodeURIComponent(mensagem);
  }
  function meuTamanhoSalvo() {
    var salvo = lerStorage(CHAVE_MEU_TAMANHO, null);
    return salvo && typeof salvo === "object" && salvo.geral ? salvo : null;
  }
  function produtoTemTamanho(produto, tamanho) {
    if (!tamanho) return false;
    return (produto.tamanhos || []).some(function (opcao) {
      return normalizar(opcao.nome) === normalizar(tamanho) &&
        opcao.disponivel !== false;
    });
  }
  function registrarVisto(produto) {
    if (!produto) return;
    var chave = produto.tipo + ":" + produto.id;
    var vistos = lerStorage(CHAVE_VISTOS, []);
    if (!Array.isArray(vistos)) vistos = [];
    vistos = vistos.filter(function (v) { return v !== chave; });
    vistos.unshift(chave);
    salvarStorage(CHAVE_VISTOS, vistos.slice(0, 12));
    /* A seção da home acompanha na hora (sem precisar navegar),
       sem aparecer por cima de categoria/favoritos/ajuda. */
    if (typeof renderizarVistos === "function" &&
        !estado.paginaCategoria && !estado.paginaFavoritos &&
        !estado.paginaAjuda) renderizarVistos();
  }
  function produtosVistos() {
    var vistos = lerStorage(CHAVE_VISTOS, []);
    if (!Array.isArray(vistos)) return [];
    return vistos.map(function (chave) {
      var partes = String(chave).split(":");
      var tipo = partes.shift();
      return buscarProduto(tipo, partes.join(":"));
    }).filter(Boolean);
  }

  /* --------------------------- Elementos da página -------------------------- */

  var el = {};

  function criarElemento(tag, id, classe) {
    var elemento = document.createElement(tag);
    if (id) elemento.id = id;
    if (classe) elemento.className = classe;
    return elemento;
  }

  function garantirElementos() {
    var destino = $("main") || document.body;

    el.gradeProdutos = primeiro(["#grade-produtos", "#best-sellers-grid",
      '[data-products-grid="propria"]', "#produtos-grid", "#lista-produtos",
      "#catalogo-produtos", '[data-grade="proprios"]', ".grade-produtos"]);
    if (!el.gradeProdutos) {
      el.gradeProdutos = criarElemento("div", "grade-produtos", "grade-produtos");
      destino.appendChild(el.gradeProdutos);
    }

    el.gradeAchadinhos = primeiro(["#grade-achadinhos", "#shopee-grid",
      '[data-products-grid="shopee"]', "#achadinhos-grid",
      "#lista-achadinhos", '[data-grade="achadinhos"]', ".grade-achadinhos"]);
    /* Sem grade de achadinhos na home (regra do usuario): nao recriar.
       Achadinhos so aparecem na vista propria, ao clicar no botao. */

    el.filtros = primeiro(["#filtros-categoria", "#lista-categorias",
      "[data-filtros-categoria]", ".filtros-categoria"]);
    if (!el.filtros) {
      el.filtros = criarElemento("div", "filtros-categoria", "filtros-categoria");
      var referencia = el.gradeProdutos.closest(".best-sellers__layout") ||
        el.gradeProdutos;
      referencia.parentNode.insertBefore(el.filtros, referencia);
    }

    el.resultadosInfo = primeiro(["#resultados-info", "[data-resultados-info]"]);
    el.camposBusca = $$("#campo-busca, #busca, #busca-input, #input-busca, " +
      "#search-input, [data-busca]");
    el.modalBusca = primeiro(["#search-modal", "#modal-busca", ".search-modal"]);
    el.modalContato = primeiro(["#contact-modal", ".contact-modal"]);
    el.resultadosBusca = primeiro(["#search-results", "#resultados-busca"]);
    el.buscaVazia = primeiro(["#search-empty", "#busca-vazia"]);

    el.overlay = primeiro(["#overlay", "#fundo-escuro", ".overlay"]);
    if (!el.overlay) {
      el.overlay = criarElemento("div", "overlay", "overlay");
      el.overlay.setAttribute("data-action", "close-overlays");
      el.overlay.hidden = true;
      document.body.appendChild(el.overlay);
    }

    el.drawer = primeiro(["#drawer-carrinho", "#cart-drawer",
      "#carrinho-drawer", ".drawer-carrinho", ".cart-drawer"]);
    if (!el.drawer) {
      el.drawer = criarElemento("aside", "drawer-carrinho", "drawer-carrinho");
      document.body.appendChild(el.drawer);
    }
    el.drawerUsaHidden = el.drawer.hasAttribute("hidden");
    el.drawer.setAttribute("aria-hidden", "true");
    montarDrawer();

    el.modal = primeiro(["#modal-produto", "#product-modal",
      ".modal-produto", ".product-modal"]);
    if (!el.modal) {
      el.modal = criarElemento("div", "modal-produto", "modal-produto");
      document.body.appendChild(el.modal);
    }
    // Modal com estrutura própria no HTML (#product-modal) é preenchido
    // campo a campo; sem estrutura, o conteúdo é gerado aqui.
    el.modalEstruturado = !!$("#product-modal-title", el.modal);
    el.modalUsaHidden = el.modal.hasAttribute("hidden") || !el.modalEstruturado;
    el.modal.hidden = true;
    el.modal.setAttribute("role", "dialog");
    el.modal.setAttribute("aria-modal", "true");

    el.toast = primeiro(["#toast-loja", "#toast", ".toast-loja", ".toast"]);
    if (!el.toast) {
      el.toast = criarElemento("div", "toast-loja", "toast-loja toast");
      el.toast.setAttribute("role", "status");
      el.toast.setAttribute("aria-live", "polite");
      document.body.appendChild(el.toast);
    }
    el.toastMensagem = $("#toast-message", el.toast);

    el.menu = primeiro(["#menu-mobile", "#mobile-menu", "#nav-mobile",
      ".menu-mobile", ".mobile-menu", "#nav-principal"]);
    el.menuUsaHidden = !!(el.menu && el.menu.hasAttribute("hidden"));
    el.botoesMenu = $$("#btn-menu, #btn-menu-mobile, .btn-menu, " +
      '[data-abrir-menu], [data-action="open-mobile-menu"]');
  }

  function montarDrawer() {
    // Drawer com estrutura própria no HTML (#cart-drawer) é adotado como
    // está: só ligamos os campos internos, sem sobrescrever o markup.
    var itensExistentes = $("#cart-items", el.drawer) ||
      $("#itens-carrinho", el.drawer);
    if (itensExistentes && $("[data-cart-subtotal]", el.drawer)) {
      el.itensCarrinho = itensExistentes;
      el.carrinhoVazio = $("#cart-empty", el.drawer) ||
        $("#carrinho-vazio", el.drawer);
      el.rodapeCarrinho = $("#cart-footer", el.drawer);
      el.subtotal = $("[data-cart-subtotal]", el.drawer);
      el.totalCarrinho = $("[data-cart-total]", el.drawer);
      el.contagemDrawer = $("[data-cart-count-label]", el.drawer);
      el.msgFreteGratis = $("[data-free-shipping-message]", el.drawer);
      el.barraFreteGratis = $("[data-free-shipping-bar]", el.drawer);
      el.btnFinalizar = $('[data-action="checkout-whatsapp"]', el.drawer);
      el.avisoWhatsApp = $(".cart-drawer__note", el.drawer) ||
        $("#aviso-whatsapp", el.drawer);
      return;
    }
    el.drawer.setAttribute("aria-label", "Carrinho de compras");
    el.drawer.innerHTML =
      '<div class="drawer-cabecalho">' +
        "<h2>Seu carrinho</h2>" +
        '<button type="button" id="btn-fechar-carrinho" class="btn-fechar-carrinho botao-fechar" ' +
          'aria-label="Fechar carrinho">✕</button>' +
      "</div>" +
      '<div id="itens-carrinho" class="itens-carrinho drawer-itens"></div>' +
      '<p id="carrinho-vazio" class="carrinho-vazio">Seu carrinho está vazio. ' +
        "Escolha um produto da loja para começar. 💗</p>" +
      '<div class="drawer-rodape">' +
        '<div class="linha-subtotal"><span>Subtotal</span>' +
          '<strong id="subtotal-carrinho">R$ 0,00</strong></div>' +
        '<p class="aviso-frete">Frete e forma de pagamento são combinados no WhatsApp.</p>' +
        '<button type="button" id="btn-finalizar" class="btn-finalizar btn btn-rosa">' +
          "Finalizar pelo WhatsApp</button>" +
        '<p id="aviso-whatsapp" class="aviso-whatsapp drawer-nota">Ao finalizar, o WhatsApp abre ' +
          "com a mensagem do pedido pronta para enviar. Abrir o WhatsApp " +
          "<strong>não confirma o pedido</strong> — ele só é confirmado depois que " +
          "você enviar a mensagem e a loja responder.</p>" +
        '<button type="button" id="btn-continuar-comprando" class="btn-continuar btn btn-contorno">' +
          "Continuar comprando</button>" +
      "</div>";
    el.itensCarrinho = $("#itens-carrinho", el.drawer);
    el.carrinhoVazio = $("#carrinho-vazio", el.drawer);
    el.subtotal = $("#subtotal-carrinho", el.drawer);
    el.btnFinalizar = $("#btn-finalizar", el.drawer);
    el.avisoWhatsApp = $("#aviso-whatsapp", el.drawer);
  }


  /* ---------- Entrada/saída suave de painéis (padrão único) ----------
     Abrir: tira o hidden, marca is-entering, força reflow e no rAF duplo
     remove a marca: a transição roda de verdade. Fechar: marca
     is-closing (anima a saída, sem receber clique) e só depois de
     ~280ms aplica hidden. Reduced-motion: instantâneo. Reabrir no meio
     do fechamento cancela o timer e volta sem travar. */
  var timersPainel = {};
  function chavePainel(elemento) {
    return elemento.id || elemento.className || "painel";
  }
  function cancelarFechamentoPainel(elemento) {
    var chave = chavePainel(elemento);
    if (timersPainel[chave]) {
      window.clearTimeout(timersPainel[chave]);
      delete timersPainel[chave];
    }
  }
  function abrirPainelVisual(elemento, foco) {
    if (!elemento) return;
    cancelarFechamentoPainel(elemento);
    var jaAberto = !elemento.hidden && elemento.classList.contains("aberto") &&
      !elemento.classList.contains("is-closing");
    elemento.hidden = false;
    elemento.classList.remove("is-closing");
    elemento.classList.add("aberto", "is-open", "ativo");
    elemento.setAttribute("aria-hidden", "false");
    if (!jaAberto && !semAnimacao()) {
      elemento.classList.add("is-entering");
      void elemento.offsetWidth;
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          elemento.classList.remove("is-entering");
        });
      });
    } else {
      elemento.classList.remove("is-entering", "is-closing");
    }
    if (foco) foco.focus();
  }
  function fecharPainelVisual(elemento, aoFechar) {
    if (!elemento || elemento.hidden) { if (aoFechar) aoFechar(); return; }
    cancelarFechamentoPainel(elemento);
    elemento.classList.add("is-closing");
    elemento.classList.remove("is-entering");
    /* Nunca aria-hidden com o foco dentro: tira o foco antes (a pilha
       devolve o foco a origem logo em seguida, quando houver). */
    if (document.activeElement && elemento.contains(document.activeElement) &&
        document.activeElement.blur) document.activeElement.blur();
    elemento.setAttribute("aria-hidden", "true");
    var concluir = function () {
      delete timersPainel[chavePainel(elemento)];
      elemento.classList.remove("aberto", "is-open", "ativo", "is-closing");
      elemento.hidden = true;
      if (aoFechar) aoFechar();
    };
    if (semAnimacao()) concluir();
    else timersPainel[chavePainel(elemento)] = window.setTimeout(concluir, 280);
  }
  function painelAberto(elemento) {
    return !!(elemento && !elemento.hidden &&
      elemento.classList.contains("aberto") &&
      !elemento.classList.contains("is-closing"));
  }
  function algumPainelAberto() {
    return painelAberto(el.menu) || painelAberto(el.drawer) ||
      painelAberto(el.modal) || painelAberto(el.modalBusca) ||
      painelAberto(el.modalContato) || painelAberto($("#categoria-filtros"));
  }
  var sincronizarTimer = null;
  function sincronizarOverlay() {
    if (sincronizarTimer) { window.clearTimeout(sincronizarTimer); sincronizarTimer = null; }
    if (algumPainelAberto()) {
      mostrarOverlay(true);
      document.body.classList.add("sem-rolagem", "sem-scroll");
      return;
    }
    /* Adia um quadro: se outro painel abrir na sequência (menu -> busca,
       produto -> carrinho), o overlay nem pisca. */
    window.requestAnimationFrame(function () {
      if (algumPainelAberto()) { sincronizarOverlay(); return; }
      mostrarOverlay(false);
      sincronizarTimer = window.setTimeout(function () {
        sincronizarTimer = null;
        if (!algumPainelAberto()) {
          document.body.classList.remove("sem-rolagem", "sem-scroll");
        }
      }, semAnimacao() ? 0 : 280);
    });
  }

  /* Foco do teclado preservado nos re-renders: guarda o controle focado
     (por atributos estáveis) e devolve o foco ao equivalente novo. */
  function capturarFoco(raiz) {
    var ativo = document.activeElement;
    if (!ativo || ativo === document.body || (raiz && !raiz.contains(ativo))) {
      return function () {};
    }
    var attrs = ["data-ordenar", "data-filtro-cor", "data-filtro-tamanho",
      "data-origem", "data-acao", "data-action", "data-chave", "data-id",
      "data-tipo", "data-valor", "data-preco-min", "data-preco-max",
      "data-category-link", "data-search-term", "data-dropdown-toggle",
      "data-hero-ir", "href"];
    var seletor = ativo.tagName.toLowerCase();
    var usou = false;
    attrs.forEach(function (attr) {
      if (ativo.hasAttribute && ativo.hasAttribute(attr)) {
        seletor += "[" + attr + '="' +
          String(ativo.getAttribute(attr)).replace(/"/g, '\\"') + '"]';
        usou = true;
      }
    });
    if (!usou && ativo.id) seletor = "#" + ativo.id;
    var indiceCartao = -1;
    var cartao = ativo.closest ? ativo.closest("[data-product-card]") : null;
    if (cartao && raiz) {
      indiceCartao = $$("[data-product-card]", raiz).indexOf(cartao);
    }
    return function restaurar() {
      var alvo = raiz ? $(seletor, raiz) : $(seletor);
      if (!alvo && raiz && indiceCartao >= 0) {
        var cartoes = $$("[data-product-card]", raiz);
        var cartaoNovo = cartoes[Math.min(indiceCartao, cartoes.length - 1)];
        if (cartaoNovo) {
          alvo = $(".produto-visual-button, button, a", cartaoNovo);
        }
      }
      if (alvo && alvo.focus && !alvo.disabled) alvo.focus();
    };
  }
  function estiloEntrada(indice) {
    if (semAnimacao()) return "";
    return ' style="animation-delay:' + Math.min(indice || 0, 6) * 30 + 'ms"';
  }

  /* ---------------------------------- Toast --------------------------------- */

  var toastTimer = null;
  function mostrarToast(mensagem, erro) {
    if (!el.toast) return;
    if (el.toastMensagem) el.toastMensagem.textContent = mensagem;
    else el.toast.textContent = mensagem;
    el.toast.classList.toggle("erro", !!erro);
    el.toast.classList.toggle("toast--erro", !!erro);
    abrirPainelVisual(el.toast);
    el.toast.classList.add("visivel", "mostrar");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(fecharToast, 2600);
  }

  function fecharToast() {
    if (!el.toast) return;
    el.toast.classList.remove("visivel", "mostrar");
    fecharPainelVisual(el.toast);
  }

  /* ------------------------------- Contadores ------------------------------- */

  function totalItensCarrinho() {
    return estado.carrinho.reduce(function (soma, item) {
      return soma + item.quantidade;
    }, 0);
  }
  function subtotalCarrinho() {
    return estado.carrinho.reduce(function (soma, item) {
      return soma + item.preco * item.quantidade;
    }, 0);
  }
  function descontoCupom() {
    if (!estado.cupomAplicado) return 0;
    var subtotal = subtotalCarrinho();
    if (subtotal < CUPOM_EXEMPLO.minimo) return 0;
    return Math.round(subtotal * CUPOM_EXEMPLO.percentual / 100);
  }
  function totalCarrinho() { return subtotalCarrinho() - descontoCupom(); }

  function atualizarContadores() {
    var itens = totalItensCarrinho();
    var favoritos = Object.keys(estado.favoritos).length;
    $$("#contador-carrinho, .contador-carrinho, [data-contador-carrinho], " +
       "[data-cart-count]").forEach(function (c) {
      c.textContent = String(itens);
      c.classList.toggle("oculto", itens === 0);
      if (c.hasAttribute("data-cart-count")) c.hidden = itens === 0;
      c.setAttribute("aria-label", itens + (itens === 1 ? " item" : " itens") + " no carrinho");
    });
    $$("#contador-favoritos, .contador-favoritos, [data-contador-favoritos], " +
       "[data-favorites-count]").forEach(function (c) {
      c.textContent = String(favoritos);
      c.classList.toggle("oculto", favoritos === 0);
      if (c.hasAttribute("data-favorites-count")) c.hidden = favoritos === 0;
      c.setAttribute("aria-label", favoritos +
        (favoritos === 1 ? " favorito" : " favoritos"));
    });
    $$("#btn-favoritos, .btn-favoritos, [data-filtro-favoritos], " +
       '[data-action="open-favorites"]').forEach(function (b) {
      b.classList.toggle("ativo", estado.paginaFavoritos);
      b.classList.toggle("is-active", estado.paginaFavoritos);
      if (estado.paginaFavoritos) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  }

  /* ------------------------------ Render: cards ----------------------------- */

  function visualHTML(produto, classeExtra) {
    var ehModal = (classeExtra || "").indexOf("modal") !== -1;
    /* Comparativo item 1: gradiente nunca atras de produto/card. */
    var estilo = "";
    var altFoto = "Ilustração de exemplo de " + produto.nome +
      (produto.categoria ? ", categoria " + produto.categoria : "") +
      (produto.tecido ? ", tecido " + produto.tecido : "");
    var conteudo = produto.imagem
      ? '<img src="' + escaparHTML(produto.imagem) + '" alt="' +
        escaparHTML(altFoto) + '" width="400" height="500" loading="lazy" decoding="async">'
      : ehModal
        ? '<span class="produto-sem-foto" aria-hidden="true">' +
          '<svg class="icon" aria-hidden="true"><use href="#icon-flor"/></svg>' +
          "<span>Foto em breve</span></span>"
        : '<span class="produto-emoji" aria-hidden="true" style="display:flex;align-items:center;justify-content:center;height:100%;font-size:72px">' +
          escaparHTML(produto.emoji) + "</span>";
    return '<div class="produto-visual produto-imagem ' + (classeExtra || "") +
      '" data-fundo-item="' + escaparHTML(produto.id) + '"' + estilo + ">" +
      conteudo + "</div>";
  }

  function seloHTML(produto) {
    if (produto.esgotado) return '<span class="produto-selo esgotado">Esgotado</span>';
    if (produto.selo) {
      return '<span class="produto-selo">' + escaparHTML(produto.selo) + "</span>";
    }
    if (produto.precoAntigo && produto.precoAntigo > produto.preco) {
      var desconto = Math.round((1 - produto.preco / produto.precoAntigo) * 100);
      if (desconto > 0) {
        return '<span class="produto-selo">-' + desconto + "%</span>";
      }
    }
    return "";
  }

  /* Preco do item: so o valor final (sem faixa "R$ X-R$ Y", que
     parecia subtracao — pedido do Edvaldo). Junto vao apenas o
     preco original riscado e o desconto em %. No produto/Quick
     View, ao escolher tamanho/cor, vale o preco exato da variacao. */
  function faixaPreco(produto) {
    var valores = [produto.preco];
    [produto.precosPorTamanho, produto.precosPorCor].forEach(function (mapa) {
      Object.keys(mapa || {}).forEach(function (chave) {
        valores.push(mapa[chave]);
      });
    });
    return { min: Math.min.apply(null, valores),
             max: Math.max.apply(null, valores) };
  }
  function precoTexto(produto) {
    return formatarPreco(faixaPreco(produto).min);
  }
  function kitTexto(produto, precoExato) {
    if (!produto.kit) return "";
    var qtd = produto.kit.quantidade;
    if (precoExato != null) {
      var porPeca = produto.kit.precoPorPeca != null
        ? produto.kit.precoPorPeca : Math.round(precoExato / qtd);
      return "Kit com " + qtd + " peças: " + formatarPreco(precoExato) +
        " o kit \u00b7 sai " + formatarPreco(porPeca) + " cada";
    }
    var faixa = faixaPreco(produto);
    var total = formatarPreco(faixa.min);
    var cada = formatarPreco(Math.round(faixa.min / qtd));
    return "Kit com " + qtd + " peças: " + total + " o kit \u00b7 sai " +
      cada + " cada";
  }
  function pixParcelasTexto(preco) {
    return "Pix ou 3x de " + formatarPreco(Math.round(preco / 3)) +
      " (exemplo)";
  }
  function precoHTML(produto) {
    var faixa = faixaPreco(produto);
    var antigo = produto.precoAntigo && produto.precoAntigo > faixa.min
      ? '<span class="produto-preco-antigo preco-antigo">' + formatarPreco(produto.precoAntigo) + "</span>"
      : "";
    var kit = produto.kit
      ? '<span class="produto-kit">' + escaparHTML(kitTexto(produto)) + "</span>"
      : "";
    /* Pix/parcelas so na Loja Propria e marcados como exemplo;
       beneficio da loja propria nunca aparece em Achadinhos. */
    var pix = produto.tipo === "proprio"
      ? '<span class="produto-pix">' +
        escaparHTML(pixParcelasTexto(faixa.min)) + "</span>"
      : '<span class="produto-pix">Confirme o preço na Shopee</span>';
    var pctDesconto = produto.precoAntigo && produto.precoAntigo > faixa.min
      ? Math.round((1 - faixa.min / produto.precoAntigo) * 100) : 0;
    var desconto = pctDesconto > 0
      ? '<span class="produto-desconto">-' + pctDesconto + "%</span>" : "";
    return '<div class="produto-precos">' +
      '<span class="produto-preco-linha"><span class="produto-preco preco">' +
      precoTexto(produto) + "</span>" + antigo + desconto + "</span>" +
      kit + pix + "</div>";
  }
  /* Card que decide sem abrir (item 6): bolinhas de cor reais
     (coresDetalhe hex) e tamanhos em texto pequeno. Sem coracao
     no card: regra expressa do Edvaldo, coracao so no produto. */
  /* Seletor de cores do card: bolinha clicável (indisponível riscada).
     A cor escolhida aqui já entra escolhida na quick view. */
  function coresBolinhasHTML(produto) {
    if (!produto.cores.length) {
      return '<div class="produto-cores" aria-hidden="true"></div>';
    }
    var escolhida = estado.cardCores[produto.id] || null;
    return '<div class="produto-cores" role="group" aria-label="Escolha a cor de ' +
      escaparHTML(produto.nome) + '">' + produto.cores.map(function (cor) {
        var hex = cor.hex || (typeof CORES_HEX !== "undefined"
          ? CORES_HEX[normalizar(cor.nome)] : null) || "#c3d8d8";
        var ativa = escolhida === cor.nome;
        return '<button type="button" class="produto-cor-bolinha' +
          (cor.disponivel ? "" : " is-indisponivel") +
          (ativa ? " is-escolhida" : "") +
          '" style="background:' + escaparHTML(hex) + '"' +
          ' data-acao="card-cor" data-tipo="' + produto.tipo +
          '" data-id="' + escaparHTML(produto.id) +
          '" data-valor="' + escaparHTML(cor.nome) + '"' +
          ' aria-pressed="' + (ativa ? "true" : "false") + '"' +
          ' aria-label="Cor ' + escaparHTML(cor.nome) +
          (cor.disponivel ? "" : " (indisponível)") + '"' +
          ' title="' + escaparHTML(cor.nome +
            (cor.disponivel ? "" : " (indisponível)")) + '"' +
          (cor.disponivel ? "" : " disabled") + "></button>";
      }).join("") + '<span class="produto-cores__nomes">' +
      escaparHTML(escolhida || produto.cores.map(function (c) {
        return c.nome;
      }).join(", ")) + "</span></div>";
  }
  function tamanhosCardHTML(produto) {
    if (!produto.tamanhos.length) return "";
    var rotulo = "Tamanhos: " + produto.tamanhos.map(function (t) {
      return t.nome + (t.disponivel ? "" : " (indisponível)");
    }).join(", ");
    return '<p class="produto-tamanhos" aria-label="' + escaparHTML(rotulo) +
      '"><span aria-hidden="true">Tamanhos: ' + produto.tamanhos.map(function (t) {
        return t.disponivel ? escaparHTML(t.nome)
          : "<s>" + escaparHTML(t.nome) + "</s>";
      }).join(" \u00b7 ") + "</span></p>";
  }

  function origemHTML(produto) {
    return produto.tipo === "achadinho"
      ? '<span class="selo-origem selo-origem--shopee"><svg class="icon selo-shopee-icone" aria-hidden="true"><use href="#icon-shopee"/></svg>Achadinho Shopee · compra e entrega pela Shopee</span>'
      : '<span class="selo-origem selo-origem--propria">Da nossa loja · pedido no WhatsApp</span>';
  }
  function meuTamanhoHTML(produto) {
    /* Removido a pedido do Edvaldo: sem selo "Tem no seu tamanho". */
    return "";
  }

  function cardProprioHTML(produto, indisponivel, indiceEntrada, variante) {
    return '<article class="produto-card product-card item-entrando' + (indisponivel ? " is-indisponivel" : "") + '"' + estiloEntrada(indiceEntrada) + ' data-product-card data-id="' + escaparHTML(produto.id) + '">' +
      (indisponivel ? '<span class="produto-selo produto-selo--indisponivel">Indisponível</span>' : seloHTML(produto)) +
      '<button type="button" class="produto-visual-button" data-acao="abrir-quickview" data-tipo="proprio" data-id="' +
        escaparHTML(produto.id) + '" aria-label="Espiar ' + escaparHTML(produto.nome) + '">' +
        visualHTML(produto) + "</button>" +
      '<div class="produto-info">' +
        (produto.categoria
          ? '<span class="produto-categoria">' + escaparHTML(produto.categoria) + "</span>" : "") +
        '<button type="button" class="produto-nome-button" data-acao="abrir-quickview" data-tipo="proprio" data-id="' +
          escaparHTML(produto.id) + '" aria-label="Ver detalhes de ' + escaparHTML(produto.nome) + '">' +
          '<h3 class="produto-nome">' + escaparHTML(produto.nome) + "</h3></button>" +
        coresBolinhasHTML(produto) + tamanhosCardHTML(produto) +
        precoHTML(produto) + origemHTML(produto) +
        '<div class="produto-acoes"><button type="button" class="btn-adicionar btn btn-comprar" data-acao="abrir-quickview" data-tipo="proprio"' +
          ' data-id="' + escaparHTML(produto.id) + '"' +
          (!produto.esgotado && !indisponivel
            ? ' aria-label="Adicionar ao carrinho: ' + escaparHTML(produto.nome) +
              ' (escolha cor e tamanho)"' : "") +
          (produto.esgotado || indisponivel ? " disabled" : "") + ">" +
          (indisponivel ? "Indisponível" : produto.esgotado ? "Esgotado"
            : '<svg class="icon btn-adicionar__icon" aria-hidden="true"><use href="#icon-carrinho"/></svg>Adicionar') +
          "</button></div>" +
      "</div></article>";
  }

  function cardAchadinhoHTML(produto, indisponivel, indiceEntrada) {
    var href = produto.url && /^https?:\/\//i.test(produto.url) ? produto.url : "https://shopee.com.br";
    return '<article class="produto-card product-card achadinho-card item-entrando' + (indisponivel ? " is-indisponivel" : "") + '"' + estiloEntrada(indiceEntrada) + ' data-product-card data-id="' +
      escaparHTML(produto.id) + '">' +
      (indisponivel ? '<span class="produto-selo produto-selo--indisponivel">Indisponível</span>' : seloHTML(produto)) +
      '<button type="button" class="produto-visual-button" data-acao="abrir-quickview" data-tipo="achadinho" data-id="' +
        escaparHTML(produto.id) + '" aria-label="Espiar ' + escaparHTML(produto.nome) + '">' +
        visualHTML(produto) + "</button>" +
      '<div class="produto-info">' +
        '<span class="produto-categoria">' +
          escaparHTML(produto.loja || produto.categoria || "Achadinho") + "</span>" +
        '<button type="button" class="produto-nome-button" data-acao="abrir-quickview" data-tipo="achadinho" data-id="' +
          escaparHTML(produto.id) + '" aria-label="Ver detalhes de ' + escaparHTML(produto.nome) + '">' +
          '<h3 class="produto-nome">' + escaparHTML(produto.nome) + "</h3></button>" +
        coresBolinhasHTML(produto) + tamanhosCardHTML(produto) +
        precoHTML(produto) + origemHTML(produto) +
        '<div class="produto-acoes">' + (indisponivel
          ? '<span class="btn-ver-oferta btn btn-achadinho is-disabled" aria-disabled="true">Indisponível</span>'
          : '<a class="btn-ver-oferta btn btn-achadinho" href="' + escaparHTML(href) + '"' +
            ' target="_blank" rel="sponsored noopener noreferrer"' +
            ' data-acao="ver-oferta" data-id="' + escaparHTML(produto.id) + '">' +
            '<svg class="icon btn-shopee-icone" aria-hidden="true"><use href="#icon-shopee-branca"/></svg><span class="btn-shopee-texto">Ver na Shopee</span><span class="btn-shopee-seta" aria-hidden="true">↗</span></a>') + "</div>" +
      "</div></article>";
  }

  /* Lista lateral (pedido do Edvaldo, igual às fotos da AMARO):
     foto pequena à esquerda, nome/preço/parcelas no meio e botão
     Comprar/Adicionar à direita. Vale para painéis de lista
     (vistos recentemente/histórico, favoritos e Ofertas); a
     vitrine principal continua em grade. Achadinho mantém o
     botão para a Shopee e nunca entra na sacola daqui. */
  function listaLateralHTML(produto, indisponivel, indiceEntrada, contexto) {
    var ehAchadinho = produto.tipo === "achadinho";
    var href = produto.url && /^https?:\/\//i.test(produto.url) ? produto.url : "https://shopee.com.br";
    var acao = indisponivel || produto.esgotado
      ? '<span class="lista-lateral__botao is-disabled" aria-disabled="true">' +
        (indisponivel ? "Indisponível" : "Esgotado") + "</span>"
      : ehAchadinho
        ? '<a class="lista-lateral__botao lista-lateral__botao--shopee" href="' +
          escaparHTML(href) + '" target="_blank" ' +
          'rel="sponsored noopener noreferrer" data-acao="ver-oferta" data-id="' +
          escaparHTML(produto.id) + '"><svg class="icon btn-shopee-icone" aria-hidden="true"><use href="#icon-shopee-branca"/></svg><span class="btn-shopee-texto">Ver na Shopee</span><span class="btn-shopee-seta" aria-hidden="true">↗</span></a>'
        : '<button type="button" class="lista-lateral__botao" ' +
          'data-acao="abrir-quickview" data-tipo="proprio" data-id="' +
          escaparHTML(produto.id) + '" aria-label="Adicionar ao carrinho: ' +
          escaparHTML(produto.nome) + ' (escolha cor e tamanho)">' +
          '<svg class="icon" aria-hidden="true"><use href="#icon-carrinho"/></svg>' +
          "Comprar</button>";
    return '<article class="lista-lateral__item item-entrando' +
      (indisponivel ? " is-indisponivel" : "") + '"' +
      estiloEntrada(indiceEntrada) + ' data-product-card data-id="' +
      escaparHTML(produto.id) + '">' +
      '<button type="button" class="lista-lateral__foto" ' +
        'data-acao="abrir-quickview" data-tipo="' + produto.tipo +
        '" data-id="' + escaparHTML(produto.id) +
        '" aria-label="Espiar ' + escaparHTML(produto.nome) + '">' +
        visualHTML(produto) +
        (indisponivel
          ? '<span class="produto-selo produto-selo--indisponivel">Indisponível</span>'
          : seloHTML(produto)) +
      "</button>" +
      '<div class="lista-lateral__info">' +
        '<span class="produto-categoria">' +
          escaparHTML(ehAchadinho
            ? (produto.loja || produto.categoria || "Achadinho")
            : (produto.categoria || "")) + "</span>" +
        '<button type="button" class="produto-nome-button" ' +
          'data-acao="abrir-quickview" data-tipo="' + produto.tipo +
          '" data-id="' + escaparHTML(produto.id) +
          '" aria-label="Ver detalhes de ' + escaparHTML(produto.nome) + '">' +
          '<h3 class="produto-nome">' + escaparHTML(produto.nome) +
          "</h3></button>" +
        coresBolinhasHTML(produto) +
        precoHTML(produto) + origemHTML(produto) +
      "</div>" +
      '<div class="lista-lateral__acao">' + acao +
        (contexto === "favoritos"
          ? '<button type="button" class="lista-lateral__remover" ' +
            'data-acao="remover-favorito-lista" data-tipo="' + produto.tipo +
            '" data-id="' + escaparHTML(produto.id) +
            '">Remover</button>'
          : "") +
      "</div>" +
      "</article>";
  }

  /* --------------------------- Filtro, busca, grade -------------------------- */

  function corresponde(produto) {
    if (estado.somenteFavoritos && !ehFavorito(produto.tipo, produto.id)) return false;
    if (estado.categoria !== "todas" &&
        normalizar(produto.categoria) !== normalizar(estado.categoria)) return false;
    if (estado.busca && pontuarBusca(produto, estado.busca) < 0) return false;
    return true;
  }

  function mensagemVazia(rotulo) {
    if (estado.somenteFavoritos) {
      return "Nenhum favorito por aqui ainda. Abra um produto e toque em Gostei para guardar. ♥";
    }
    if (estado.busca) {
      return 'Nada encontrado para "' + estado.busca + '" em ' + rotulo +
        ". Tente outra palavra ou limpe a busca.";
    }
    return "Nenhum item nesta categoria em " + rotulo + " no momento.";
  }

  var VITRINE_DESTAQUES = ["proprio-01", "proprio-03", "proprio-05", "proprio-02"];
  function renderizarGrades() {
    var trilhoDestaques = document.querySelector("#best-sellers-grid");
    var rolagemDestaques = trilhoDestaques ? trilhoDestaques.scrollLeft : 0;
    var restaurarFoco = capturarFoco(document.querySelector("main"));
    var proprios = produtosProprios.filter(corresponde);
    var achados = achadinhos.filter(corresponde);
    var semFiltro = estado.categoria === "todas" && !estado.busca &&
      !estado.somenteFavoritos;
    if (semFiltro) {
      var vitrine = VITRINE_DESTAQUES.map(function (id) {
        return buscarProduto("proprio", id);
      }).filter(Boolean);
      proprios.slice().sort(function (a, b) {
        return (b.destaque - a.destaque) || a.ordem - b.ordem;
      }).forEach(function (p) {
        if (vitrine.length < 10 && vitrine.indexOf(p) === -1) vitrine.push(p);
      });
      proprios = vitrine.slice(0, 10); /* trilho horizontal: arrasta para o lado */
    }

    el.gradeProdutos.innerHTML = proprios.length
      ? proprios.map(function (p, i) {
          return cardProprioHTML(p, false, i, semFiltro ? "vitrine" : null);
        }).join("")
      : '<p class="sem-resultados">' + escaparHTML(mensagemVazia("nossos produtos")) + "</p>";

    if (el.gradeAchadinhos) {
      el.gradeAchadinhos.innerHTML = achados.length
        ? achados.map(function (p, i) { return cardAchadinhoHTML(p, false, i); }).join("")
        : '<p class="sem-resultados">' + escaparHTML(mensagemVazia("achadinhos")) + "</p>";
    }
    if (trilhoDestaques && rolagemDestaques) {
      trilhoDestaques.scrollLeft = rolagemDestaques;
    }
    ligarPontinhosTrilho(trilhoDestaques,
      { rotulo: "Escolher destaque da loja" });
    restaurarFoco();

    if (el.resultadosInfo) {
      var total = proprios.length + achados.length;
      el.resultadosInfo.textContent = total === 1
        ? "1 produto encontrado"
        : total + " produtos encontrados";
    }
    renderizarResultadosBusca();
  }

  function renderizarFiltros() {
    var opcoes = [{ nome: "Todas", icone: "✨" }].concat(categorias);
    el.filtros.innerHTML = opcoes.map(function (categoria) {
      var valor = categoria.nome === "Todas" ? "todas" : categoria.nome;
      var ativo = normalizar(estado.categoria) === normalizar(valor);
      return '<button type="button" class="filtro-categoria categoria-pill pill' + (ativo ? " ativo" : "") + '"' +
        ' data-acao="filtrar-categoria" data-categoria="' + escaparHTML(valor) + '"' +
        ' aria-pressed="' + (ativo ? "true" : "false") + '">' +
        (categoria.icone
          ? '<span aria-hidden="true">' + escaparHTML(categoria.icone) + "</span> " : "") +
        escaparHTML(categoria.nome) + "</button>";
    }).join("");
  }

  function aplicarCategoria(nome, rolar) {
    estado.categoria = !nome || normalizar(nome) === "todas" ? "todas" : nome;
    // Categoria manda sozinha: limpa busca/favoritos para mostrar
    // literalmente só os itens marcados com aquela categoria.
    estado.busca = "";
    estado.somenteFavoritos = false;
    if (el.camposBusca) el.camposBusca.forEach(function (campo) { campo.value = ""; });
    atualizarContadores();
    renderizarFiltros();
    renderizarGrades();
    atualizarTituloCategoria();
    if (rolar) rolarParaCatalogo();
  }

  // Ao filtrar, o título da seção vira o nome da categoria e aparece o
  // botão "Ver todos"; sem filtro, volta a "Destaques da loja" (sem venda real, nada de "mais vendidos").
  function atualizarTituloCategoria() {
    var filtrando = estado.categoria !== "todas";
    var titulo = $("#best-sellers-title");
    if (titulo) titulo.textContent = filtrando ? estado.categoria : "Destaques da loja";
    ["#loja-propria", "#achadinhos"].forEach(function (seletor) {
      var secao = $(seletor);
      if (secao) secao.classList.toggle("categoria-filtrada", filtrando);
    });
    var aviso = $("#filtro-ativo");
    var texto = $("#filtro-ativo-texto");
    if (aviso) aviso.hidden = !filtrando;
    if (texto && filtrando) {
      texto.textContent = "Mostrando só itens de " + estado.categoria + ".";
    }
    $$(".category-card").forEach(function (cartao) {
      var slug = cartao.getAttribute("data-category-link") || "";
      var ativa = filtrando &&
        normalizar(categoriaPorSlug(slug)) === normalizar(estado.categoria);
      cartao.classList.toggle("is-active", ativa);
      if (ativa) cartao.setAttribute("aria-current", "true");
      else cartao.removeAttribute("aria-current");
    });
  }

  function rolarParaCatalogo() {
    var alvo = primeiro(["#loja-propria", "#catalogo", "#produtos",
      "#nossos-produtos"]) || el.gradeProdutos;
    if (alvo && alvo.scrollIntoView) {
      var semAnimacao = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      alvo.scrollIntoView({
        behavior: semAnimacao ? "auto" : "smooth", block: "start"
      });
    }
  }

  /* -------------------------------- Favoritos ------------------------------- */

  function pintarBotaoFavorito(botao, ativo, animar, nomeProduto) {
    if (!botao) return;
    botao.classList.toggle("ativo", ativo);
    botao.setAttribute("aria-pressed", ativo ? "true" : "false");
    var nomeFav = nomeProduto || "";
    if (!nomeFav) {
      var rotuloAtual = botao.getAttribute("aria-label") || "";
      var corte = rotuloAtual.indexOf(": ");
      if (corte !== -1) nomeFav = rotuloAtual.slice(corte + 2);
    }
    botao.setAttribute("aria-label", nomeFav
      ? (ativo ? "Remover dos favoritos: " : "Favoritar: ") + nomeFav
      : (ativo ? "Remover dos favoritos" : "Adicionar aos favoritos"));
    var glifo = $(".favorite-heart__glyph", botao);
    if (glifo) glifo.textContent = ativo ? "♥" : "♡";
    if (animar && ativo) {
      botao.classList.remove("estourar");
      void botao.offsetWidth; // reinicia a animação
      botao.classList.add("estourar");
      window.setTimeout(function () { botao.classList.remove("estourar"); }, 650);
    }
  }

  function alternarFavorito(tipo, id, botaoClicado) {
    var produto = buscarProduto(tipo, id);
    if (!produto) return;
    var chave = chaveFavorito(tipo, id);
    var ativo;
    if (estado.favoritos[chave]) {
      delete estado.favoritos[chave];
      ativo = false;
      mostrarToast("Removido dos favoritos: " + produto.nome);
    } else {
      estado.favoritos[chave] = true;
      ativo = true;
      mostrarToast("Favoritado ♥ " + produto.nome);
    }
    persistirFavoritos();
    atualizarContadores();
    // Atualiza todos os corações desse produto sem re-renderizar a página:
    // a animaçãozinha aparece e a galeria/rolagem do modal não se perdem.
    $$('[data-acao="favoritar"][data-tipo="' + tipo + '"][data-id="' + id + '"]')
      .forEach(function (botao) {
        pintarBotaoFavorito(botao, ativo, botao === botaoClicado, produto.nome);
      });
    if (botaoClicado && !botaoClicado.hasAttribute("data-acao")) {
      pintarBotaoFavorito(botaoClicado, ativo, true, produto.nome);
    }
    if (estado.somenteFavoritos && !ativo) renderizarGrades();
    if (estado.paginaFavoritos) renderizarPaginaFavoritos();
  }

  /* ------------- Descobrir meu tamanho (molde) -------------
     O molde calcula a partir das medidas digitadas. */
  function tamanhoPorFaixa(valor, faixas) {
    if (!valor || !isFinite(valor)) return null;
    for (var i = 0; i < faixas.length; i++) {
      if (valor <= faixas[i][0]) return faixas[i][1];
    }
    return "GG";
  }
  function sugerirTamanho(medidas) {
    var porAbaixo = tamanhoPorFaixa(medidas.abaixoBusto,
      [[74, "P"], [81, "M"], [88, "G"], [999, "GG"]]);
    var porBusto = tamanhoPorFaixa(medidas.busto,
      [[88, "P"], [95, "M"], [102, "G"], [999, "GG"]]);
    var porCintura = tamanhoPorFaixa(medidas.cintura,
      [[70, "P"], [77, "M"], [84, "G"], [999, "GG"]]);
    var porQuadril = tamanhoPorFaixa(medidas.quadril,
      [[94, "P"], [101, "M"], [108, "G"], [999, "GG"]]);
    var ordem = ["P", "M", "G", "GG"];
    function maior(a, b) {
      if (!a) return b; if (!b) return a;
      return ordem[Math.max(ordem.indexOf(a), ordem.indexOf(b))];
    }
    var sutia = maior(porAbaixo, porBusto);
    var calcinha = maior(porCintura, porQuadril);
    var geral = maior(sutia, calcinha);
    var copa = null;
    if (medidas.busto && medidas.abaixoBusto) {
      var diferenca = medidas.busto - medidas.abaixoBusto;
      copa = diferenca < 12 ? "copa menor (A/B)"
        : diferenca < 18 ? "copa média (B/C)" : "copa maior (C/D)";
    }
    return { geral: geral, sutia: sutia, calcinha: calcinha, copa: copa };
  }

  /* ------- Extras da tela do produto: origem, ficha, conjunto ------- */
  function fichaTecnicaHTML(produto) {
    var ficha = produto.ficha || {};
    var linhas = [
      ["Tipo de peça", produto.tipoPeca],
      ["Tecido", produto.tecido],
      ["Bojo", produto.bojo],
      ["Aro", produto.aro],
      ["Sustentação", produto.sustentacao],
      ["Modelo da calcinha", produto.modeloCalcinha],
      ["Plus size", produto.plusSize ? "Sim" : null],
      ["Composição", textoOuNulo(ficha.composicao)],
      ["Forro", textoOuNulo(ficha.forro)],
      ["Alça", textoOuNulo(ficha.alca)],
      ["Fecho", textoOuNulo(ficha.fecho)],
      ["Altura da cintura", textoOuNulo(ficha.alturaCintura)],
      ["O que vem no kit", textoOuNulo(ficha.conteudoKit) ||
        (produto.kit ? produto.kit.quantidade + " peças" : null)],
      ["Cuidados", textoOuNulo(ficha.cuidados)]
    ].filter(function (linha) { return linha[1]; });
    if (!linhas.length) return "";
    return '<section class="produto-extra ficha-tecnica"><h3>Ficha técnica</h3>' +
      '<dl class="ficha-tecnica__lista">' + linhas.map(function (linha) {
        return "<div><dt>" + escaparHTML(linha[0]) + "</dt><dd>" +
          escaparHTML(linha[1]) + "</dd></div>";
      }).join("") + "</dl></section>";
  }
  function completeConjuntoHTML(produto) {
    if (produto.tipo !== "proprio" || !produto.conjuntoPar) return "";
    var par = buscarProduto("proprio", produto.conjuntoPar);
    if (!par || par.id === produto.id) return "";
    var foto = par.imagem
      ? '<img src="' + escaparHTML(par.imagem) + '" alt="' +
        escaparHTML(par.nome) + '" loading="lazy">'
      : '<span aria-hidden="true">' + escaparHTML(par.emoji) + "</span>";
    var tamanhos = par.tamanhos.length
      ? '<div class="conjunto-opcoes" role="group" aria-label="Tamanho da peça que completa o conjunto">' +
        par.tamanhos.map(function (opcao) {
          var ativa = estado.conjuntoTamanho === opcao.nome;
          return '<button type="button" class="opcao-tamanho' +
            (ativa ? " selecionada" : "") + '" data-acao="conjunto-tamanho" ' +
            'data-valor="' + escaparHTML(opcao.nome) + '" aria-pressed="' +
            ativa + '"' + (opcao.disponivel ? "" : " disabled") + ">" +
            escaparHTML(opcao.nome) + "</button>";
        }).join("") + "</div>"
      : "";
    var cores = par.cores.length
      ? '<div class="conjunto-opcoes" role="group" aria-label="Cor da peça que completa o conjunto">' +
        par.cores.map(function (opcao) {
          var ativa = estado.conjuntoCor === opcao.nome;
          return '<button type="button" class="opcao-cor' +
            (ativa ? " selecionada" : "") + '" data-acao="conjunto-cor" ' +
            'data-valor="' + escaparHTML(opcao.nome) + '" aria-pressed="' +
            ativa + '"' + (opcao.disponivel ? "" : " disabled") + ">" +
            escaparHTML(opcao.nome) + "</button>";
        }).join("") + "</div>"
      : "";
    var total = precoVariacao(produto, estado.modalTamanho, estado.modalCor) +
      precoVariacao(par, estado.conjuntoTamanho, estado.conjuntoCor);
    return '<section class="produto-extra complete-conjunto">' +
      "<h3>Complete o conjunto</h3>" +
      '<div class="complete-conjunto__item">' +
      '<button type="button" class="complete-conjunto__foto" data-fundo-item="' +
        escaparHTML(par.id) + '" data-acao="abrir-modal" ' +
      'data-tipo="proprio" data-id="' + escaparHTML(par.id) + '" ' +
      'aria-label="Ver detalhes de ' + escaparHTML(par.nome) + '">' + foto + "</button>" +
      '<div class="complete-conjunto__info"><strong>' + escaparHTML(par.nome) +
      "</strong><span>" + escaparHTML(estado.conjuntoTamanho || estado.conjuntoCor
        ? formatarPreco(precoVariacao(par, estado.conjuntoTamanho, estado.conjuntoCor))
        : precoTexto(par)) + "</span>" +
      "<small>Escolha o tamanho desta peça separado do de cima.</small>" +
      tamanhos + cores + "</div></div>" +
      '<button type="button" class="button button--primary" data-acao="adicionar-conjunto">' +
      "Adicionar os dois à sacola · " + formatarPreco(total) + "</button></section>";
  }

  /* Produto que responde o medo (item 7): frase + 3 tags honestas
     derivadas dos campos, comparativo com parecidos da categoria. */
  function porqueAmarHTML(produto) {
    var frase = (produto.descricao || "").split(/(?<=[.!?])\s/)[0] || "";
    if (!frase) {
      frase = "Peça de " + (produto.tecido || produto.categoria || "tecido macio") +
        " pensada para o seu conforto.";
    }
    var tags = [];
    [produto.bojo, produto.aro,
     produto.sustentacao ? "Sustentação " + produto.sustentacao.toLowerCase() : null,
     produto.tecido, produto.modeloCalcinha,
     produto.ficha && produto.ficha.alturaCintura,
     produto.plusSize ? "Plus size" : null,
     produto.kit ? "Kit com " + produto.kit.quantidade + " peças" : null,
     produto.tipoPeca, produto.categoria].forEach(function (tag) {
      if (tag && tags.indexOf(tag) === -1 && tags.length < 3) tags.push(tag);
    });
    return '<section class="produto-extra porque-amar">' +
      "<h3>Por que você vai amar</h3><p>" + escaparHTML(frase) + "</p>" +
      '<ul class="tags-honestas">' + tags.map(function (tag) {
        return "<li>" + escaparHTML(tag) + "</li>";
      }).join("") + "</ul></section>";
  }
  function comparativoHTML(produto) {
    var base = produto.tipo === "achadinho" ? achadinhos : produtosProprios;
    var parecidos = base.filter(function (p) {
      return p.id !== produto.id &&
        normalizar(p.categoria) === normalizar(produto.categoria);
    }).sort(function (a, b) {
      var mesmoTipoA = produto.tipoPeca &&
        normalizar(a.tipoPeca || "") === normalizar(produto.tipoPeca) ? 0 : 1;
      var mesmoTipoB = produto.tipoPeca &&
        normalizar(b.tipoPeca || "") === normalizar(produto.tipoPeca) ? 0 : 1;
      return mesmoTipoA - mesmoTipoB || a.ordem - b.ordem;
    }).slice(0, 3);
    if (!parecidos.length) return "";
    var modelos = [produto].concat(parecidos);
    var linhas = [
      ["Bojo", function (p) { return p.bojo || "—"; }],
      ["Aro", function (p) { return p.aro || "—"; }],
      ["Sustentação", function (p) { return p.sustentacao || "—"; }],
      ["Tecido", function (p) { return p.tecido || "—"; }],
      ["Preço", function (p) { return precoTexto(p); }]
    ];
    return '<section class="produto-extra comparativo-modelos">' +
      "<h3>Compare com modelos parecidos</h3>" +
      '<div class="comparativo-wrap"><table class="comparativo-tabela">' +
      "<thead><tr><th scope=\"col\"><span class=\"visually-hidden\">Característica</span></th>" +
      modelos.map(function (p) {
        return '<th scope="col">' + (p.id === produto.id
          ? "<strong>" + escaparHTML(p.nome) + "</strong> (este)"
          : '<button type="button" class="comparativo-link" data-acao="abrir-modal" data-tipo="' +
            p.tipo + '" data-id="' + escaparHTML(p.id) + '">' +
            escaparHTML(p.nome) + "</button>") + "</th>";
      }).join("") + "</tr></thead><tbody>" +
      linhas.map(function (linha) {
        return '<tr><th scope="row">' + linha[0] + "</th>" + modelos.map(function (p) {
          return "<td>" + escaparHTML(linha[1](p)) + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div></section>";
  }
  function trocaEnvioPagamentoHTML(produto) {
    if (produto.tipo === "achadinho") {
      return '<section class="produto-extra troca-envio">' +
        "<h3>Troca, envio e pagamento</h3><p>Compra feita na Shopee: " +
        "pagamento, frete, prazo e troca são definidos pela Shopee/vendedor. " +
        "Benefícios da nossa loja não valem para este item.</p></section>";
    }
    return '<section class="produto-extra troca-envio">' +
      "<h3>Troca, envio e pagamento</h3><ul>" +
      "<li><strong>Troca:</strong> arrependimento em 7 dias na compra online; peça íntima sem uso e com lacre.</li>" +
      "<li><strong>Envio:</strong> prazo e frete dependem do seu CEP.</li>" +
      "<li><strong>Pagamento:</strong> formas informadas pela loja antes de fechar o pedido.</li>" +
      "<li><strong>Embalagem discreta:</strong> sem nome da loja por fora.</li>" +
      "</ul></section>";
  }
  function renderizarExtrasProduto(produto) {
    var caixa = $("[data-produto-extras]", el.modal);
    if (!caixa) return;
    var ehAchadinho = produto.tipo === "achadinho";
    var selos = ehAchadinho
      ? '<p class="produto-origem-aviso">Achadinho da Shopee: a compra, o ' +
        "pagamento, o frete, o prazo e a troca são com a Shopee/vendedor. " +
        "Benefícios da nossa loja (embalagem, Pix, cupom, troca combinada) " +
        "<strong>não valem</strong> para este item.</p>"
      : '<ul class="selos-confianca" aria-label="Benefícios da Loja Própria">' +
        "<li>Da nossa loja · pedido no WhatsApp</li>" +
        "<li>Embalagem discreta <small>(exemplo)</small></li>" +
        "<li>Troca de tamanho combinada <small>(exemplo)</small></li>" +
        "<li>Pix <small>(exemplo)</small></li></ul>";
    caixa.innerHTML =
      porqueAmarHTML(produto) +
      /* Celular (pedido do Edvaldo): sem o bloco de selos/avisos
         ("Tem no seu tamanho", embalagem discreta, troca de tamanho,
         exemplo) na tela do produto. "Compartilhar produto" e
         "Perguntar no WhatsApp", logo abaixo, ficam. PC como estava. */
      '<section class="produto-extra produto-origem">' +
      (ehCelular() ? "" : origemHTML(produto) + meuTamanhoHTML(produto) + selos) +
      '<div class="produto-acoes-extra">' +
      '<button type="button" class="button button--ghost" data-acao="compartilhar-produto">Compartilhar produto</button>' +
      (ehAchadinho ? "" :
        '<a class="button button--ghost" target="_blank" rel="noopener" href="' +
        escaparHTML(linkWhatsApp("Olá! Quero saber mais sobre \"" +
          produto.nome + "\".")) + '">Perguntar no WhatsApp</a>') +
      "</div></section>" +
      trocaEnvioPagamentoHTML(produto) +
      /* Celular (pedido do Edvaldo): sem "Compare modelos"
         dentro do produto. PC como estava. */
      (ehCelular() ? "" : comparativoHTML(produto)) +
      completeConjuntoHTML(produto) +
      fichaTecnicaHTML(produto);
    /* Breadcrumb clicavel: Inicio > Categoria > Produto */
    var breadcrumb = $("[data-breadcrumb]", el.modal);
    if (breadcrumb) {
      breadcrumb.innerHTML =
        '<button type="button" data-acao="breadcrumb-inicio">Início</button>' +
        '<span aria-hidden="true">›</span>' +
        (produto.categoria
          ? '<button type="button" data-acao="breadcrumb-categoria" data-categoria="' +
            escaparHTML(produto.categoria) + '">' +
            escaparHTML(produto.categoria) + "</button>" +
            '<span aria-hidden="true">›</span>'
          : "") +
        '<span aria-current="page">' + escaparHTML(produto.nome) + "</span>";
    }
    /* Avise-me nos tamanhos indisponiveis */
    var avise = $("[data-avise-me]", el.modal);
    if (avise) {
      var indisponiveis = produto.tamanhos.filter(function (o) {
        return !o.disponivel;
      });
      avise.innerHTML = indisponiveis.length && !ehAchadinho
        ? '<p class="avise-me__titulo">Tamanho esgotado? A gente avisa:</p>' +
          indisponiveis.map(function (opcao) {
            return '<a class="chip-pergunta" target="_blank" rel="noopener" href="' +
              escaparHTML(linkWhatsApp("Olá! Me avisa quando o produto \"" +
                produto.nome + "\" voltar no tamanho " + opcao.nome + "?")) +
              '">Avise-me no ' + escaparHTML(opcao.nome) + "</a>";
          }).join(" ")
        : "";
    }
  }

  /* --------------------------- Modal do produto ----------------------------- */

  function opcoesHTML(opcoes, tipoOpcao, selecionada) {
    return opcoes.map(function (opcao) {
      var ativa = selecionada === opcao.nome;
      var amostra = opcao.hex
        ? '<span class="amostra-cor" style="background:' +
          escaparHTML(opcao.hex) + '" aria-hidden="true"></span>' : "";
      return '<button type="button" class="opcao-' + tipoOpcao +
        (ativa ? " selecionada" : "") + '"' +
        ' data-acao="selecionar-' + tipoOpcao + '"' +
        ' data-valor="' + escaparHTML(opcao.nome) + '"' +
        ' aria-pressed="' + (ativa ? "true" : "false") + '"' +
        (opcao.disponivel ? "" : " disabled") + ">" +
        amostra + escaparHTML(opcao.nome) + "</button>";
    }).join("");
  }


  /* --------------------- Galeria da tela do produto --------------------- */
  // Foto grande no topo, arrastar para o lado, pontinhos + contador e
  // passagem automática a cada 4 segundos desde a abertura (o foco
  // inicial no botão voltar NÃO pausa). Pausa só com interação real:
  // arrastar, passar o mouse nos pontinhos ou focar um pontinho;
  // retoma depois. Sem autoplay em reduced-motion.
  var GALERIA_AUTOPLAY_MS = 4000;
  var GALERIA_RETOMA_MS = 5000;
  var galeriaTimer = null;
  var galeriaRetomaTimer = null;
  var galeriaInteragindo = false;

  /* Ajustes ditados conferindo o CELULAR: comportamento novo só até
     820px; no PC fica o comportamento anterior. */
  function ehCelular() {
    return window.innerWidth <= 820 ||
      !!(window.matchMedia &&
        window.matchMedia("(max-width: 820px)").matches);
  }
  function semAnimacao() {
    return !!(window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  /* Pontinhos que esticam (pedido do Edvaldo): mesmo efeito do hero
     em toda fileira que arrasta para o lado. Um pontinho por item
     (clones de loop ficam fora da conta); o ativo estica virando
     pilula e acompanha o arrastar/rolar. Clicar num pontinho leva
     o item dele para o comeco da fileira. Na Shopee, laranja. */
  function ligarPontinhosTrilho(trilho, opcoes) {
    if (!trilho) return;
    opcoes = opcoes || {};
    var itens = Array.prototype.filter.call(trilho.children, function (el) {
      return !el.getAttribute("data-clone");
    });
    var caixa = trilho.nextElementSibling;
    if (!caixa || !caixa.classList.contains("pontinhos-trilho")) {
      caixa = document.createElement("div");
      caixa.className = "pontinhos-trilho";
      caixa.setAttribute("role", "group");
      caixa.setAttribute("aria-label", opcoes.rotulo || "Escolher item");
      trilho.parentNode.insertBefore(caixa, trilho.nextSibling);
    }
    caixa.classList.toggle("pontinhos-trilho--shopee", !!opcoes.shopee);
    if (itens.length < 2 ||
        trilho.scrollWidth <= trilho.clientWidth + 4) {
      caixa.innerHTML = "";
      caixa.hidden = true;
      return;
    }
    caixa.hidden = false;
    if (caixa.children.length !== itens.length) {
      caixa.innerHTML = itens.map(function (_, i) {
        return '<button type="button" class="pontinhos-trilho__ponto" ' +
          'data-pontinho="' + i + '" aria-label="Ir para o item ' +
          (i + 1) + " de " + itens.length + '"></button>';
      }).join("");
    }
    function ativo() {
      var meio = trilho.scrollLeft + trilho.clientWidth / 2;
      var melhor = 0, menorDist = Infinity;
      itens.forEach(function (item, i) {
        var centro = item.offsetLeft + item.offsetWidth / 2;
        /* Loop com clones: a mesma posicao se repete a cada conjunto;
           vale a copia mais perto do centro visivel. */
        if (opcoes.larguraConjunto) {
          var volta = opcoes.larguraConjunto();
          if (volta > 0) {
            while (centro - volta > meio) centro -= volta;
            while (centro + volta < meio) centro += volta;
          }
        }
        var dist = Math.abs(centro - meio);
        if (dist < menorDist) { menorDist = dist; melhor = i; }
      });
      return melhor;
    }
    function pintar() {
      var atual = ativo();
      Array.prototype.forEach.call(caixa.children, function (ponto, i) {
        ponto.classList.toggle("is-active", i === atual);
        if (i === atual) ponto.setAttribute("aria-current", "true");
        else ponto.removeAttribute("aria-current");
      });
    }
    if (!trilho.getAttribute("data-pontinhos-ligado")) {
      trilho.setAttribute("data-pontinhos-ligado", "1");
      var aguardando = false;
      trilho.addEventListener("scroll", function () {
        if (aguardando) return;
        aguardando = true;
        window.requestAnimationFrame(function () {
          aguardando = false;
          var c = trilho.nextElementSibling;
          if (c && c.classList.contains("pontinhos-trilho") &&
              trilho._pintarPontinhos) trilho._pintarPontinhos();
        });
      }, { passive: true });
      caixa.addEventListener("click", function (ev) {
        var ponto = ev.target.closest ?
          ev.target.closest("[data-pontinho]") : null;
        if (!ponto || !trilho._irPontinho) return;
        trilho._irPontinho(Number(ponto.getAttribute("data-pontinho")));
      });
    }
    trilho._pintarPontinhos = pintar;
    trilho._irPontinho = function (i) {
      var item = itens[i];
      if (!item) return;
      var destino = item.offsetLeft -
        Math.max(0, (trilho.clientWidth - item.offsetWidth) / 2);
      if (opcoes.larguraConjunto) {
        var volta = opcoes.larguraConjunto();
        if (volta > 0) {
          while (destino < trilho.scrollLeft - volta / 2) destino += volta;
          while (destino > trilho.scrollLeft + volta / 2) destino -= volta;
        }
      }
      trilho.scrollTo({ left: destino,
        behavior: semAnimacao() ? "auto" : "smooth" });
    };
    pintar();
  }
  function totalFotos() {
    return estado.modalProduto ? estado.modalProduto.imagens.length : 0;
  }
  function pararGaleria() {
    if (galeriaTimer) { window.clearInterval(galeriaTimer); galeriaTimer = null; }
    if (galeriaRetomaTimer) {
      window.clearTimeout(galeriaRetomaTimer); galeriaRetomaTimer = null;
    }
  }
  function iniciarGaleria() {
    /* Sem autoplay (comparativo item 10): a foto so muda com o dedo,
       os pontinhos ou as setas do teclado. */
    pararGaleria();
  }
  function pausarGaleriaEretomar() {
    pararGaleria();
    galeriaRetomaTimer = window.setTimeout(iniciarGaleria, GALERIA_RETOMA_MS);
  }
  /* Loop circular contínuo (mesma lógica do hero): o trilho tem clone
     da última foto antes da primeira e clone da primeira depois da
     última. Arrastar além da ponta desliza para o clone (mesma imagem)
     e só então reposiciona sem transição — sem salto, sem recarregar. */
  var galeriaVisual = 1; // posição no trilho (1..total; 0/total+1 = clone)
  var galeriaNormalizaTimer = null;
  /* Cliques/teclas rapidos (Edvaldo): fila de passos, um por
     transicao. Sem isso, apertar avancar varias vezes no clone
     fazia o trilho voltar pelo caminho longo/errado. */
  var galeriaFila = 0, galeriaAnimando = false, galeriaFilaTimer = null;
  var galeriaDaFila = false;
  function cancelarFilaGaleria() {
    galeriaFila = 0; galeriaAnimando = false;
    if (galeriaFilaTimer) { window.clearTimeout(galeriaFilaTimer); galeriaFilaTimer = null; }
  }
  function executarFilaGaleria() {
    if (galeriaAnimando || !galeriaFila) return;
    var passo = galeriaFila > 0 ? 1 : -1;
    galeriaFila -= passo;
    galeriaAnimando = true;
    galeriaDaFila = true;
    irParaFoto(estado.galeriaIndice + passo, true);
    galeriaDaFila = false;
    galeriaFilaTimer = window.setTimeout(function () {
      galeriaAnimando = false; galeriaFilaTimer = null;
      normalizarGaleria(); executarFilaGaleria();
    }, semAnimacao() ? 0 : 470);
  }
  function passoGaleria(delta) {
    var total = totalFotos();
    if (total < 2) return;
    galeriaFila += delta;
    if (galeriaFila > total) galeriaFila = total;
    if (galeriaFila < -total) galeriaFila = -total;
    executarFilaGaleria();
  }
  function posicionarGaleria(animar, deltaPx) {
    var trilho = $("#product-gallery-track", el.modal);
    if (!trilho) return;
    trilho.style.transition = animar && !semAnimacao()
      ? "transform .45s cubic-bezier(.22,.8,.28,1)" : "none";
    trilho.style.transform = "translateX(calc(" +
      (-galeriaVisual * 100) + "% + " + (deltaPx || 0) + "px))";
  }
  function normalizarGaleria() {
    var total = totalFotos();
    if (total < 2) { galeriaVisual = total ? 1 : 0; return; }
    if (galeriaVisual === 0) galeriaVisual = total;
    else if (galeriaVisual === total + 1) galeriaVisual = 1;
    else return;
    posicionarGaleria(false);
  }
  function irParaFoto(indice, animar, deltaPx) {
    var total = totalFotos();
    if (!total) {
      var contadorVazio = $("#product-gallery-counter", el.modal);
      if (contadorVazio) contadorVazio.hidden = true;
      return;
    }
    if (deltaPx) { posicionarGaleria(false, deltaPx); return; }
    if (!galeriaDaFila) cancelarFilaGaleria();
    window.clearTimeout(galeriaNormalizaTimer);
    normalizarGaleria();
    var destino = ((indice % total) + total) % total;
    if (ehCelular() && total > 1 && indice === estado.galeriaIndice + 1 &&
        destino === 0) {
      galeriaVisual = total + 1; // desliza para o clone da primeira
    } else if (ehCelular() && total > 1 &&
        indice === estado.galeriaIndice - 1 && destino === total - 1) {
      galeriaVisual = 0; // desliza para o clone da última
    } else {
      galeriaVisual = total > 1 ? destino + 1 : 0;
    }
    estado.galeriaIndice = destino;
    posicionarGaleria(animar);
    if (galeriaVisual === 0 || galeriaVisual === total + 1) {
      galeriaNormalizaTimer = window.setTimeout(normalizarGaleria,
        animar && !semAnimacao() ? 470 : 0);
    }
    var contador = $("#product-gallery-counter", el.modal);
    if (contador) {
      contador.hidden = total < 2;
      contador.textContent = (estado.galeriaIndice + 1) + "/" + total;
    }
    $$("#product-gallery-dots .product-gallery__dot", el.modal)
      .forEach(function (ponto, i) {
        ponto.classList.toggle("is-active", i === estado.galeriaIndice);
        ponto.setAttribute("aria-current",
          i === estado.galeriaIndice ? "true" : "false");
      });
  }
  function montarGaleria(produto) {
    var trilho = $("#product-gallery-track", el.modal);
    var pontos = $("#product-gallery-dots", el.modal);
    if (!trilho) return;
    var chave = produto.tipo + ":" + produto.id;
    if (trilho.getAttribute("data-produto") === chave) {
      irParaFoto(estado.galeriaIndice, false);
      return; // mesma foto: não reconstrói (troca de tamanho/cor/qtd)
    }
    trilho.setAttribute("data-produto", chave);
    galeriaInteragindo = false;
    if (produto.imagens.length) {
      var fotosTrilho = produto.imagens.length > 1
        ? [produto.imagens[produto.imagens.length - 1]]
            .concat(produto.imagens, [produto.imagens[0]])
        : produto.imagens;
      trilho.innerHTML = fotosTrilho.map(function (foto, i) {
        var estilo = "";
        if (foto.posicao) estilo += "object-position:" + escaparHTML(foto.posicao) + ";";
        if (foto.zoom && foto.zoom !== 1) {
          estilo += "transform:scale(" + foto.zoom + ");";
        }
        return '<div class="product-gallery__slide" data-fundo-item="' +
          escaparHTML(produto.id) + '">' +
          '<img src="' + escaparHTML(foto.src) + '" alt="' +
          escaparHTML(foto.alt || produto.nome) + '"' +
          ' width="800" height="800" decoding="async"' +
          (i === 0 ? "" : ' loading="lazy"') +
          (estilo ? ' style="' + estilo + '"' : "") + "></div>";
      }).join("");
    } else {
      // Sem foto cadastrada: área limpa, sem placeholder colorido/emoji.
      trilho.innerHTML = '<div class="product-gallery__slide product-gallery__slide--empty">' +
        '<span class="produto-sem-foto" aria-hidden="true">' +
        '<svg class="icon" aria-hidden="true"><use href="#icon-flor"/></svg>' +
        "<span>Foto em breve</span></span></div>";
    }
    if (pontos) {
      pontos.innerHTML = produto.imagens.length > 1
        ? produto.imagens.map(function (_, i) {
            return '<button type="button" class="product-gallery__dot" ' +
              'data-acao="galeria-foto" data-indice="' + i + '" ' +
              'aria-label="Ver foto ' + (i + 1) + ' de ' +
              produto.imagens.length + '"></button>';
          }).join("")
        : "";
    }
    estado.galeriaIndice = 0;
    galeriaVisual = produto.imagens.length > 1 ? 1 : 0;
    irParaFoto(0, false);
  }
  // Arrastar a foto para o lado (dedo ou mouse); vertical rola a tela.
  function ligarGaleria() {
    var viewport = $("#product-gallery-viewport", el.modal);
    if (!viewport || viewport.getAttribute("data-ligado")) return;
    viewport.setAttribute("data-ligado", "1");
    var arrastando = false, moveu = false, ponteiroId = null;
    var inicioX = 0, inicioY = 0, deltaX = 0;
    viewport.addEventListener("pointerdown", function (ev) {
      if (totalFotos() < 2) return;
      arrastando = true; moveu = false; ponteiroId = ev.pointerId;
      inicioX = ev.clientX; inicioY = ev.clientY; deltaX = 0;
      galeriaInteragindo = true;
      pararGaleria();
    });
    viewport.addEventListener("pointermove", function (ev) {
      if (!arrastando || ev.pointerId !== ponteiroId) return;
      deltaX = ev.clientX - inicioX;
      if (!moveu && Math.abs(deltaX) > 8 &&
          Math.abs(deltaX) > Math.abs(ev.clientY - inicioY)) {
        moveu = true;
        if (viewport.setPointerCapture) {
          try { viewport.setPointerCapture(ponteiroId); } catch (e) {}
        }
      }
      if (moveu) irParaFoto(estado.galeriaIndice, false, deltaX);
    });
    function soltar(ev) {
      if (!arrastando || (ev && ev.pointerId !== ponteiroId)) return;
      arrastando = false; galeriaInteragindo = false;
      if (moveu) {
        var limite = Math.max(40, viewport.clientWidth * 0.18);
        if (deltaX <= -limite) passoGaleria(1);
        else if (deltaX >= limite) passoGaleria(-1);
        else irParaFoto(estado.galeriaIndice, true);
      }
      pausarGaleriaEretomar();
    }
    viewport.addEventListener("pointerup", soltar);
    viewport.addEventListener("pointercancel", function (ev) {
      /* Cancelamento nao troca a foto: volta para a atual. */
      if (!arrastando || (ev && ev.pointerId !== ponteiroId)) return;
      arrastando = false; galeriaInteragindo = false;
      if (moveu) irParaFoto(estado.galeriaIndice, true);
      pausarGaleriaEretomar();
    });
    viewport.addEventListener("dragstart", function (ev) {
      ev.preventDefault();
    });
    viewport.addEventListener("click", function (ev) {
      if (moveu) return; /* arrastou: era troca de foto, nao zoom */
      if (ev.target.closest("button")) return;
      abrirZoomFoto();
    });
    var galeria = viewport.closest(".product-gallery") || viewport;
    function ehPontinho(alvo) {
      return !!(alvo && alvo.closest &&
        alvo.closest("#product-gallery-dots .product-gallery__dot"));
    }
    /* Foco só pausa se for num pontinho (voltar/fechar ficam dentro da
       galeria e recebem o foco inicial sem travar o autoplay). */
    galeria.addEventListener("focusin", function (ev) {
      if (!ehPontinho(ev.target)) return;
      galeriaInteragindo = true; pararGaleria();
    });
    galeria.addEventListener("focusout", function (ev) {
      if (ehPontinho(ev.target) && !ehPontinho(ev.relatedTarget) &&
          estado.modalProduto) {
        galeriaInteragindo = false; pausarGaleriaEretomar();
      }
    });
    /* No PC, passar o mouse nos pontinhos pausa; tirar retoma.
       Passar o mouse na foto não pausa. */
    var pontinhos = $("#product-gallery-dots", el.modal);
    if (pontinhos) {
      pontinhos.addEventListener("pointerenter", function (ev) {
        if (ev.pointerType === "mouse" && !arrastando) {
          galeriaInteragindo = true; pararGaleria();
        }
      });
      pontinhos.addEventListener("pointerleave", function (ev) {
        if (ev.pointerType === "mouse" && !arrastando) {
          galeriaInteragindo = false; pausarGaleriaEretomar();
        }
      });
    }

  document.addEventListener("visibilitychange", function () {
      if (document.hidden) pararGaleria();
      else if (estado.modalProduto) iniciarGaleria();
    });
  }

  /* Foto em tela cheia (sem botao "ampliar"): clicar na foto abre
     direto, foto inteira sem recorte, arrastar entre fotos em loop
     infinito, bolinha que estica e X bem visivel (vermelho; laranja
     elegante so em item Shopee). Fechar volta uma vez so para a
     tela anterior (produto/quick view continuam abertos atras). */
  /* Alvo do swipe da foto cheia: posicao inicial no trilho (com
     clones), deslocamento do dedo e largura da tela -> posicao
     final. Arrastar alem do limite troca uma foto mesmo sem passar
     da metade; arrastar longe anda o tanto que o dedo andou. */
  function alvoSwipeZoom(posInicio, deltaX, largura, totalPosicoes) {
    if (!largura) return posInicio;
    var limite = Math.max(36, largura * 0.12);
    var pos = Math.round(posInicio - deltaX / largura);
    if (deltaX <= -limite) pos = Math.max(pos, posInicio + 1);
    else if (deltaX >= limite) pos = Math.min(pos, posInicio - 1);
    else pos = posInicio;
    return Math.max(0, Math.min(totalPosicoes - 1, pos));
  }
  var zoomFotoEstado = { produto: null, indice: 0 };
  function abrirZoomFoto(produto, indice) {
    produto = produto || estado.modalProduto;
    if (!produto || !produto.imagens.length) return;
    if (indice == null) {
      indice = produto === estado.quickProduto
        ? estado.quickFoto : estado.galeriaIndice;
    }
    zoomFotoEstado.produto = produto;
    zoomFotoEstado.indice = Math.max(0,
      Math.min(produto.imagens.length - 1, indice || 0));
    var zoom = $("#zoom-foto");
    if (!zoom) {
      zoom = criarElemento("div", "zoom-foto", "zoom-foto");
      zoom.setAttribute("role", "dialog");
      zoom.setAttribute("aria-modal", "true");
      zoom.setAttribute("aria-label", "Foto do produto em tela cheia");
      document.body.appendChild(zoom);
    }
    zoom.classList.toggle("zoom-foto--shopee", produto.tipo === "achadinho");
    var fotos = produto.imagens;
    var trilhoFotos = fotos.length > 1
      ? [fotos[fotos.length - 1]].concat(fotos, [fotos[0]]) : fotos;
    zoom.innerHTML =
      '<button type="button" class="zoom-foto__fechar" data-acao="fechar-zoom" aria-label="Voltar">✕</button>' +
      '<div class="zoom-foto__trilho" data-zoom-trilho>' +
      trilhoFotos.map(function (foto) {
        return '<div class="zoom-foto__slide" data-fundo-item="' +
          escaparHTML(produto.id) + '"><img class="zoom-foto__img" src="' +
          escaparHTML(foto.src) + '" alt="' +
          escaparHTML(foto.alt || produto.nome) +
          '" draggable="false" decoding="async"></div>';
      }).join("") + "</div>" +
      (fotos.length > 1
        ? '<div class="zoom-foto__pontos" data-zoom-pontos role="group" aria-label="Escolher foto">' +
          fotos.map(function (_, i) {
            return '<button type="button" class="pontinhos-trilho__ponto" data-zoom-foto="' +
              i + '" aria-label="Ver foto ' + (i + 1) + " de " +
              fotos.length + '"></button>';
          }).join("") + "</div>"
        : "") +
      '<span class="zoom-foto__contador" data-zoom-contador></span>';
    var trilho = $("[data-zoom-trilho]", zoom);
    function posicaoDe(i) { return fotos.length > 1 ? i + 1 : 0; }
    function pintar() {
      var atual = zoomFotoEstado.indice;
      $$("[data-zoom-pontos] .pontinhos-trilho__ponto", zoom)
        .forEach(function (ponto, i) {
          ponto.classList.toggle("is-active", i === atual);
          if (i === atual) ponto.setAttribute("aria-current", "true");
          else ponto.removeAttribute("aria-current");
        });
      var contador = $("[data-zoom-contador]", zoom);
      if (contador) contador.textContent = (atual + 1) + "/" + fotos.length;
    }
    /* Foto cheia fluida (Edvaldo 01:40): nada de rolagem do
       navegador no gesto. Antes o trilho rolava (scrollLeft) com
       scroll-snap obrigatorio: ao soltar, o snap reativava e
       puxava a foto de volta pro lado oposto antes de ir pro alvo,
       e a zona morta de 6px dava um salto inicial. Agora o trilho
       anda por transform: segue o dedo/mouse 1:1 desde o primeiro
       pixel e, ao soltar, desliza suave ate a foto alvo (loop
       pelos clones das pontas, troca instantanea no clone). */
    var posAtual = posicaoDe(zoomFotoEstado.indice);
    var timerClone = null;
    function larguraZoom() {
      return trilho.clientWidth || zoom.clientWidth || window.innerWidth;
    }
    function aplicarPx(px, animar) {
      trilho.style.transition = animar && !semAnimacao()
        ? "transform .34s cubic-bezier(.22,.61,.36,1)" : "none";
      trilho.style.transform = "translate3d(" + px + "px,0,0)";
    }
    function indiceDePos(pos) {
      if (fotos.length < 2) return 0;
      if (pos <= 0) return fotos.length - 1;
      if (pos >= fotos.length + 1) return 0;
      return pos - 1;
    }
    function corrigirClone() {
      if (fotos.length < 2) return;
      if (posAtual === 0) posAtual = fotos.length;
      else if (posAtual === fotos.length + 1) posAtual = 1;
      else return;
      aplicarPx(-posAtual * larguraZoom(), false);
    }
    function irPos(pos, animar) {
      posAtual = pos;
      zoomFotoEstado.indice = indiceDePos(pos);
      pintar();
      aplicarPx(-pos * larguraZoom(), animar);
      window.clearTimeout(timerClone);
      if (animar && !semAnimacao()) {
        timerClone = window.setTimeout(corrigirClone, 360);
      } else {
        corrigirClone();
      }
    }
    zoom._irFoto = function (i) {
      var alvo = ((i % fotos.length) + fotos.length) % fotos.length;
      irPos(posicaoDe(alvo), true);
    };
    $$("[data-zoom-foto]", zoom).forEach(function (ponto) {
      ponto.addEventListener("click", function () {
        zoom._irFoto(Number(ponto.getAttribute("data-zoom-foto")));
      });
    });
    trilho.addEventListener("dragstart", function (ev) {
      ev.preventDefault();
    });
    if (fotos.length > 1) {
      var arrastando = false, ponteiroId = null;
      var inicioX = 0, inicioPx = 0, deltaX = 0;
      var ultimoX = 0, ultimoT = 0, velocidade = 0, rafPendente = false;
      function pxAtual() {
        var m = window.getComputedStyle(trilho).transform;
        if (m && m !== "none") {
          var partes = m.match(/matrix\(([^)]+)\)/);
          if (partes) return parseFloat(partes[1].split(",")[4]) || 0;
        }
        return -posAtual * larguraZoom();
      }
      trilho.addEventListener("pointerdown", function (ev) {
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        /* Segurar no meio da animacao: congela onde esta, sem salto. */
        window.clearTimeout(timerClone);
        inicioPx = pxAtual();
        aplicarPx(inicioPx, false);
        arrastando = true;
        ponteiroId = ev.pointerId;
        inicioX = ultimoX = ev.clientX;
        ultimoT = ev.timeStamp; velocidade = 0; deltaX = 0;
        trilho.classList.add("is-arrastando");
        if (trilho.setPointerCapture) {
          try { trilho.setPointerCapture(ponteiroId); } catch (e) {}
        }
      });
      trilho.addEventListener("pointermove", function (ev) {
        if (!arrastando || ev.pointerId !== ponteiroId) return;
        if (ev.cancelable) ev.preventDefault();
        deltaX = ev.clientX - inicioX;
        var dt = ev.timeStamp - ultimoT;
        if (dt > 0) {
          velocidade = 0.7 * velocidade +
            0.3 * ((ev.clientX - ultimoX) / dt);
        }
        ultimoX = ev.clientX; ultimoT = ev.timeStamp;
        if (!rafPendente) {
          rafPendente = true;
          window.requestAnimationFrame(function () {
            rafPendente = false;
            if (!arrastando) return;
            /* 1:1 com o dedo, sem zona morta nem salto. */
            var px = inicioPx + deltaX;
            aplicarPx(px, false);
            var pos = Math.round(-px / larguraZoom());
            var idx = indiceDePos(pos);
            if (idx !== zoomFotoEstado.indice) {
              zoomFotoEstado.indice = idx; pintar();
            }
          });
        }
      }, { passive: false });
      function soltar(ev, cancelado) {
        if (!arrastando || (ev && ev.pointerId !== ponteiroId)) return;
        arrastando = false;
        trilho.classList.remove("is-arrastando");
        var largura = larguraZoom();
        var posInicio = Math.round(-inicioPx / largura);
        var pos;
        if (cancelado) {
          pos = posInicio;
        } else if (Math.abs(velocidade) > 0.35 && Math.abs(deltaX) > 12) {
          /* Empurraozinho rapido: troca uma foto na direcao dele. */
          pos = posInicio + (velocidade < 0 ? 1 : -1);
          pos = Math.max(0, Math.min(fotos.length + 1, pos));
        } else {
          pos = alvoSwipeZoom(posInicio, deltaX, largura,
            fotos.length + 2);
        }
        irPos(pos, true);
        deltaX = 0; velocidade = 0;
      }
      trilho.addEventListener("pointerup", function (ev) {
        soltar(ev, false);
      });
      trilho.addEventListener("pointercancel", function (ev) {
        soltar(ev, true);
      });
      window.addEventListener("resize", function () {
        if (trilho.isConnected && !arrastando) {
          aplicarPx(-posAtual * larguraZoom(), false);
        }
      });
    }
    zoom.hidden = false;
    abrirPainelVisual(zoom, $(".zoom-foto__fechar", zoom));
    aplicarPx(-posAtual * larguraZoom(), false);
    pintar();
    window.requestAnimationFrame(function () {
      aplicarPx(-posAtual * larguraZoom(), false); pintar();
    });
    pararGaleria();
  }
  function fecharZoomFoto() {
    var zoom = $("#zoom-foto");
    if (zoom) fecharPainelVisual(zoom);
    if (estado.modalProduto) pausarGaleriaEretomar();
  }

  // Preenche a tela do produto (#product-modal) campo a campo.
  function renderizarModalEstruturado() {
    var produto = estado.modalProduto;
    var m = el.modal;
    function campo(seletor) { return $(seletor, m); }
    var ehAchadinho = produto.tipo === "achadinho";
    if (m) m.classList.toggle("product-modal--shopee", ehAchadinho);

    montarGaleria(produto);
    ligarGaleria();

    var selo = campo("#product-modal-badge");
    if (selo) {
      var textoSelo = produto.esgotado ? "Esgotado" : (produto.selo || "");
      selo.textContent = textoSelo;
      selo.hidden = !textoSelo;
    }
    var favorito = campo(".product-modal__favorite");
    if (favorito) {
      favorito.setAttribute("data-acao", "favoritar");
      favorito.setAttribute("data-tipo", produto.tipo);
      favorito.setAttribute("data-id", produto.id);
      pintarBotaoFavorito(favorito, ehFavorito(produto.tipo, produto.id), false,
        produto.nome);
    }
    var categoria = campo("#product-modal-category");
    if (categoria) {
      categoria.textContent = (ehAchadinho ? "Achadinhos da Shopee · " : "") +
        produto.categoria;
    }
    var titulo = campo("#product-modal-title");
    if (titulo) titulo.textContent = produto.nome;

    var precoAntigo = campo("#product-modal-old-price");
    var temAntigo = produto.precoAntigo && produto.precoAntigo > produto.preco;
    if (precoAntigo) {
      precoAntigo.hidden = !temAntigo;
      if (temAntigo) precoAntigo.textContent = formatarPreco(produto.precoAntigo);
    }
    var desconto = campo("#product-modal-discount");
    if (desconto) {
      var pct = temAntigo
        ? Math.round((1 - produto.preco / produto.precoAntigo) * 100) : 0;
      desconto.hidden = pct <= 0;
      if (pct > 0) desconto.textContent = "-" + pct + "%";
    }
    var precoAtual = precoVariacao(produto, estado.modalTamanho, estado.modalCor);
    var preco = campo("#product-modal-price");
    var variacaoEscolhida = !!(estado.modalTamanho || estado.modalCor) ||
      !temVariacaoPreco(produto);
    if (preco) {
      /* Valor final; exato da variacao ao escolher tamanho/cor. */
      preco.textContent = variacaoEscolhida
        ? formatarPreco(precoAtual) : precoTexto(produto);
    }
    var precoExtra = campo("#product-modal-preco-extra");
    if (precoExtra) {
      var partesExtra = [];
      if (!variacaoEscolhida) {
        partesExtra.push("Escolha tamanho/cor para ver o preço exato desta variação.");
      }
      if (produto.kit) partesExtra.push(kitTexto(produto, precoAtual) + ".");
      partesExtra.push(ehAchadinho
        ? "Preço de referência: confirme o valor final no anúncio da Shopee."
        : pixParcelasTexto(precoAtual) + ".");
      precoExtra.textContent = partesExtra.join(" ");
    }
    /* "Descobrir meu tamanho" ao lado dos tamanhos, celular e PC,
       abrindo o molde compacto sobre a tela. */
    var miniTamanho = $(".descobrir-tamanho-mini", m);
    if (miniTamanho) miniTamanho.hidden = false;
    var regraCaimento = $("[data-regra-caimento]", m);
    if (regraCaimento) {
      /* Celular: parágrafo "Entre dois tamanhos?..." fora da tela do
         produto da loja (era texto demais, cortando na borda). */
      var semParagrafo = ehCelular() && !ehAchadinho;
      regraCaimento.hidden = semParagrafo;
      regraCaimento.textContent = semParagrafo ? "" : ehAchadinho
        ? "Confira as medidas do anúncio na Shopee antes de comprar."
        : "Entre dois tamanhos? Como orientação de exemplo, prefira o maior para conforto — na dúvida, confirme no WhatsApp.";
    }
    var descricao = campo("#product-modal-description");
    if (descricao) {
      descricao.textContent = produto.descricao + (produto.kit
        ? " " + kitTexto(produto, precoAtual) + "."
        : "");
    }
    var frete = campo("#product-modal-shipping");
    if (frete) {
      frete.textContent = ehAchadinho
        ? "Frete e entrega definidos pela Shopee"
        : "Frete grátis acima de " + formatarPreco(META_FRETE_GRATIS) +
          " (exemplo — confirmar)";
    }
    var garantia = campo("#product-modal-assurance");
    if (garantia) {
      garantia.textContent = ehAchadinho
        ? "Benefícios da nossa loja não valem neste item"
        : "Troca, envio e embalagem discreta";
    }
    var disponibilidade = campo("#product-modal-disponibilidade");
    if (disponibilidade) {
      disponibilidade.textContent = produto.esgotado
        ? "Disponibilidade: esgotado no momento"
        : ehAchadinho
          ? "Disponibilidade definida pela Shopee/vendedor no anúncio"
          : "Disponibilidade: a loja confirma cor e tamanho no WhatsApp (exemplo — confirmar)";
    }

    var grupoCores = campo("#product-modal-colors");
    if (grupoCores) {
      grupoCores.hidden = !produto.cores.length;
      var opcoesCores = $("[data-color-options]", grupoCores);
      if (opcoesCores) {
        opcoesCores.innerHTML = opcoesHTML(produto.cores, "cor", estado.modalCor);
      }
    }
    var grupoTamanhos = campo("#product-modal-sizes");
    var opcoesTamanhos = campo("[data-size-options]");
    if (grupoTamanhos) grupoTamanhos.hidden = !produto.tamanhos.length;
    if (opcoesTamanhos) {
      opcoesTamanhos.innerHTML =
        opcoesHTML(produto.tamanhos, "tamanho", estado.modalTamanho);
    }
    var linhaQuantidade = campo("#product-modal-quantity-row");
    if (linhaQuantidade) linhaQuantidade.hidden = ehAchadinho;
    var blocoCep = campo("[data-frete-cep]");
    if (blocoCep) blocoCep.hidden = ehAchadinho;
    var variacoes = campo("#product-modal-variations");
    if (variacoes) {
      variacoes.hidden = ehAchadinho && !produto.cores.length &&
        !produto.tamanhos.length;
    }
    var notaVariacao = campo("#product-modal-variation-note");
    if (notaVariacao) {
      notaVariacao.hidden = !ehAchadinho;
      if (ehAchadinho) {
        notaVariacao.textContent =
          "Cor, tamanho e quantidade você escolhe direto no anúncio da Shopee.";
      }
    }
    var quantidade = campo("#product-modal-quantity");
    if (quantidade) quantidade.textContent = String(estado.modalQuantidade);
    var btnDiminuirQtd = campo('[data-action="decrease-modal-quantity"]');
    var btnAumentarQtd = campo('[data-action="increase-modal-quantity"]');
    if (btnDiminuirQtd) btnDiminuirQtd.disabled = estado.modalQuantidade <= 1;
    if (btnAumentarQtd) {
      btnAumentarQtd.disabled = estado.modalQuantidade >= QUANTIDADE_MAXIMA;
    }
    var total = campo("#product-modal-total");
    if (total) total.textContent = formatarPreco(precoAtual * estado.modalQuantidade);

    var erro = $("[data-modal-erro]", m);
    if (erro) erro.hidden = true;

    // Próprio: adicionar ao pedido. Achadinho: ver na Shopee (nunca carrinho).
    var acoes = $(".product-modal__actions", m);
    if (acoes) acoes.hidden = ehAchadinho;
    var linkShopee = campo("#product-modal-shopee-link");
    if (linkShopee) {
      linkShopee.hidden = !ehAchadinho;
      if (ehAchadinho) {
        linkShopee.href = produto.url && /^https?:\/\//i.test(produto.url)
          ? produto.url : "https://shopee.com.br";
      }
    }
    var notaShopee = campo("#product-modal-shopee-note");
    if (notaShopee) notaShopee.hidden = !ehAchadinho;
    renderizarExtrasProduto(produto);
  }

  function renderizarModal() {
    var restaurarFocoModal = capturarFoco(el.modal);
    renderizarModalInterno();
    restaurarFocoModal();
  }
  function renderizarModalInterno() {
    var produto = estado.modalProduto;
    if (!produto) return;
    if (el.modalEstruturado) { renderizarModalEstruturado(); return; }
    var total = produto.preco * estado.modalQuantidade;
    el.modal.innerHTML =
      '<div class="modal-produto-caixa modal-caixa">' +
        '<button type="button" class="btn-fechar-modal modal-fechar botao-fechar" data-acao="fechar-modal" data-action="close-product-modal" ' +
          'aria-label="Fechar">✕</button>' +
        visualHTML(produto, "modal-visual modal-imagem") +
        '<div class="modal-info modal-detalhes">' +
          (produto.categoria
            ? '<span class="produto-categoria">' + escaparHTML(produto.categoria) + "</span>" : "") +
          '<h3 class="produto-nome">' + escaparHTML(produto.nome) + "</h3>" +
          precoHTML(produto) +
          (produto.descricao
            ? '<p class="produto-descricao modal-descricao">' + escaparHTML(produto.descricao) + "</p>" : "") +
          (produto.tamanhos.length
            ? '<div class="grupo-opcoes opcao-grupo"><span class="grupo-rotulo opcao-rotulo">Tamanho</span>' +
              '<div class="opcoes opcoes-tamanho">' +
              opcoesHTML(produto.tamanhos, "tamanho", estado.modalTamanho) +
              "</div></div>" : "") +
          (produto.cores.length
            ? '<div class="grupo-opcoes opcao-grupo"><span class="grupo-rotulo opcao-rotulo">Cor</span>' +
              '<div class="opcoes opcoes-cor">' +
              opcoesHTML(produto.cores, "cor", estado.modalCor) +
              "</div></div>" : "") +
          '<div class="grupo-opcoes opcao-grupo"><span class="grupo-rotulo opcao-rotulo">Quantidade</span>' +
            '<div class="seletor-quantidade quantidade-controle">' +
              '<button type="button" data-acao="modal-diminuir" data-action="decrease-modal-quantity" ' +
                'aria-label="Diminuir quantidade">−</button>' +
              '<span class="quantidade-valor" data-quick-quantidade aria-live="polite">' +
                estado.modalQuantidade + "</span>" +
              '<button type="button" data-acao="modal-aumentar" data-action="increase-modal-quantity" ' +
                'aria-label="Aumentar quantidade">+</button>' +
            "</div></div>" +
          '<p class="modal-erro" data-modal-erro role="alert" hidden></p>' +
          '<button type="button" class="btn-adicionar btn btn-comprar btn-confirmar-adicao" ' +
            'data-acao="confirmar-adicao" data-action="add-to-cart-from-modal">Adicionar ao pedido • ' +
            formatarPreco(total) + "</button>" +
        "</div></div>";
  }

  function abrirModal(tipo, id, opcoes) {
    if (id == null) { id = tipo; tipo = "proprio"; } // chamada antiga abrirModal(id)
    opcoes = opcoes || {};
    var produto = buscarProduto(tipo, id);
    if (!produto || produto.esgotado) return;
    if (!aplicandoTela && !telaAtualEh("produto", produto.tipo + ":" + produto.id)) {
      opcoesProdutoPendentes = opcoes;
      empurrarTela({ tipo: "produto", produtoTipo: produto.tipo, produtoId: produto.id });
      return;
    }
    if (!opcoes.cor && !opcoes.tamanho && opcoesProdutoPendentes) {
      opcoes = opcoesProdutoPendentes;
    }
    opcoesProdutoPendentes = null;
    estado.modalProduto = produto;
    estado.modalTipo = produto.tipo;
    estado.galeriaIndice = 0;
    estado.modalTamanho = opcoes.tamanho ||
      (produto.tamanhos.length === 1 ? produto.tamanhos[0].nome : null);
    estado.modalCor = opcoes.cor ||
      (produto.cores.length === 1 ? produto.cores[0].nome : null);
    estado.modalQuantidade = Math.min(QUANTIDADE_MAXIMA,
      Math.max(1, parseInt(opcoes.quantidade, 10) || 1));
    var resultadoCep = $("[data-frete-cep-resultado]", el.modal);
    if (resultadoCep) resultadoCep.textContent = "";
    estado.conjuntoTamanho = null;
    estado.conjuntoCor = null;
    registrarVisto(produto);
    renderizarModal();
    abrirPainelVisual(el.modal);
    sincronizarOverlay();
    var rolagem = $("#product-modal-scroll", el.modal);
    if (rolagem) rolagem.scrollTop = 0;
    var detalhes = $(".product-modal__details", el.modal);
    if (detalhes) detalhes.scrollTop = 0; // PC: coluna direita rola separada
    var fechar = $(".product-modal__back", el.modal) ||
      $(".btn-fechar-modal", el.modal) ||
      $('[data-action="close-product-modal"]', el.modal);
    if (fechar) fechar.focus();
    /* Autoplay nasce livre a cada abertura: nenhuma interação do
       produto anterior (foco/hover nos pontinhos) fica presa. */
    galeriaInteragindo = false;
    iniciarGaleria();
  }

  function fecharModal() {
    if (!aplicandoTela && telaAtualEh("produto")) { voltarTela(); return; }
    pararGaleria();
    galeriaInteragindo = false;
    estado.modalProduto = null;
    estado.modalTipo = null;
    fecharPainelVisual(el.modal);
    sincronizarOverlay();
  }

  function erroModal(mensagem) {
    var erro = $("[data-modal-erro]", el.modal);
    if (erro) { erro.textContent = mensagem; erro.hidden = false; }
    mostrarToast(mensagem, true);
  }


  /* ---------------- Quick view: espiada sem sair da página ----------------
     Clique na foto/nome/Adicionar do card abre esta janela SOBRE a página
     (sem redirecionar): celular = painel expansível de baixo para cima
     ocupando boa parte da tela; PC = modal centralizado. Galeria com o
     conjunto de fotos + contador, cor/tamanho/quantidade obrigatórios e
     "Ver todos os detalhes" abre a página completa preservando escolhas. */
  function quickOpcoesHTML(opcoes, acao, selecionada, ehCor) {
    return opcoes.map(function (opcao) {
      var ativa = selecionada === opcao.nome;
      var hex = opcao.hex || (ehCor && typeof CORES_HEX !== "undefined"
        ? CORES_HEX[normalizar(opcao.nome)] : null);
      var amostra = ehCor
        ? '<span class="amostra-cor" style="background:' +
          escaparHTML(hex || "#c3d8d8") + '" aria-hidden="true"></span>' : "";
      return '<button type="button" class="quickview__opcao' +
        (ativa ? " is-escolhida" : "") +
        (opcao.disponivel ? "" : " is-indisponivel") + '"' +
        ' data-acao="' + acao + '" data-valor="' +
        escaparHTML(opcao.nome) + '"' +
        ' aria-pressed="' + (ativa ? "true" : "false") + '"' +
        (opcao.disponivel ? "" : " disabled") + ">" + amostra +
        '<span class="quickview__opcao-nome">' +
        escaparHTML(opcao.nome) + "</span>" +
        (opcao.disponivel ? ""
          : '<span class="quickview__opcao-indisp">indisponível</span>') +
        "</button>";
    }).join("");
  }

  function renderizarQuickView(erro) {
    var produto = estado.quickProduto;
    var caixa = $("[data-quickview-caixa]");
    if (!produto || !caixa) return;
    var restaurar = capturarFoco(caixa);
    var ehAchadinho = produto.tipo === "achadinho";
    var fotos = produto.imagens.length ? produto.imagens
      : [{ src: produto.imagem || "", alt: produto.nome }];
    estado.quickFoto = ((estado.quickFoto % fotos.length) + fotos.length) %
      fotos.length;
    var foto = fotos[estado.quickFoto];
    var precoAtual = precoVariacao(produto, estado.quickTamanho,
      estado.quickCor);
    var temAntigo = produto.precoAntigo && produto.precoAntigo > precoAtual;
    var pct = temAntigo
      ? Math.round((1 - precoAtual / produto.precoAntigo) * 100) : 0;
    caixa.innerHTML =
      '<div class="quickview__painel' +
      (ehAchadinho ? " quickview__painel--shopee" : "") + '">' +
      '<div class="quickview__puxador" data-quick-puxador aria-hidden="true"><span></span></div>' +
      '<button type="button" class="quickview__fechar" data-acao="fechar-quickview" aria-label="Fechar espiada rápida">' +
      '<svg class="icon" aria-hidden="true"><use href="#icon-fechar"/></svg></button>' +
      '<div class="quickview__galeria">' +
        '<div class="quickview__foto">' +
          (foto.src
            ? '<div class="quickview__trilho" data-quick-trilho>' +
              (fotos.length > 1 ? [fotos[fotos.length - 1]] : [])
                .concat(fotos, fotos.length > 1 ? [fotos[0]] : [])
                .map(function (f) {
                  return '<div class="quickview__slide" data-fundo-item="' +
                    escaparHTML(produto.id) + '">' +
                    '<img draggable="false" src="' + escaparHTML(f.src) +
                    '" alt="' + escaparHTML(f.alt || produto.nome) +
                    '" width="800" height="1000" decoding="async"></div>';
                }).join("") + "</div>"
            : '<span class="produto-sem-foto" aria-hidden="true">Foto em breve</span>') +
          (fotos.length > 1
            ? '<button type="button" class="quickview__seta quickview__seta--antes" data-acao="quick-foto-antes" aria-label="Foto anterior">‹</button>' +
              '<button type="button" class="quickview__seta quickview__seta--depois" data-acao="quick-foto-depois" aria-label="Próxima foto">›</button>' +
              '<span class="quickview__contador" data-quick-contador aria-live="polite">' +
              (estado.quickFoto + 1) + "/" + fotos.length + "</span>" +
              '<div class="quickview__pontinhos" role="group" ' +
              'aria-label="Escolher foto">' +
              fotos.map(function (_, i) {
                return '<button type="button" ' +
                  'class="pontinhos-trilho__ponto' +
                  (i === estado.quickFoto ? " is-active" : "") +
                  '" data-acao="quick-foto" data-valor="' + i +
                  '" aria-label="Ver foto ' + (i + 1) + " de " +
                  fotos.length + '"></button>';
              }).join("") + "</div>"
            : "") +
          (pct > 0 ? '<span class="quickview__selo">-' + pct + "%</span>" : "") +
        "</div>" +
        (fotos.length > 1
          ? '<div class="quickview__miniaturas" role="group" aria-label="Escolher foto">' +
            fotos.map(function (f, i) {
              return '<button type="button" class="quickview__miniatura' +
                (i === estado.quickFoto ? " is-ativa" : "") +
                '" data-fundo-item="' + escaparHTML(produto.id) +
                '" data-acao="quick-foto" data-valor="' + i +
                '" aria-label="Ver foto ' + (i + 1) + " de " + fotos.length +
                '" aria-current="' + (i === estado.quickFoto) + '">' +
                '<img src="' + escaparHTML(f.src) + '" alt="" loading="lazy" decoding="async"></button>';
            }).join("") + "</div>"
          : "") +
      "</div>" +
      '<div class="quickview__info">' +
        '<p class="quickview__categoria">' +
          escaparHTML((ehAchadinho ? "Achadinhos da Shopee · " : "") +
            (produto.categoria || "")) + "</p>" +
        '<h2 class="quickview__titulo" id="quickview-titulo">' +
          escaparHTML(produto.nome) + "</h2>" +
        '<p class="quickview__precos">' +
          '<span class="quickview__preco" data-quick-preco>' + formatarPreco(precoAtual) + "</span>" +
          (temAntigo
            ? '<span class="quickview__preco-antigo">' +
              formatarPreco(produto.precoAntigo) + "</span>" +
              '<span class="produto-desconto">-' + pct + "%</span>"
            : "") +
        "</p>" +
        '<p class="quickview__pagamento" data-quick-pagamento>' + escaparHTML(ehAchadinho
          ? "Preço de referência na Shopee — confirme no anúncio. Benefícios da nossa loja não valem aqui."
          : pixParcelasTexto(precoAtual)) + "</p>" +
        origemHTML(produto) +
        (produto.cores.length
          ? '<div class="quickview__grupo"><p class="quickview__rotulo" data-quick-rotulo="cor">Cor' +
            (estado.quickCor
              ? ': <strong>' + escaparHTML(estado.quickCor) + "</strong>"
              : ' <span class="quickview__obrigatorio">(escolha uma)</span>') +
            '</p><div class="quickview__opcoes">' +
            quickOpcoesHTML(produto.cores, "quick-cor", estado.quickCor, true) +
            "</div></div>"
          : "") +
        (produto.tamanhos.length
          ? '<div class="quickview__grupo"><p class="quickview__rotulo" data-quick-rotulo="tamanho">Tamanho' +
            (estado.quickTamanho
              ? ': <strong>' + escaparHTML(estado.quickTamanho) + "</strong>"
              : ' <span class="quickview__obrigatorio">(escolha um)</span>') +
            '</p><div class="quickview__opcoes">' +
            quickOpcoesHTML(produto.tamanhos, "quick-tamanho",
              estado.quickTamanho, false) +
            "</div>" +
            '<button type="button" class="descobrir-tamanho-mini" ' +
            'data-acao="abrir-molde-tamanho">Descobrir meu tamanho</button>' +
            "</div>"
          : "") +
        (ehAchadinho
          ? '<p class="quickview__nota">Cor, tamanho e quantidade você escolhe direto no anúncio da Shopee. Achadinho não entra no carrinho daqui.</p>'
          : '<div class="quickview__grupo quickview__grupo--qtd">' +
            '<p class="quickview__rotulo">Quantidade</p>' +
            '<div class="seletor-quantidade quickview__qtd">' +
            '<button type="button" data-acao="quick-diminuir" aria-label="Diminuir quantidade"' +
            (estado.quickQuantidade <= 1 ? " disabled" : "") + '>−</button>' +
            '<span class="quantidade-valor" data-quick-quantidade aria-live="polite">' +
            estado.quickQuantidade + "</span>" +
            '<button type="button" data-acao="quick-aumentar" aria-label="Aumentar quantidade"' +
            (estado.quickQuantidade >= QUANTIDADE_MAXIMA ? " disabled" : "") + '>+</button>' +
            "</div></div>") +
        '<p class="quickview__erro" data-quick-erro role="alert"' +
          (erro ? "" : " hidden") + ">" + escaparHTML(erro || "") + "</p>" +
        '<div class="quickview__acoes">' +
          (ehAchadinho
            ? '<a class="button button--shopee quickview__botao-principal" href="' +
              escaparHTML(produto.url && /^https?:\/\//i.test(produto.url)
                ? produto.url : "https://shopee.com.br") +
              '" target="_blank" rel="sponsored noopener noreferrer" data-acao="ver-oferta" data-id="' +
              escaparHTML(produto.id) + '"><svg class="icon btn-shopee-icone" aria-hidden="true"><use href="#icon-shopee-branca"/></svg><span class="btn-shopee-texto">Ver na Shopee</span><span class="btn-shopee-seta" aria-hidden="true">↗</span></a>'
            : '<button type="button" class="button button--primary quickview__botao-principal" data-acao="quick-adicionar">' +
              '<svg class="icon" aria-hidden="true"><use href="#icon-carrinho"/></svg>' +
              "Adicionar ao carrinho</button>") +
          '<button type="button" class="quickview__detalhes" data-acao="quick-detalhes">Ver todos os detalhes</button>' +
        "</div>" +
      "</div></div>";
    restaurar();
  }

  /* Atualizações PARCIAIS do Quick View: clicar dentro do painel NÃO
     re-renderiza o molde inteiro (sem piscar, sem repetir a animação de
     entrada, sem perder posição/seleções) — só muda o pedaço tocado.
     Mesma lógica de arrastar horizontal da galeria do produto/hero. */
  function quickFotos() {
    var produto = estado.quickProduto;
    if (!produto) return [];
    return produto.imagens.length ? produto.imagens
      : [{ src: produto.imagem || "", alt: produto.nome }];
  }
  var quickVisual = 1; // posição no trilho (1..total; 0/total+1 = clone)
  var quickNormalizaTimer = null;
  /* Setas do Quick View com cliques rapidos: mesma fila do hero,
     um passo por transicao, sem voltar pelo caminho longo. */
  var quickFila = 0, quickAnimando = false, quickFilaTimer = null;
  function cancelarFilaQuick() {
    quickFila = 0; quickAnimando = false;
    if (quickFilaTimer) { window.clearTimeout(quickFilaTimer); quickFilaTimer = null; }
  }
  function executarFilaQuick() {
    if (quickAnimando || !quickFila) return;
    var passo = quickFila > 0 ? 1 : -1;
    quickFila -= passo;
    quickAnimando = true;
    estado.quickFoto += passo;
    atualizarQuickFoto(passo);
    quickFilaTimer = window.setTimeout(function () {
      quickAnimando = false; quickFilaTimer = null;
      normalizarQuick(); executarFilaQuick();
    }, semAnimacao() ? 0 : 400);
  }
  function passoQuick(delta) {
    var total = quickFotos().length;
    if (total < 2) return;
    quickFila += delta;
    if (quickFila > total) quickFila = total;
    if (quickFila < -total) quickFila = -total;
    executarFilaQuick();
  }
  function posicionarQuick(animar, deltaPx) {
    var trilho = $("[data-quick-trilho]", $("#quickview"));
    if (!trilho) return;
    trilho.style.transition = animar && !semAnimacao()
      ? "transform .38s cubic-bezier(.22,.9,.3,1)" : "none";
    trilho.style.transform = "translateX(calc(" +
      (-quickVisual * 100) + "% + " + (deltaPx || 0) + "px))";
  }
  function normalizarQuick() {
    var total = quickFotos().length;
    if (total < 2) { quickVisual = total ? 1 : 0; return; }
    if (quickVisual === 0) quickVisual = total;
    else if (quickVisual === total + 1) quickVisual = 1;
    else return;
    posicionarQuick(false);
  }
  function atualizarQuickFoto(direcao) {
    var fotos = quickFotos();
    if (!fotos.length) return;
    var total = fotos.length;
    window.clearTimeout(quickNormalizaTimer);
    normalizarQuick();
    var destino = ((estado.quickFoto % total) + total) % total;
    if (ehCelular() && total > 1 && estado.quickFoto >= total &&
        destino === 0) {
      quickVisual = total + 1; // clone da primeira: loop sem salto
    } else if (ehCelular() && total > 1 && estado.quickFoto < 0 &&
        destino === total - 1) {
      quickVisual = 0; // clone da última
    } else {
      quickVisual = total > 1 ? destino + 1 : 0;
    }
    estado.quickFoto = destino;
    posicionarQuick(true);
    if (quickVisual === 0 || quickVisual === total + 1) {
      quickNormalizaTimer = window.setTimeout(normalizarQuick,
        semAnimacao() ? 0 : 400);
    }
    var contador = $("[data-quick-contador]", $("#quickview"));
    if (contador) contador.textContent = (destino + 1) + "/" + total;
    $$(".quickview__miniatura", $("#quickview")).forEach(function (mini, i) {
      mini.classList.toggle("is-ativa", i === destino);
      mini.setAttribute("aria-current", String(i === destino));
    });
    $$(".quickview__pontinhos .pontinhos-trilho__ponto", $("#quickview"))
      .forEach(function (ponto, i) {
        ponto.classList.toggle("is-active", i === destino);
        if (i === destino) ponto.setAttribute("aria-current", "true");
        else ponto.removeAttribute("aria-current");
      });
  }
  function atualizarQuickPreco() {
    var produto = estado.quickProduto;
    if (!produto) return;
    var preco = precoVariacao(produto, estado.quickTamanho, estado.quickCor);
    var elPreco = $("[data-quick-preco]", $("#quickview"));
    if (elPreco) elPreco.textContent = formatarPreco(preco);
    var elPag = $("[data-quick-pagamento]", $("#quickview"));
    if (elPag && produto.tipo !== "achadinho") {
      elPag.textContent = pixParcelasTexto(preco);
    }
  }
  function atualizarQuickEscolhas() {
    $$(".quickview__opcao", $("#quickview")).forEach(function (botao) {
      var acao = botao.getAttribute("data-acao");
      var valor = botao.getAttribute("data-valor");
      var escolhida = acao === "quick-cor"
        ? estado.quickCor === valor : estado.quickTamanho === valor;
      botao.classList.toggle("is-escolhida", escolhida);
      botao.setAttribute("aria-pressed", String(escolhida));
    });
    var rotCor = $('[data-quick-rotulo="cor"]', $("#quickview"));
    if (rotCor) {
      rotCor.innerHTML = "Cor" + (estado.quickCor
        ? ": <strong>" + escaparHTML(estado.quickCor) + "</strong>"
        : ' <span class="quickview__obrigatorio">(escolha uma)</span>');
    }
    var rotTam = $('[data-quick-rotulo="tamanho"]', $("#quickview"));
    if (rotTam) {
      rotTam.innerHTML = "Tamanho" + (estado.quickTamanho
        ? ": <strong>" + escaparHTML(estado.quickTamanho) + "</strong>"
        : ' <span class="quickview__obrigatorio">(escolha um)</span>');
    }
    atualizarQuickPreco();
  }
  function atualizarQuickQuantidade() {
    var janela = $("#quickview");
    var valor = $("[data-quick-quantidade]", janela);
    if (valor) valor.textContent = estado.quickQuantidade;
    var diminuir = $('[data-acao="quick-diminuir"]', janela);
    var aumentar = $('[data-acao="quick-aumentar"]', janela);
    if (diminuir) diminuir.disabled = estado.quickQuantidade <= 1;
    if (aumentar) {
      aumentar.disabled = estado.quickQuantidade >= QUANTIDADE_MAXIMA;
    }
  }
  /* Detalhes (celular): +/− atualiza só número, total e limites —
     sem re-renderizar a tela do produto (sem "atualizar o molde",
     sem perder rolagem/seleções). PC mantém o comportamento anterior. */
  /* Detalhes (celular): escolher cor/tamanho atualiza so a opcao
     tocada, preco e total - sem reconstruir a tela/extras (sem
     piscar, sem perder rolagem). PC mantem renderizarModal(). */
  function atualizarSelecaoModalParcial(tipoOpcao) {
    var produto = estado.modalProduto;
    if (!produto) return;
    var selecionada = tipoOpcao === "cor" ? estado.modalCor
      : estado.modalTamanho;
    $$('[data-acao="selecionar-' + tipoOpcao + '"]', el.modal)
      .forEach(function (botao) {
        var ativa = botao.getAttribute("data-valor") === selecionada;
        botao.classList.toggle("selecionada", ativa);
        botao.setAttribute("aria-pressed", ativa ? "true" : "false");
      });
    var precoAtual = precoVariacao(produto, estado.modalTamanho,
      estado.modalCor);
    var variacaoEscolhida = !!(estado.modalTamanho || estado.modalCor) ||
      !temVariacaoPreco(produto);
    var preco = $("#product-modal-price", el.modal);
    if (preco) preco.textContent = variacaoEscolhida
      ? formatarPreco(precoAtual) : precoTexto(produto);
    var precoExtra = $("#product-modal-preco-extra", el.modal);
    if (precoExtra) {
      var partes = [];
      if (!variacaoEscolhida) {
        partes.push("Escolha tamanho/cor para ver o preço exato desta variação.");
      }
      if (produto.kit) partes.push(kitTexto(produto, precoAtual) + ".");
      partes.push(produto.tipo === "achadinho"
        ? "Preço de referência: confirme o valor final no anúncio da Shopee."
        : pixParcelasTexto(precoAtual) + ".");
      precoExtra.textContent = partes.join(" ");
    }
    var erro = $("[data-modal-erro]", el.modal);
    if (erro) erro.hidden = true;
    atualizarQuantidadeModalParcial();
  }
  function atualizarQuantidadeModalParcial() {
    var produto = estado.modalProduto;
    var valor = $("#product-modal-quantity", el.modal);
    if (valor) valor.textContent = String(estado.modalQuantidade);
    var total = $("#product-modal-total", el.modal);
    if (total && produto) {
      total.textContent = formatarPreco(
        precoVariacao(produto, estado.modalTamanho, estado.modalCor) *
          estado.modalQuantidade);
    }
    var diminuir = $('[data-action="decrease-modal-quantity"]', el.modal);
    var aumentar = $('[data-action="increase-modal-quantity"]', el.modal);
    if (diminuir) diminuir.disabled = estado.modalQuantidade <= 1;
    if (aumentar) {
      aumentar.disabled = estado.modalQuantidade >= QUANTIDADE_MAXIMA;
    }
  }
  function mostrarErroQuick(mensagem) {
    var erro = $("[data-quick-erro]", $("#quickview"));
    if (erro) { erro.textContent = mensagem || ""; erro.hidden = !mensagem; }
  }
  var quickBotaoTimer = null;
  /* Arrasto do Quick View (celular): foto para o lado troca a foto
     (loop, igual hero/galeria); dedo para baixo a partir do tracinho
     do topo — ou da foto com o painel ja no topo — baixa o molde e
     fecha, voltando para onde a pessoa estava (a pagina de tras nao
     rola: body fica travado). Dedo para cima na foto, ou para baixo
     com o painel rolado, rola o conteudo de dentro (com embalo).
     O eixo e decidido nos primeiros pixels: horizontal = galeria,
     vertical = baixar/rolar; um nao rouba o outro. */
  function ligarArrastoQuickView() {
    var janela = $("#quickview");
    if (!janela || janela.getAttribute("data-arrasto-ligado")) return;
    janela.setAttribute("data-arrasto-ligado", "1");
    var ativo = false, moveu = false, ponteiroId = null;
    var modo = null; // "foto" | "baixar" | "rolar"
    var inicioX = 0, inicioY = 0, deltaX = 0, deltaY = 0;
    var areaFoto = null, painel = null, fundo = null, puxador = null;
    var rolagemInicial = 0, ultimoY = 0, ultimoT = 0, velocidadeY = 0;
    var embaloId = null;

    function pararEmbalo() {
      if (embaloId) { window.cancelAnimationFrame(embaloId); embaloId = null; }
    }
    function aplicarBaixar(dy) {
      if (!painel) return;
      painel.style.transition = "none";
      painel.style.transform = "translate3d(0," + Math.max(0, dy) + "px,0)";
      if (fundo) {
        fundo.style.opacity = String(Math.max(0.12, 1 - Math.max(0, dy) / 430));
      }
    }
    function voltarBaixar() {
      var p = painel, f = fundo;
      if (p) {
        p.classList.remove("is-baixando-arrasto");
        p.style.transition = semAnimacao() ? "none"
          : "transform .28s cubic-bezier(.22,.9,.3,1)";
        p.style.transform = "translate3d(0,0,0)";
      }
      if (f) f.style.opacity = "";
      window.setTimeout(function () {
        if (p) { p.style.transition = ""; p.style.transform = ""; }
      }, 320);
    }
    function fecharBaixando() {
      var p = painel, f = fundo, produto = estado.quickProduto;
      if (semAnimacao() || !p) {
        if (f) f.style.opacity = "";
        fecharQuickView();
        return;
      }
      janela.classList.add("is-baixando-fechando");
      p.classList.remove("is-baixando-arrasto");
      p.style.transition = "transform .24s cubic-bezier(.5,0,.8,.4)";
      p.style.transform = "translate3d(0,105%,0)";
      if (f) f.style.opacity = "0";
      window.setTimeout(function () {
        if (estado.quickProduto === produto) fecharQuickView();
        window.setTimeout(function () {
          janela.classList.remove("is-baixando-fechando");
          if (f) f.style.opacity = "";
        }, 340);
      }, 240);
    }
    function embalarRolagem() {
      /* Embalo da rolagem manual a partir da foto (sem ele o painel
         parava seco, diferente da rolagem nativa do restante). */
      if (!painel || semAnimacao()) return;
      var v = -velocidadeY; // dedo sobe -> conteudo desce
      if (Math.abs(v) < 0.25) return;
      var p = painel, anterior = null;
      function passo(t) {
        if (anterior === null) anterior = t;
        var dt = Math.min(40, t - anterior); anterior = t;
        p.scrollTop += v * dt;
        v *= Math.pow(0.94, dt / 16.7);
        if (Math.abs(v) > 0.03 && p.scrollTop > 0 &&
            p.scrollTop < p.scrollHeight - p.clientHeight) {
          embaloId = window.requestAnimationFrame(passo);
        } else { embaloId = null; }
      }
      embaloId = window.requestAnimationFrame(passo);
    }

    janela.addEventListener("pointerdown", function (ev) {
      if (!ehCelular()) return; // PC: como antes, sem arrastar no grandao
      if (ativo) return;
      pararEmbalo();
      puxador = ev.target.closest ? ev.target.closest("[data-quick-puxador]")
        : null;
      areaFoto = ev.target.closest ? ev.target.closest(".quickview__foto")
        : null;
      if (!puxador && (!areaFoto || ev.target.closest("button"))) return;
      painel = $(".quickview__painel", janela);
      fundo = $(".quickview__fundo", janela);
      if (!painel) return;
      ativo = true; moveu = false; ponteiroId = ev.pointerId;
      inicioX = ev.clientX; inicioY = ev.clientY;
      deltaX = 0; deltaY = 0;
      rolagemInicial = painel.scrollTop;
      ultimoY = ev.clientY; ultimoT = ev.timeStamp; velocidadeY = 0;
      modo = puxador ? "baixar" : null;
      if (puxador) {
        painel.classList.add("is-baixando-arrasto");
        if (puxador.setPointerCapture) {
          try { puxador.setPointerCapture(ponteiroId); } catch (e) {}
        }
        ev.preventDefault();
      }
    });
    janela.addEventListener("pointermove", function (ev) {
      if (!ativo || ev.pointerId !== ponteiroId) return;
      deltaX = ev.clientX - inicioX;
      deltaY = ev.clientY - inicioY;
      var dt = ev.timeStamp - ultimoT;
      if (dt > 0) {
        velocidadeY = velocidadeY * 0.65 +
          ((ev.clientY - ultimoY) / dt) * 0.35;
        ultimoY = ev.clientY; ultimoT = ev.timeStamp;
      }
      if (!modo) {
        if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) <= 8) return;
        moveu = true;
        if (Math.abs(deltaX) > Math.abs(deltaY) &&
            quickFotos().length >= 2) {
          modo = "foto";
          areaFoto.classList.add("is-arrastando");
          if (areaFoto.setPointerCapture) {
            try { areaFoto.setPointerCapture(ponteiroId); } catch (e) {}
          }
        } else if (deltaY > 0 && rolagemInicial <= 0) {
          modo = "baixar";
          painel.classList.add("is-baixando-arrasto");
          if (areaFoto.setPointerCapture) {
            try { areaFoto.setPointerCapture(ponteiroId); } catch (e) {}
          }
        } else {
          modo = "rolar";
          if (areaFoto.setPointerCapture) {
            try { areaFoto.setPointerCapture(ponteiroId); } catch (e) {}
          }
        }
      } else if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) > 8) {
        moveu = true;
      }
      if (modo === "foto") {
        posicionarQuick(false, deltaX);
      } else if (modo === "baixar") {
        aplicarBaixar(deltaY - (puxador ? 0 : rolagemInicial));
      } else if (modo === "rolar") {
        if (deltaY > rolagemInicial + 8) {
          /* Rolou de volta ate o topo e continuou descendo: vira baixar. */
          modo = "baixar";
          painel.scrollTop = 0;
          painel.classList.add("is-baixando-arrasto");
          aplicarBaixar(deltaY - rolagemInicial);
        } else {
          painel.scrollTop = Math.max(0, rolagemInicial - deltaY);
        }
      }
    });
    function encerrarArrasto(ev, cancelado) {
      if (!ativo || (ev && ev.pointerId !== ponteiroId)) return;
      ativo = false;
      if (areaFoto) areaFoto.classList.remove("is-arrastando");
      if (ev && ev.timeStamp - ultimoT > 90) velocidadeY = 0;
      if (modo === "foto") {
        if (cancelado) {
          posicionarQuick(true);
        } else if (moveu) {
          var limite = Math.max(40,
            (areaFoto ? areaFoto.clientWidth : 300) * 0.18);
          if (deltaX <= -limite) {
            passoQuick(1);
          } else if (deltaX >= limite) {
            passoQuick(-1);
          } else {
            posicionarQuick(true);
          }
        }
      } else if (modo === "baixar") {
        var dy = deltaY - (puxador ? 0 : rolagemInicial);
        var limiteBaixar = painel
          ? Math.min(150, Math.max(80, painel.offsetHeight * 0.18)) : 100;
        if (!cancelado && (dy >= limiteBaixar ||
            (dy > 36 && velocidadeY > 0.55))) {
          fecharBaixando();
        } else {
          voltarBaixar();
        }
      } else if (modo === "rolar" && !cancelado) {
        embalarRolagem();
      }
      modo = null; areaFoto = null; puxador = null;
      /* O clique que o navegador gera logo apos soltar e suprimido;
         se ele nao vier, a trava expira e nao engole o proximo toque. */
      if (moveu) {
        window.setTimeout(function () { moveu = false; }, 350);
      }
    }
    janela.addEventListener("pointerup", function (ev) {
      encerrarArrasto(ev, false);
    });
    janela.addEventListener("pointercancel", function (ev) {
      encerrarArrasto(ev, true);
    });
    janela.addEventListener("click", function (ev) {
      if (moveu) { ev.preventDefault(); ev.stopPropagation(); moveu = false; return; }
      if (ev.target.closest && ev.target.closest(".quickview__foto") &&
          !ev.target.closest("button")) {
        abrirZoomFoto(estado.quickProduto, estado.quickFoto);
      }
    }, true);
    janela.addEventListener("dragstart", function (ev) {
      if (ev.target.closest && ev.target.closest(".quickview__foto")) {
        ev.preventDefault();
      }
    });
  }

  function abrirQuickView(tipo, id) {
    var produto = buscarProduto(tipo, id);
    if (!produto || produto.esgotado) return;
    var janela = $("#quickview");
    if (!janela) { abrirModal(tipo, id); return; }
    estado.quickProduto = produto;
    cancelarFilaQuick();
    estado.quickFoto = 0;
    estado.quickCor = estado.cardCores[produto.id] ||
      (produto.cores.length === 1 ? produto.cores[0].nome : null);
    estado.quickTamanho = produto.tamanhos.length === 1
      ? produto.tamanhos[0].nome : null;
    estado.quickQuantidade = 1;
    quickVisual = quickFotos().length > 1 ? 1 : 0;
    registrarVisto(produto);
    renderizarQuickView();
    posicionarQuick(false);
    ligarArrastoQuickView();
    janela.classList.remove("is-baixando-fechando");
    var fundoQuick = $(".quickview__fundo", janela);
    if (fundoQuick) fundoQuick.style.opacity = "";
    janela.hidden = false;
    janela.setAttribute("aria-hidden", "false");
    abrirPainelVisual(janela);
    document.body.classList.add("sem-rolagem", "sem-scroll");
    var fechar = $(".quickview__fechar", janela);
    if (fechar) fechar.focus();
  }

  function fecharQuickView() {
    var janela = $("#quickview");
    estado.quickProduto = null;
    if (!janela) return;
    janela.setAttribute("aria-hidden", "true");
    fecharPainelVisual(janela, function () { janela.hidden = true; });
    if (!algumPainelAberto() && !telaAtualEh("produto")) {
      document.body.classList.remove("sem-rolagem", "sem-scroll");
    }
  }

  function quickViewAberta() {
    var janela = $("#quickview");
    return !!(janela && !janela.hidden && estado.quickProduto);
  }

  function confirmarAdicaoQuick() {
    var produto = estado.quickProduto;
    if (!produto || produto.tipo !== "proprio") return; // achadinho nunca entra
    var falta = faltandoEscolhas(produto, estado.quickCor,
      estado.quickTamanho);
    if (falta) {
      mostrarErroQuick(falta); // só o aviso muda; o molde fica parado
      mostrarToast(falta, true);
      return; // NÃO adiciona sem cor + tamanho
    }
    mostrarErroQuick("");
    adicionarAoCarrinho(produto, estado.quickTamanho, estado.quickCor,
      estado.quickQuantidade);
    /* Pedido do Edvaldo: adicionou, a sacola entra deslizando da
       direita para a esquerda (gaveta lateral), celular e PC. */
    fecharQuickView();
    abrirSacolaAposAdicionar();
  }

  /* ------------- Frete por CEP (interface, valores de EXEMPLO) -------------
     Sem transportadora de verdade: estima por região do CEP e marca
     "exemplo" em toda resposta. O valor real é confirmado no WhatsApp. */
  function calcularFreteCep() {
    var campo = $("[data-frete-cep-campo]", el.modal);
    var resultado = $("[data-frete-cep-resultado]", el.modal);
    if (!campo || !resultado) return;
    var digitos = String(campo.value || "").replace(/\D/g, "");
    if (digitos.length !== 8) {
      resultado.textContent =
        "Digite o CEP com 8 números (ex.: 01310-100) para calcular.";
      resultado.classList.add("is-erro");
      campo.focus();
      return;
    }
    campo.value = digitos.slice(0, 5) + "-" + digitos.slice(5);
    resultado.classList.remove("is-erro");
    var regiao = Number(digitos.charAt(0));
    var tabela = [
      { frete: 1490, prazo: "2 a 4 dias úteis" },   // 0 SP capital/região
      { frete: 1690, prazo: "3 a 5 dias úteis" },   // 1 SP interior
      { frete: 1890, prazo: "3 a 6 dias úteis" },   // 2 RJ/ES
      { frete: 1990, prazo: "4 a 7 dias úteis" },   // 3 MG
      { frete: 2290, prazo: "4 a 8 dias úteis" },   // 4 BA/SE
      { frete: 2590, prazo: "5 a 9 dias úteis" },   // 5 PE/AL/PB/RN
      { frete: 2790, prazo: "6 a 10 dias úteis" },  // 6 CE/PI/MA/PA/AP/AM/AC/RR
      { frete: 2490, prazo: "5 a 9 dias úteis" },   // 7 DF/GO/TO/MT/MS/RO
      { frete: 2190, prazo: "4 a 7 dias úteis" },   // 8 PR/SC
      { frete: 2390, prazo: "5 a 8 dias úteis" }    // 9 RS
    ];
    var opcao = tabela[regiao] || tabela[5];
    var subtotal = estado.modalProduto
      ? precoVariacao(estado.modalProduto, estado.modalTamanho,
          estado.modalCor) * estado.modalQuantidade : 0;
    var gratis = subtotal >= META_FRETE_GRATIS;
    resultado.innerHTML =
      "Para o CEP <strong>" + escaparHTML(campo.value) + "</strong>: " +
      (gratis
        ? "<strong>frete grátis</strong> neste pedido (exemplo)"
        : "frete de <strong>" + formatarPreco(opcao.frete) +
          "</strong> (exemplo)") +
      " · prazo estimado de " + opcao.prazo + " (exemplo). " +
      "Valor e prazo reais são confirmados no WhatsApp antes de fechar.";
  }

  /* ------------- Vídeos da loja: carrossel central estilo stories -------------
     Card central grande (play + faixa foto/nome/preços), vizinhos
     espiando dos lados, setinhas e bolinha que estica. Avança sozinho
     um por vez a cada 4,5s em loop infinito; pausa ao tocar/arrastar,
     passar o mouse, focar, sair da tela ou abrir molde; respeita
     prefers-reduced-motion. Tocar no vizinho centra; no central abre
     a tela cheia. O vídeo em si só toca na tela cheia. */
  /* Relogio unico dos carrosseis (Edvaldo): Por categoria, Videos
     da loja e Videos dos Achadinhos (home e pagina) andam ao mesmo
     tempo, na mesma centralidade de tempo: um so relogio de 4,5s,
     alinhado, todos trocam juntos no mesmo instante. Quem a pessoa
     tocar/arrastar/pausar com mouse ou foco fica parado so ele;
     ao retomar, entra no proximo toque do relogio, sincronizado
     com os outros (nunca cria relogio proprio). */
  var RELOGIO_CARROSSEIS_MS = 4500;
  var relogioCarrosseis = window.__lojaRelogioCarrosseis ||
    (window.__lojaRelogioCarrosseis = { inscritos: [], timer: null });
  function registrarNoRelogio(elemento, avancar, podeAndar) {
    relogioCarrosseis.inscritos.push(
      { elemento: elemento, avancar: avancar, podeAndar: podeAndar });
    if (relogioCarrosseis.timer) return;
    (function agendarToque() {
      var agora = Date.now();
      var espera = RELOGIO_CARROSSEIS_MS -
        (agora % RELOGIO_CARROSSEIS_MS);
      if (espera < 350) espera += RELOGIO_CARROSSEIS_MS;
      relogioCarrosseis.timer = window.setTimeout(function () {
        relogioCarrosseis.inscritos =
          relogioCarrosseis.inscritos.filter(function (inscrito) {
            return inscrito.elemento && inscrito.elemento.isConnected;
          });
        relogioCarrosseis.inscritos.forEach(function (inscrito) {
          if (inscrito.podeAndar()) inscrito.avancar();
        });
        agendarToque();
      }, espera);
    })();
  }
  window.__lojaRegistrarNoRelogio = registrarNoRelogio;
  var videosEstado = { trilho: null, total: 0, indice: 0, irPara: null };
  var videosAchadinhosEstado = { trilho: null, total: 0, indice: 0, irPara: null };
  var videosAchadinhosHomeEstado = { trilho: null, total: 0, indice: 0, irPara: null };
  function faixaPrecoVideoHTML(produto) {
    var faixa = faixaPreco(produto);
    var antigo = produto.precoAntigo && produto.precoAntigo > faixa.min
      ? '<s class="video-card__preco-antigo">' +
        formatarPreco(produto.precoAntigo) + "</s>" : "";
    var pct = produto.precoAntigo && produto.precoAntigo > faixa.min
      ? Math.round((1 - faixa.min / produto.precoAntigo) * 100) : 0;
    var desconto = pct > 0
      ? '<span class="produto-desconto">-' + pct + "%</span>" : "";
    return antigo + desconto + '<strong class="video-card__preco">' +
      precoTexto(produto) + "</strong>";
  }
  var VIDEO_TESTE_POR_CATEGORIA = {
    "Lingerie": "lingerie-teste.mp4", "Calcinhas": "calcinha-teste.mp4",
    "Pijamas": "pijama-teste.mp4", "Roupas": "vestido-manequim-teste.mp4",
    "Bodies": "body-teste.mp4", "Acessórios": "acessorios-teste.mp4"
  };
  var R2_VIDEOS = "https://pub-20e48ee50dda46c0b1925a6ec7b1444a.r2.dev/";
  /* Videos dos Achadinhos: um destaque por categoria, com o video
     de teste da categoria (site ficticio; no painel troca pelo
     video real do anuncio). */
  function videosAchadinhosGerados() {
    var vistos = {}, lista = [];
    achadinhos.forEach(function (produto) {
      if (vistos[produto.categoria]) return;
      vistos[produto.categoria] = true;
      var url = R2_VIDEOS + "home/" + produto.id + ".mp4";
      lista.push({
        id: "video-achadinho-" + produto.id, produtoId: produto.id,
        tipo: "achadinho", titulo: produto.nome,
        poster: produto.imagem || "", video: url,
        sequencias: [
          { titulo: "A peca de pertinho", video: url, poster: produto.imagem || "" },
          { titulo: "Outra pose da peca", video: "",
            imagem: "assets/poses/" + produto.id + "-pose2.webp",
            poster: "assets/poses/" + produto.id + "-pose2.webp" },
          { titulo: "Mais um angulo da peca", video: "",
            imagem: "assets/poses/" + produto.id + "-pose3.webp",
            poster: "assets/poses/" + produto.id + "-pose3.webp" }
        ]
      });
    });
    return lista;
  }
  function listaVideosValidos() {
    return videosBrutos.concat(videosAchadinhosGerados()).map(function (v) {
      if (!v || typeof v !== "object") return null;
      var produto = buscarProduto(v.tipo === "achadinho"
        ? "achadinho" : "proprio", v.produtoId);
      if (!produto) return null;
      return { dados: v, produto: produto };
    }).filter(Boolean);
  }
  /* Ordem dos carrosseis de videos (Edvaldo 2026-12-17 03:37):
     primeiro TODOS os videos ja prontos daquela origem, na ordem
     atual deles; depois, por ultimo, todos os itens ainda sem
     video, com selo "em breve" -- rolam no carrossel como os
     outros, mas clicar neles NAO abre molde nem video. */
  function listaVideosCarrossel(tipo, permitidos) {
    function permitido(produto) {
      return !permitidos || permitidos.some(function (p) {
        return p.id === produto.id;
      });
    }
    var prontos = listaVideosValidos().filter(function (item) {
      return (item.dados.tipo === "achadinho") ===
        (tipo === "achadinho") && permitido(item.produto);
    });
    var idsProntos = {};
    prontos.forEach(function (item) { idsProntos[item.produto.id] = true; });
    var catalogo = tipo === "achadinho" ? achadinhos : produtosProprios;
    var emBreve = catalogo.filter(function (produto) {
      return !idsProntos[produto.id] && permitido(produto);
    }).map(function (produto) {
      return {
        dados: {
          id: "video-em-breve-" + produto.id, produtoId: produto.id,
          tipo: tipo, titulo: produto.nome,
          poster: produto.imagem || "", video: "", sequencias: []
        },
        produto: produto, emBreve: true
      };
    });
    return prontos.concat(emBreve);
  }
  function renderizarVideos() {
    var trilho = $("[data-videos-trilho]");
    if (!trilho) return;
    var itens = listaVideosCarrossel("proprio");
    var secao = $("#videos");
    if (!itens.length) { if (secao) secao.hidden = true; return; }
    trilho.innerHTML = itens.map(function (item) {
      return cartaoVideoHTML(item, { emBreve: !!item.emBreve });
    }).join("");
    iniciarVideosAutomatico(trilho, itens.length, videosEstado,
      { autoAvancar: false });
    /* Sem bolinhas sob os vídeos (pedido do Edvaldo, print AMARO). */
  }
  /* Home: replica do comeco da loja em laranja Shopee. Videos
     dos Achadinhos prontos primeiro e os "em breve" por ultimo
     (sem abrir tela cheia), e abaixo Destaques em fileira. */
  function renderizarAchadinhosHome() {
    var trilho = $("[data-videos-achadinhos-home-trilho]");
    if (trilho) {
      var itens = listaVideosCarrossel("achadinho");
      var secao = $("#videos-achadinhos-home");
      if (!itens.length) { if (secao) secao.hidden = true; }
      else {
        trilho.innerHTML = itens.map(function (item) {
          return cartaoVideoHTML(item, { emBreve: !!item.emBreve });
        }).join("");
        iniciarVideosAutomatico(trilho, itens.length,
          videosAchadinhosHomeEstado, { autoAvancar: true });
      }
    }
    var fileira = $("[data-destaques-achadinhos-home]");
    if (fileira) {
      var destaques = achadinhos.filter(function (p) { return p.destaque; });
      if (destaques.length < 3) {
        /* Sem curadoria marcada: um achadinho por categoria. */
        var categoriasVistas = {};
        destaques = achadinhos.filter(function (p) {
          if (categoriasVistas[p.categoria]) return false;
          categoriasVistas[p.categoria] = true;
          return true;
        });
      }
      fileira.innerHTML = destaques.map(function (p, i) {
        return cardAchadinhoHTML(p, false, i);
      }).join("");
      ligarPontinhosTrilho(fileira,
        { rotulo: "Escolher destaque dos Achadinhos", shopee: true });
    }
  }
  /* Fundo do video combinando com a peca (Edvaldo 02:48-02:49):
     cor suave derivada da cor principal da roupa/item daquele
     video (coresDetalhe[0]), bem clarinha e discreta, sem
     padrao desenhado e sem exagero -- nao e o fundo unico
     padronizado dos cards. Mistura 82% de branco quente. */
  function fundoVideoPeca(produto) {
    /* Cor do nome da peca manda (ex.: Conjunto Marinho,
       Pijama Menta); sem cor no nome, vale a cor principal
       cadastrada da peca. */
    var coresNome = [
      ["azul ceu", "#8fc3e8"], ["verde petroleo", "#2f6f6a"],
      ["marinho", "#24466e"], ["esmeralda", "#1f7a5c"],
      ["lilas", "#b79ce0"], ["menta", "#9fd3bd"],
      ["pessego", "#f2b28c"], ["mostarda", "#d9a441"],
      ["champagne", "#e8cfa8"], ["vinho", "#1f7a78"],
      ["vermelho", "#178b89"], ["laranja", "#e07b39"],
      ["amarelo", "#e9c46a"], ["roxo", "#7b5ea7"],
      ["verde", "#3f7d5a"], ["azul", "#7fb2d9"],
      ["rosa", "#afe8e7"], ["nude", "#d9b08c"],
      ["bege", "#d9c3a5"], ["cinza", "#9aa0a6"],
      ["branco", "#faf5ef"], ["preto", "#2b2430"]
    ];
    var nomePeca = String((produto && produto.nome) || "")
      .toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    var hex = null;
    for (var ci = 0; ci < coresNome.length; ci++) {
      if (nomePeca.indexOf(coresNome[ci][0]) !== -1) {
        hex = coresNome[ci][1]; break;
      }
    }
    if (!hex) {
      hex = produto && produto.coresDetalhe &&
        produto.coresDetalhe[0] && produto.coresDetalhe[0].hex;
    }
    var m = /^#([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return "rgb(244,236,236)";
    var n = parseInt(m[1], 16);
    var canais = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    var suave = canais.map(function (c) {
      return Math.round(c * 0.18 + 252 * 0.82);
    });
    return "rgb(" + suave[0] + "," + suave[1] + "," + suave[2] + ")";
  }
  function cartaoVideoHTML(item, opcoes) {
      var emBreve = !!(opcoes && opcoes.emBreve);
      var v = item.dados, produto = item.produto;
      var poster = v.poster || produto.imagem || "";
      var temVideo = !!v.video || (Array.isArray(v.sequencias) &&
        v.sequencias.some(function (sq) { return sq && sq.video; }));
      return '<article class="video-card' + (emBreve ? " video-card--em-breve" : "") +
        '" style="--fundo-video-peca:' + fundoVideoPeca(produto) + '">' +
        '<button type="button" class="video-card__placeholder"' +
          (emBreve ? "" : ' data-acao="abrir-molde-videos" data-video-id="' +
            escaparHTML(v.id || "") + '"') +
          ' aria-label="' + (emBreve ? "Vídeo de " + escaparHTML(produto.nome) + " em breve"
            : (temVideo ? "Assistir vídeo de " : "Vídeo de ") +
              escaparHTML(produto.nome) + (temVideo ? "" : " em breve")) + '">' +
          '<img src="' + escaparHTML(poster) + '" alt="" loading="lazy" decoding="async">' +
          '<span class="video-card__play" aria-hidden="true"></span>' +
          (emBreve ? '<span class="video-card__em-breve">em breve</span>' : "") +
          '<span class="video-card__faixa">' +
            '<img class="video-card__mini" src="' +
              escaparHTML(produto.imagem || poster) + '" alt="" loading="lazy" decoding="async">' +
            '<span class="video-card__faixa-texto">' +
              '<span class="video-card__nome">' + escaparHTML(produto.nome) + "</span>" +
              '<span class="video-card__precos">' + faixaPrecoVideoHTML(produto) + "</span>" +
            "</span></span>" +
        "</button></article>";
  }

  /* Mesma mecânica do "Por categoria" (pedido do Edvaldo), adaptada
     ao card grande do print: três conjuntos [clones][originais]
     [clones], posição contínua por transform, pintura circular
     (central destacado na frente, vizinhos esmaecidos/menores atrás),
     reposicionamento invisível ao cruzar a fronteira, arrastar com
     congelamento no meio da animação e encaixe ao soltar. Diferença:
     avança sozinho a cada 4,5s. Sem setinhas e sem bolinhas. */
  function iniciarVideosAutomatico(trilho, total, estadoCarrossel, opcoes) {
    var autoAvancar = !!(opcoes && opcoes.autoAvancar);
    estadoCarrossel = estadoCarrossel || videosEstado;
    if (!trilho || total < 2 || trilho.dataset.loopVideos) return;
    trilho.dataset.loopVideos = "1";
    var palco = trilho.parentNode;
    var originais = Array.prototype.slice.call(trilho.children);
    function clonar(card) {
      var c = card.cloneNode(true);
      c.setAttribute("data-clone", "1");
      c.setAttribute("aria-hidden", "true");
      $$("button", c).forEach(function (b) { b.setAttribute("tabindex", "-1"); });
      return c;
    }
    var primeiro = trilho.firstChild;
    originais.forEach(function (card) { trilho.insertBefore(clonar(card), primeiro); });
    originais.forEach(function (card) { trilho.appendChild(clonar(card)); });
    trilho.classList.add("videos__trilho--loop");
    trilho.setAttribute("aria-roledescription", "carrossel");
    trilho.setAttribute("aria-label",
      "Vídeos da loja, arraste para o lado ou toque num vídeo");
    var cards = Array.prototype.slice.call(trilho.children);
    var mqCalmo = window.matchMedia("(prefers-reduced-motion: reduce)");
    var CLONES = total;
    var indice = CLONES;
    var timer = null, timerNormalizar = null, pausadoAte = 0;
    var interagindo = false, arrastando = false, moveu = false;
    var inicioX = 0, inicioY = 0, deltaX = 0, ponteiroId = null;
    var ultimoX = 0, ultimoTempo = 0, velocidadeX = 0;
    var posicaoBase = indice, posicaoAtual = indice;
    var visivel = true;

    /* Medida estavel: offsetWidth e a largura de layout, sem a
       escala do transform. Antes passo() dividia a largura visual
       (getBoundingClientRect, afetada pela transicao de escala)
       pela variavel --vid-sc; durante o arrastar os dois nao
       batiam, o passo mudava no meio do gesto e o card parava
       fora do centro (print do Edvaldo). */
    function gapTrilho() {
      return parseFloat(getComputedStyle(trilho).columnGap ||
        getComputedStyle(trilho).gap) || 14;
    }
    function larguraCard() { return cards[0].offsetWidth; }
    function passo() { return larguraCard() + gapTrilho(); }
    function centroX() {
      return (palco.getBoundingClientRect().width - larguraCard()) / 2;
    }
    function xPara(posicao) { return centroX() - posicao * passo(); }
    function paraConjuntoDoMeio(posicao) {
      while (posicao < CLONES) posicao += total;
      while (posicao >= CLONES + total) posicao -= total;
      return posicao;
    }
    function pintar(posicaoContinua) {
      estadoCarrossel.indice = ((Math.round(posicaoContinua) - total) % total + total) % total;
      cards.forEach(function (card, i) {
        var bruta = Math.abs(i - posicaoContinua) % total;
        var dist = Math.min(bruta, total - bruta, 2);
        card.classList.toggle("is-central", dist < 0.5);
        card.style.setProperty("--vid-op", String(1 - dist * 0.34));
        card.style.setProperty("--vid-sc", String(1 - dist * 0.08));
      });
    }
    function aplicar(animar) {
      trilho.style.transition = animar && !mqCalmo.matches
        ? "transform .55s cubic-bezier(.22,.8,.28,1)" : "none";
      trilho.style.transform = "translateX(" + xPara(indice) + "px)";
      pintar(indice);
    }
    function cancelarNormalizacao() {
      if (timerNormalizar) {
        window.clearTimeout(timerNormalizar);
        timerNormalizar = null;
      }
    }
    function normalizar() {
      cancelarNormalizacao();
      indice = paraConjuntoDoMeio(indice);
      /* Trava final: reaplica sem animacao para o card ficar
         100% no centro, mesmo se algo interrompeu a transicao. */
      aplicar(false);
      void trilho.offsetWidth;
    }
    function irPara(i, animar) {
      cancelarNormalizacao();
      var deslocamento = paraConjuntoDoMeio(indice) - indice;
      if (deslocamento !== 0) {
        indice += deslocamento;
        i += deslocamento;
        aplicar(false);
        void trilho.offsetWidth;
      }
      indice = i;
      aplicar(animar);
      if (animar && !mqCalmo.matches) {
        timerNormalizar = window.setTimeout(normalizar, 580);
      } else {
        normalizar();
      }
    }
    function podeAndar() {
      var molde = $("#molde-videos");
      return !mqCalmo.matches && visivel && !document.hidden &&
        !interagindo && Date.now() >= pausadoAte &&
        !document.body.classList.contains("sem-rolagem") &&
        (!document.body.classList.contains("em-categoria") ||
          trilho.closest("#categoria-pagina-grade")) &&
        !document.body.classList.contains("em-favoritos") &&
        !(molde && !molde.hidden);
    }
    /* Sem relogio proprio: quem manda e o relogio unico de 4,5s.
       agendar() vira so um lembrete (chamadas antigas nao criam
       timer novo nem dessincronizam). */
    function agendar() {}
    function pausar(ms) { pausadoAte = Date.now() + (ms || 3000); }
    estadoCarrossel.trilho = trilho;
    estadoCarrossel.total = total;
    estadoCarrossel.irPara = function (delta) { pausar(6000); irPara(indice + delta, true); };

    function posicaoDoTransform() {
      var transform = getComputedStyle(trilho).transform;
      var x = null;
      if (transform && transform !== "none") {
        var partes = transform.match(/matrix\(([^)]+)\)/);
        if (partes) x = parseFloat(partes[1].split(",")[4]);
      }
      if (x === null || isNaN(x)) return indice;
      return (centroX() - x) / passo();
    }
    trilho.addEventListener("pointerdown", function (ev) {
      interagindo = true; arrastando = true; moveu = false;
      ponteiroId = ev.pointerId; inicioX = ev.clientX; inicioY = ev.clientY;
      deltaX = 0; ultimoX = ev.clientX; ultimoTempo = Date.now();
      velocidadeX = 0;
      pausar(6000);
      cancelarNormalizacao();
      posicaoAtual = paraConjuntoDoMeio(posicaoDoTransform());
      posicaoBase = posicaoAtual;
      indice = Math.round(posicaoAtual);
      trilho.classList.add("is-arrastando");
      trilho.style.transition = "none";
      trilho.style.transform = "translateX(" + xPara(posicaoAtual) + "px)";
      pintar(posicaoAtual);
    });
    trilho.addEventListener("pointermove", function (ev) {
      if (!arrastando || ev.pointerId !== ponteiroId) return;
      deltaX = ev.clientX - inicioX;
      if (Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(ev.clientY - inicioY)) {
        moveu = true;
        if (trilho.setPointerCapture) {
          try { trilho.setPointerCapture(ponteiroId); } catch (e) {}
        }
      }
      if (!moveu) return;
      var agora = Date.now();
      if (agora > ultimoTempo) {
        velocidadeX = (ev.clientX - ultimoX) / (agora - ultimoTempo);
        ultimoX = ev.clientX; ultimoTempo = agora;
      }
      posicaoAtual = posicaoBase - deltaX / passo();
      var equivalente = paraConjuntoDoMeio(posicaoAtual);
      if (equivalente !== posicaoAtual) {
        posicaoBase += equivalente - posicaoAtual;
        posicaoAtual = equivalente;
      }
      trilho.style.transform = "translateX(" + xPara(posicaoAtual) + "px)";
      pintar(posicaoAtual);
    });
    function soltar(ev) {
      if (!arrastando || (ev && ev.pointerId !== ponteiroId)) return;
      arrastando = false; interagindo = false;
      trilho.classList.remove("is-arrastando");
      pausar(5000);
      if (moveu) {
        /* Encaixe firme: projeta o embalo do dedo e arredonda
           sempre para um card inteiro; arrastar curto e devagar
           volta para o card de onde saiu, sem ficar torto. */
        var projetada = posicaoAtual - velocidadeX * 160 / passo();
        var destino = Math.round(projetada);
        var origem = Math.round(posicaoBase);
        if (destino === origem &&
            (Math.abs(deltaX) > passo() * 0.32 ||
             Math.abs(velocidadeX) > 0.45)) {
          destino += deltaX < 0 ? 1 : -1;
        }
        indice = Math.round(posicaoAtual);
        irPara(destino, true);
      } else {
        irPara(Math.round(posicaoAtual), true);
      }
      agendar();
    }
    trilho.addEventListener("pointerup", soltar);
    trilho.addEventListener("pointercancel", soltar);
    /* Clique depois de arrastar não abre; no vizinho só centra;
       no central abre a tela cheia (inclusive nos clones). */
    trilho.addEventListener("click", function (ev) {
      if (moveu) {
        ev.preventDefault(); ev.stopPropagation(); moveu = false; return;
      }
      var card = ev.target.closest ? ev.target.closest(".video-card") : null;
      if (!card) return;
      var posicao = cards.indexOf(card);
      if (posicao !== -1 && posicao !== indice) {
        ev.preventDefault(); ev.stopPropagation();
        pausar(6000); irPara(posicao, true); agendar();
      }
    }, true);
    trilho.addEventListener("dragstart", function (ev) { ev.preventDefault(); });
    trilho.addEventListener("focusin", function (ev) {
      var card = ev.target.closest ? ev.target.closest(".video-card") : null;
      if (card && !card.hasAttribute("data-clone")) {
        interagindo = true;
        var destino = cards.indexOf(card);
        while (destino - indice > total / 2) destino -= total;
        while (indice - destino > total / 2) destino += total;
        irPara(destino, true);
      }
    });
    trilho.addEventListener("focusout", function () {
      interagindo = false; pausar(2000);
    });
    trilho.addEventListener("pointerenter", function (ev) {
      if (ev.pointerType === "mouse") interagindo = true;
    });
    trilho.addEventListener("pointerleave", function (ev) {
      if (ev.pointerType === "mouse" && !arrastando) {
        interagindo = false; pausar(1500);
      }
    });
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entradas) {
        visivel = entradas[0].isIntersecting;
      }, { threshold: 0.12 }).observe(trilho);
    }
    var timerResize = null;
    window.addEventListener("resize", function () {
      window.clearTimeout(timerResize);
      timerResize = window.setTimeout(function () {
        if (!arrastando) { normalizar(); aplicar(false); }
      }, 120);
    }, { passive: true });

    aplicar(false);
    /* Video disponivel NAO passa sozinho: fica parado esperando a
       pessoa clicar (e so passa depois de reproduzido, na tela
       cheia). So o "em breve" (indisponivel) entra no relogio
       sincronizado de 4,5s: a barrinha dele conta sozinha, na
       mesma fase do relogio, e ele muda automaticamente junto
       com Por categoria. */
    if (autoAvancar) {
      registrarNoRelogio(trilho,
        function () { irPara(indice + 1, true); }, podeAndar);
      var ultimoProgresso = 0;
      (function contarBarrinha() {
        if (!trilho.isConnected) return;
        if (podeAndar()) {
          ultimoProgresso = (Date.now() % RELOGIO_CARROSSEIS_MS) /
            RELOGIO_CARROSSEIS_MS;
        }
        cards.forEach(function (card) {
          var fill = card.querySelector(".video-card__progresso span");
          if (fill) fill.style.width = card.classList.contains("is-central")
            ? (ultimoProgresso * 100) + "%" : "0%";
        });
        window.requestAnimationFrame(contarBarrinha);
      })();
    }
  }


  /* Tela cheia estilo stories: vídeo inteiro sem recorte, fundo
     escuro/transparente, barrinhas (uma por sequência daquele
     produto), som, X, setas, arrastar entre sequências, faixa do
     produto com Ver produto, Gostei fixo (um por pessoa: persiste
     no navegador; conta real é fase backend), WhatsApp e
     compartilhar (Shopee: link de afiliado do painel, produto.url). */
  var moldeVideosEstado = { dados: null, produto: null, sequencias: [],
    atual: 0, som: false, timer: null, raf: null, reproduzindo: false,
    autorizado: false, abertoEm: 0, rolagemProgramaticaAte: 0 };
  function pararMoldeVideosTimers() {
    if (moldeVideosEstado.timer) {
      window.clearTimeout(moldeVideosEstado.timer);
      moldeVideosEstado.timer = null;
    }
    if (moldeVideosEstado.raf) {
      window.cancelAnimationFrame(moldeVideosEstado.raf);
      moldeVideosEstado.raf = null;
    }
  }
  function pintarBarrinhasVideos(progresso) {
    var caixa = $("[data-molde-videos-barrinhas]");
    if (!caixa) return;
    Array.prototype.forEach.call(caixa.children, function (barra, i) {
      var fill = barra.firstChild;
      if (!fill) return;
      fill.style.width = i < moldeVideosEstado.atual ? "100%"
        : i > moldeVideosEstado.atual ? "0%"
        : Math.max(0, Math.min(100, (progresso || 0) * 100)) + "%";
    });
  }
  /* Play do molde (Edvaldo 2026-12-17): o MESMO botao de play do
     card continua visivel sobre o video pausado dentro do molde;
     so some enquanto o video esta tocando e volta ao pausar. */
  function atualizarPlayMoldeVideos() {
    var molde = $("#molde-videos");
    if (!molde) return;
    $$(".molde-videos__item", molde).forEach(function (item) {
      var vd = $("video", item);
      var play = $("[data-molde-videos-play]", item);
      if (!play) return;
      var mostrar = !!(vd && (vd.paused || vd.ended));
      play.hidden = !mostrar;
      play.setAttribute("aria-hidden", mostrar ? "false" : "true");
      play.tabIndex = mostrar ? 0 : -1;
    });
  }
  /* Video disponivel NAO reproduz sozinho: abre pausado, COM o
     botao de play visivel e a barrinha zerada; a pessoa clica no
     play (ou no video) e so
     entao ele reproduz, a barrinha conta o tempo do proprio
     video (currentTime/duration) e ele so passa para a proxima
     sequencia quando termina de reproduzir. Pausar congela a
     barrinha. Sequencia indisponivel ("em breve", sem arquivo):
     a contagem e automatica (4s) e muda automaticamente. */
  function tocarSequenciaVideos() {
    var molde = $("#molde-videos");
    if (!molde || molde.hidden) return;
    pararMoldeVideosTimers();
    moldeVideosEstado.reproduzindo = false;
    var trilho = $("[data-molde-videos-trilho]", molde);
    var atual = moldeVideosEstado.atual;
    $$("video", trilho).forEach(function (vd, i) {
      if (i !== atual && !vd.paused) vd.pause();
    });
    var item = trilho.children[atual];
    var video = item ? $("video", item) : null;
    pintarBarrinhasVideos(0);
    if (video) {
      video.pause();
      try { video.currentTime = 0; } catch (e) {}
      video.muted = !moldeVideosEstado.som;
      atualizarPlayMoldeVideos();
      /* Produto novo: sem play(), espera o clique da pessoa.
         Mesmo produto ja iniciado pelo clique: a sequencia
         continua sozinha para os proximos videos dele. */
      if (moldeVideosEstado.autorizado) {
        alternarReproducaoMoldeVideos(video);
      }
    } else {
      /* Sequência ainda sem arquivo ("em breve"): barrinha anda
         sozinha em 4s e avança automaticamente. */
      var inicio = Date.now();
      var acompanharPlaceholder = function () {
        if (molde.hidden || moldeVideosEstado.atual !== atual) return;
        var fracao = (Date.now() - inicio) / 4000;
        pintarBarrinhasVideos(fracao);
        if (fracao >= 1) { avancarSequenciaVideos(1); return; }
        moldeVideosEstado.raf =
          window.requestAnimationFrame(acompanharPlaceholder);
      };
      acompanharPlaceholder();
    }
  }
  /* Clique no video da tela cheia: reproduz / pausa. So enquanto
     reproduz a barrinha conta e o fim pode passar a sequencia. */
  function alternarReproducaoMoldeVideos(video) {
    var molde = $("#molde-videos");
    if (!molde || molde.hidden || !video) return;
    var atual = moldeVideosEstado.atual;
    if (!video.paused) {
      video.pause();
      moldeVideosEstado.reproduzindo = false;
      moldeVideosEstado.autorizado = false;
      pararMoldeVideosTimers();
      if (video.duration && isFinite(video.duration)) {
        pintarBarrinhasVideos(video.currentTime / video.duration);
      }
      atualizarPlayMoldeVideos();
      return;
    }
    video.muted = !moldeVideosEstado.som;
    var promessa = video.play();
    if (promessa && promessa.catch) {
      promessa.catch(function () {
        video.muted = true;
        moldeVideosEstado.som = false;
        atualizarBotaoSomVideos();
        var segunda = video.play();
        if (segunda && segunda.catch) {
          segunda.catch(function () {
            moldeVideosEstado.reproduzindo = false;
            moldeVideosEstado.autorizado = false;
            pararMoldeVideosTimers();
            atualizarPlayMoldeVideos();
          });
        }
      });
    }
    moldeVideosEstado.reproduzindo = true;
    moldeVideosEstado.autorizado = true;
    pararMoldeVideosTimers();
    var acompanhar = function () {
      if (molde.hidden || moldeVideosEstado.atual !== atual ||
          video.paused) return;
      if (video.duration && isFinite(video.duration)) {
        pintarBarrinhasVideos(video.currentTime / video.duration);
      }
      moldeVideosEstado.raf = window.requestAnimationFrame(acompanhar);
    };
    acompanhar();
    /* Rede de seguranca so enquanto reproduz: se 'ended' nao
       disparar, passa pelo tempo restante do proprio video. */
    var agendarFim = function () {
      if (molde.hidden || moldeVideosEstado.atual !== atual ||
          video.paused) return;
      var restante = video.duration && isFinite(video.duration)
        ? Math.max(600, (video.duration - video.currentTime) * 1000 + 800)
        : 12000;
      moldeVideosEstado.timer = window.setTimeout(function () {
        if (!molde.hidden && moldeVideosEstado.atual === atual &&
            !video.paused) {
          avancarSequenciaVideos(1);
        }
      }, restante);
    };
    if (video.readyState >= 1) agendarFim();
    else video.addEventListener("loadedmetadata", agendarFim, { once: true });
  }
  function irSequenciaVideos(indice) {
    var total = moldeVideosEstado.sequencias.length;
    if (!total) return;
    var molde = $("#molde-videos");
    if (molde && moldeVideosEstado.produto) {
      molde.style.setProperty("--fundo-video-peca",
        fundoVideoPeca(moldeVideosEstado.produto));
    }
    moldeVideosEstado.rolagemProgramaticaAte = Date.now() + 650;
    moldeVideosEstado.atual = Math.max(0, Math.min(total - 1, indice));
    var trilho = $("[data-molde-videos-trilho]");
    if (trilho) {
      trilho.scrollTo({ left: moldeVideosEstado.atual * trilho.clientWidth,
        behavior: semAnimacao() ? "auto" : "smooth" });
    }
    tocarSequenciaVideos();
  }
  function avancarSequenciaVideos(delta) {
    var proxima = moldeVideosEstado.atual + delta;
    if (proxima >= moldeVideosEstado.sequencias.length ||
        proxima < 0) {
      /* Acabaram as sequencias deste item: a setinha (e o fim
         automatico) vai para o proximo item; a anterior volta
         ao item anterior, na ultima sequencia dele. Nao fecha. */
      irItemVideosVizinho(delta > 0 ? 1 : -1);
      return;
    }
    irSequenciaVideos(proxima);
  }
  function irItemVideosVizinho(delta) {
    var itens = listaVideosValidos().filter(function (item) {
      return (item.dados.tipo === "achadinho") ===
        (moldeVideosEstado.dados.tipo === "achadinho");
    });
    if (!itens.length || !moldeVideosEstado.dados) return;
    var pos = -1;
    itens.forEach(function (item, i) {
      if (item.dados.id === moldeVideosEstado.dados.id) pos = i;
    });
    if (pos === -1) return;
    var destino = itens[(pos + delta + itens.length) % itens.length];
    /* O carrossel de tras so passa junto depois que o item foi
       reproduzido ate o fim (ou a pessoa trocou na setinha). */
    var estadoTrilho = moldeVideosEstado.dados.tipo === "achadinho"
      ? videosAchadinhosEstado : videosEstado;
    if (estadoTrilho.irPara && estadoTrilho.trilho &&
        estadoTrilho.trilho.isConnected) {
      estadoTrilho.irPara(delta > 0 ? 1 : -1);
    }
    var seqs = Array.isArray(destino.dados.sequencias) &&
        destino.dados.sequencias.length
      ? destino.dados.sequencias.length : 1;
    abrirMoldeVideos(destino.dados.id,
      delta < 0 ? seqs - 1 : 0, true);
  }
  function atualizarBotaoSomVideos() {
    var botao = $('[data-acao="videos-som"]');
    if (!botao) return;
    botao.textContent = moldeVideosEstado.som ? "🔊" : "🔇";
    botao.setAttribute("aria-pressed",
      moldeVideosEstado.som ? "true" : "false");
    botao.setAttribute("aria-label",
      moldeVideosEstado.som ? "Desativar som" : "Ativar som");
  }
  function abrirMoldeVideos(videoId, sequenciaInicial, manterSom) {
    var molde = $("#molde-videos");
    if (!molde) return;
    var dados = null;
    listaVideosValidos().forEach(function (item) {
      if (item.dados.id === videoId) dados = item.dados;
    });
    if (!dados) return;
    var produto = buscarProduto(dados.tipo === "achadinho"
      ? "achadinho" : "proprio", dados.produtoId);
    var sequencias = Array.isArray(dados.sequencias) && dados.sequencias.length
      ? dados.sequencias
      : [{ titulo: dados.titulo || "", video: dados.video || "",
           poster: dados.poster || "" }];
    moldeVideosEstado.autorizado = false;
    moldeVideosEstado.reproduzindo = false;
    moldeVideosEstado.abertoEm = Date.now();
    moldeVideosEstado.dados = dados;
    moldeVideosEstado.produto = produto;
    moldeVideosEstado.sequencias = sequencias;
    moldeVideosEstado.atual = Math.max(0, Math.min(
      sequencias.length - 1, sequenciaInicial || 0));
    /* Abre na tela cheia PAUSADO, esperando a pessoa clicar no
       video para reproduzir (som ligado para esse clique; se o
       navegador barrar o som, cai para mudo e continua). */
    if (!manterSom) moldeVideosEstado.som = true;
    var titulo = $("[data-molde-videos-titulo]");
    if (titulo) titulo.textContent = produto ? produto.nome : "Vídeos da peça";
    var barrinhas = $("[data-molde-videos-barrinhas]");
    if (barrinhas) {
      barrinhas.innerHTML = sequencias.map(function () {
        return '<span class="molde-videos__barrinha"><span></span></span>';
      }).join("");
    }
    var trilho = $("[data-molde-videos-trilho]");
    trilho.innerHTML = sequencias.map(function (seq, i) {
      var poster = seq.poster || dados.poster ||
        (produto ? produto.imagem : "") || "";
      /* Sequencia de imagem (pose do mesmo item): foto cover
         ponta a ponta, SEM selo "em breve"; a barrinha anda
         sozinha e avanca (tocarSequenciaVideos). So sequencia
         sem video E sem imagem mostra o selo. */
      var midia = seq.video
        ? '<video class="molde-videos__midia" preload="metadata" playsinline' +
          (poster ? ' poster="' + escaparHTML(poster) + '"' : "") +
          ' src="' + escaparHTML(seq.video) + '"></video>' +
          '<button type="button" class="video-card__play molde-videos__play"' +
          ' data-molde-videos-play aria-label="Reproduzir vídeo"></button>'
        : seq.imagem
          ? '<span class="molde-videos__placeholder">' +
            '<img src="' + escaparHTML(seq.imagem) +
            '" alt="" loading="lazy" decoding="async"></span>'
          : '<span class="molde-videos__placeholder">' +
            (poster ? '<img src="' + escaparHTML(poster) +
              '" alt="" loading="lazy" decoding="async">' : "") +
            '<span class="video-card__em-breve">em breve</span>' +
            '</span>';
      return '<div class="molde-videos__item">' + midia +
        '<p class="molde-videos__legenda">' +
        escaparHTML(seq.titulo || ("Sequência " + (i + 1))) +
        " · " + (i + 1) + "/" + sequencias.length + "</p></div>";
    }).join("");
    $$("video", trilho).forEach(function (vd) {
      vd.addEventListener("ended", function () {
        atualizarPlayMoldeVideos();
        if (moldeVideosEstado.reproduzindo) avancarSequenciaVideos(1);
      });
      vd.addEventListener("error", function () {
        window.setTimeout(function () { avancarSequenciaVideos(1); }, 2500);
      }, true);
      vd.addEventListener("click", function () {
        /* Clique que abriu o molde nao pode atravessar e iniciar
           o video: nos primeiros instantes, o play fica visivel
           esperando o clique da pessoa dentro do molde. */
        if (Date.now() - moldeVideosEstado.abertoEm < 500) return;
        alternarReproducaoMoldeVideos(vd);
      });
      vd.addEventListener("playing", atualizarPlayMoldeVideos);
      vd.addEventListener("play", atualizarPlayMoldeVideos);
      vd.addEventListener("pause", atualizarPlayMoldeVideos);
    });
    $$("[data-molde-videos-play]", trilho).forEach(function (botao) {
      botao.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (Date.now() - moldeVideosEstado.abertoEm < 500) return;
        var item = botao.closest ? botao.closest(".molde-videos__item") : null;
        var vd = item ? $("video", item) : null;
        if (vd) alternarReproducaoMoldeVideos(vd);
      });
    });
    atualizarPlayMoldeVideos();
    /* Faixa do produto + ações sincronizadas com o vídeo aberto. */
    var caixaProduto = $("[data-molde-videos-produto]");
    var caixaAcoes = $("[data-molde-videos-acoes]");
    if (produto && caixaProduto) {
      caixaProduto.innerHTML =
        '<img class="molde-videos__produto-mini" src="' +
          escaparHTML(produto.imagem || dados.poster || "") +
          '" alt="" loading="lazy" decoding="async">' +
        '<span class="molde-videos__produto-texto">' +
          '<span class="molde-videos__produto-nome">' +
            escaparHTML(produto.nome) + "</span>" +
          '<span class="molde-videos__produto-precos">' +
            faixaPrecoVideoHTML(produto) + "</span></span>" +
        '<button type="button" class="molde-videos__ver-produto" ' +
          'data-acao="videos-ver-produto">Ver produto →</button>';
    }
    if (produto && caixaAcoes) {
      var gostou = ehFavorito(produto.tipo, produto.id);
      caixaAcoes.innerHTML =
        '<button type="button" class="molde-videos__acao molde-videos__gostei' +
          (gostou ? " ativo" : "") + '" data-acao="favoritar" data-tipo="' +
          produto.tipo + '" data-id="' + escaparHTML(produto.id) +
          '" aria-pressed="' + (gostou ? "true" : "false") +
          '" aria-label="' + (gostou ? "Remover dos favoritos: " :
            "Favoritar: ") + escaparHTML(produto.nome) + '">' +
          '<span class="favorite-heart__glyph" aria-hidden="true">' +
          (gostou ? "♥" : "♡") + "</span></button>" +
        '<a class="molde-videos__acao" target="_blank" rel="noopener" href="' +
          escaparHTML(linkWhatsApp("Olá! Vi o vídeo de \"" + produto.nome +
            "\" na loja e quero saber mais.")) +
          '" aria-label="Falar no WhatsApp sobre ' +
          escaparHTML(produto.nome) + '">💬</a>' +
        '<button type="button" class="molde-videos__acao" ' +
          'data-acao="videos-compartilhar" aria-label="Compartilhar ' +
          escaparHTML(produto.nome) + '">↗</button>';
    }
    trilho.scrollLeft = moldeVideosEstado.atual * (trilho.clientWidth || 0);
    var rolando = false;
    trilho.onscroll = function () {
      if (Date.now() < moldeVideosEstado.rolagemProgramaticaAte) return;
      if (rolando) return;
      rolando = true;
      window.requestAnimationFrame(function () {
        rolando = false;
        var largura = trilho.clientWidth || 1;
        var atual = Math.round(trilho.scrollLeft / largura);
        if (atual !== moldeVideosEstado.atual &&
            atual >= 0 && atual < sequencias.length) {
          moldeVideosEstado.atual = atual;
          tocarSequenciaVideos();
        }
      });
    };
    /* Arrastar alem da borda: na ultima sequencia, arrastar para
       a esquerda vai ao proximo item; na primeira, para a direita
       volta ao item anterior (igual as setinhas). */
    var arrastoInicioX = null;
    trilho.onpointerdown = function (ev) { arrastoInicioX = ev.clientX; };
    trilho.onpointerup = function (ev) {
      if (arrastoInicioX === null) return;
      var dx = ev.clientX - arrastoInicioX;
      arrastoInicioX = null;
      if (moldeVideosEstado.atual >= sequencias.length - 1 && dx < -70) {
        irItemVideosVizinho(1);
      } else if (moldeVideosEstado.atual <= 0 && dx > 70) {
        irItemVideosVizinho(-1);
      }
    };
    molde.classList.toggle("molde-videos--shopee",
      !!(produto && produto.tipo === "achadinho"));
    molde.hidden = false;
    document.body.classList.add("sem-rolagem");
    molde.classList.remove("molde-entrando");
    void molde.offsetWidth;
    molde.classList.add("molde-entrando");
    atualizarBotaoSomVideos();
    tocarSequenciaVideos();
    window.requestAnimationFrame(function () {
      if (!moldeVideosEstado.autorizado) {
        $$("video", trilho).forEach(function (vd) { vd.pause(); });
      }
      atualizarPlayMoldeVideos();
    });
    var fechar = $(".molde-videos__fechar", molde);
    if (fechar) fechar.focus({ preventScroll: true });
  }
  function fecharMoldeVideos() {
    var molde = $("#molde-videos");
    if (!molde || molde.hidden) return;
    pararMoldeVideosTimers();
    moldeVideosEstado.reproduzindo = false;
    moldeVideosEstado.autorizado = false;
    $$("video", molde).forEach(function (vd) { vd.pause(); });
    molde.hidden = true;
    document.body.classList.remove("sem-rolagem");
  }
  function compartilharVideoProduto() {
    var produto = moldeVideosEstado.produto;
    if (!produto) return;
    /* Shopee: compartilha o link de afiliado guardado no painel
       (produto.url), nunca um link novo. Loja própria: link do produto. */
    var url = produto.tipo === "achadinho" && produto.url &&
        /^https?:\/\//i.test(produto.url)
      ? produto.url
      : urlCompartilhavel("#produto-" + produto.tipo + "-" + produto.id);
    var texto = produto.nome + " — " + precoTexto(produto);
    if (navigator.share) {
      navigator.share({ title: produto.nome, text: texto, url: url })
        .catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        mostrarToast("Link copiado.");
      }).catch(function () {
        window.open("https://wa.me/?text=" +
          encodeURIComponent(texto + "\n" + url), "_blank", "noopener");
      });
      return;
    }
    window.open("https://wa.me/?text=" +
      encodeURIComponent(texto + "\n" + url), "_blank", "noopener");
  }

  /* --------------------------------- Carrinho ------------------------------- */

  function adicionarAoCarrinho(produto, tamanho, cor, quantidade) {
    var chave = chaveItem(produto.id, tamanho, cor);
    var existente = null;
    estado.carrinho.forEach(function (item) {
      if (item.chave === chave) existente = item;
    });
    if (existente) {
      existente.quantidade = Math.min(
        QUANTIDADE_MAXIMA, existente.quantidade + quantidade);
    } else {
      estado.carrinho.push({
        chave: chave,
        tipo: "proprio",
        id: produto.id,
        nome: produto.nome,
        preco: precoVariacao(produto, tamanho, cor),
        emoji: produto.emoji,
        gradiente: produto.gradiente,
        imagem: produto.imagem,
        tamanho: tamanho || null,
        cor: cor || null,
        quantidade: Math.min(QUANTIDADE_MAXIMA, quantidade)
      });
    }
    persistirCarrinho();
    atualizarContadores();
    renderizarCarrinho();
  }

  /* Seleção obrigatória: diz exatamente o que falta (cor, tamanho
     ou os dois) e NÃO adiciona. Indisponível também bloqueia. */
  function faltandoEscolhas(produto, cor, tamanho) {
    var falta = [];
    if (produto.cores.length && !cor) falta.push("a cor");
    if (produto.tamanhos.length && !tamanho) falta.push("o tamanho");
    if (falta.length) {
      return "Falta escolher " + falta.join(" e ") +
        " para adicionar ao carrinho.";
    }
    var corObj = produto.cores.filter(function (c) {
      return c.nome === cor;
    })[0];
    if (cor && corObj && !corObj.disponivel) {
      return "A cor " + cor + " está indisponível. Escolha outra cor.";
    }
    var tamObj = produto.tamanhos.filter(function (t) {
      return t.nome === tamanho;
    })[0];
    if (tamanho && tamObj && !tamObj.disponivel) {
      return "O tamanho " + tamanho +
        " está indisponível. Escolha outro tamanho.";
    }
    return null;
  }

  function confirmarAdicao() {
    var produto = estado.modalProduto;
    if (!produto || produto.tipo !== "proprio") return; // achadinho nunca entra no carrinho
    var falta = faltandoEscolhas(produto, estado.modalCor, estado.modalTamanho);
    if (falta) { erroModal(falta); return; }
    adicionarAoCarrinho(produto, estado.modalTamanho, estado.modalCor,
      estado.modalQuantidade);
    abrirSacolaAposAdicionar(); /* sacola desliza da direita */
  }

  /* Sacola deslizando da direita ao adicionar (pedido do Edvaldo):
     a gaveta ja entra com translateX(105%) -> 0 (styles.css); aqui
     so abrimos a sacola no lugar do mini-resumo. Vindo da tela do
     produto, a sacola SUBSTITUI o produto na pilha: Voltar sai
     direto para a tela de onde a pessoa entrou no item. */
  function abrirSacolaAposAdicionar() {
    fecharMiniResumo();
    if (!aplicandoTela && telaAtualEh("produto")) {
      substituirTelaAtual({ tipo: "carrinho" });
    } else {
      abrirCarrinho();
    }
  }

  var miniResumoTimer = null;
  function mostrarMiniResumo(nomeProduto) {
    var caixa = $("#mini-resumo");
    if (!caixa) {
      caixa = criarElemento("div", "mini-resumo", "mini-resumo");
      caixa.setAttribute("role", "status");
      document.body.appendChild(caixa);
    }
    caixa.innerHTML =
      "<p><strong>Adicionado à sacola</strong> · " + escaparHTML(nomeProduto) +
      "<br>Subtotal da Loja Própria: <strong>" +
      formatarPreco(subtotalCarrinho()) + "</strong> (" +
      totalItensCarrinho() + (totalItensCarrinho() === 1 ? " item" : " itens") +
      ")</p>" +
      '<div class="mini-resumo__acoes">' +
      '<button type="button" class="button button--primary" data-acao="mini-ver-sacola">Ver sacola</button>' +
      '<button type="button" class="button button--ghost" data-acao="mini-continuar">Continuar comprando</button>' +
      "</div>";
    caixa.hidden = false;
    abrirPainelVisual(caixa);
    window.clearTimeout(miniResumoTimer);
    miniResumoTimer = window.setTimeout(fecharMiniResumo, 7000);
  }
  function fecharMiniResumo() {
    var caixa = $("#mini-resumo");
    if (caixa) fecharPainelVisual(caixa);
  }

  function validarEscolhasModal() {
    var produto = estado.modalProduto;
    if (!produto || produto.tipo !== "proprio") return null;
    var falta = faltandoEscolhas(produto, estado.modalCor, estado.modalTamanho);
    if (falta) { erroModal(falta); return null; }
    return produto;
  }
  function pedirAgoraWhatsApp() {
    var produto = validarEscolhasModal();
    if (!produto) return;
    var detalhes = [];
    if (estado.modalTamanho) detalhes.push("tamanho " + estado.modalTamanho);
    if (estado.modalCor) detalhes.push("cor " + estado.modalCor);
    var preco = precoVariacao(produto, estado.modalTamanho, estado.modalCor);
    var mensagem = "Olá! Quero pedir agora: " + produto.nome +
      (detalhes.length ? " (" + detalhes.join(", ") + ")" : "") +
      " — " + estado.modalQuantidade + " x " + formatarPreco(preco) +
      " = " + formatarPreco(preco * estado.modalQuantidade) +
      ". Pode me passar o frete e as formas de pagamento? Obrigada!";
    mostrarToast("Abrindo o WhatsApp… isso ainda não confirma o pedido.");
    window.open(linkWhatsApp(mensagem), "_blank", "noopener");
  }
  function adicionarConjunto() {
    var produto = validarEscolhasModal();
    if (!produto || !produto.conjuntoPar) return;
    var par = buscarProduto("proprio", produto.conjuntoPar);
    if (!par) return;
    if (par.tamanhos.length && !estado.conjuntoTamanho) {
      erroModal("Escolha o tamanho da peça que completa o conjunto. 👙");
      return;
    }
    if (par.cores.length && !estado.conjuntoCor) {
      erroModal("Escolha a cor da peça que completa o conjunto. 🎨");
      return;
    }
    adicionarAoCarrinho(produto, estado.modalTamanho, estado.modalCor,
      estado.modalQuantidade);
    adicionarAoCarrinho(par, estado.conjuntoTamanho, estado.conjuntoCor, 1);
    abrirSacolaAposAdicionar(); /* sacola desliza da direita */
  }
  function urlCompartilhavel(hash) {
    /* Caminho relativo resolvido pelo navegador: funciona em arquivo
       local, preview privado e site publicado, sem URL fixa do repo. */
    return window.location.href.split("#")[0] + hash;
  }
  function compartilharProduto() {
    var produto = estado.modalProduto;
    if (!produto) return;
    var url = urlCompartilhavel("#produto-" + produto.tipo + "-" + produto.id);
    var texto = produto.nome + " — " + precoTexto(produto) +
      (produto.tipo === "achadinho" ? " (Achadinho da Shopee)" : " (Loja Própria)");
    if (navigator.share) {
      navigator.share({ title: produto.nome, text: texto, url: url })
        .catch(function () { /* pessoa cancelou: nada a fazer */ });
      return;
    }
    window.open("https://wa.me/?text=" +
      encodeURIComponent(texto + "\n" + url), "_blank", "noopener");
  }

  /* Pulso suave so no elemento tocado (botao -/+, numero, preco da
     linha): escala leve, sem opacity, sem piscar a lista. Reinicia
     limpo em toques seguidos e se remove ao terminar. */
  function pulsoQuantidade(elemento) {
    if (!elemento) return;
    elemento.classList.remove("qtd-pulso");
    void elemento.offsetWidth; /* reinicia a animacao sem salto */
    elemento.classList.add("qtd-pulso");
    elemento.addEventListener("animationend", function limpar() {
      elemento.classList.remove("qtd-pulso");
      elemento.removeEventListener("animationend", limpar);
    });
  }

  function alterarQuantidadeItem(chave, delta, botao) {
    var item = null;
    estado.carrinho.forEach(function (candidato) {
      if (candidato.chave === chave) item = candidato;
    });
    if (!item) return;
    var nova = Math.min(QUANTIDADE_MAXIMA,
      Math.max(1, item.quantidade + delta));
    var mudou = nova !== item.quantidade;
    item.quantidade = nova;
    persistirCarrinho();
    atualizarContadores();

    /* Sem re-render da sacola (era a piscada relatada: innerHTML
       recriava todos os itens e imagens a cada toque no +).
       Atualiza so a linha tocada + resumo/totais; os outros itens,
       imagens e a rolagem ficam exatamente como estavam. */
    var linha = null;
    if (el.itensCarrinho) {
      $$("[data-cart-item]", el.itensCarrinho).forEach(function (no) {
        if (no.getAttribute("data-chave") === chave) linha = no;
      });
    }
    if (!linha) { renderizarCarrinho(); return; }
    var valor = $(".quantidade-valor", linha);
    var totalLinha = $(".item-total", linha);
    if (valor) valor.textContent = String(item.quantidade);
    if (totalLinha) {
      totalLinha.textContent = formatarPreco(item.preco * item.quantidade);
    }
    atualizarResumoCarrinho();
    pulsoQuantidade(botao || null);
    if (mudou) {
      pulsoQuantidade(valor);
      pulsoQuantidade(totalLinha);
    }
  }

  function removerItem(chave) {
    estado.carrinho = estado.carrinho.filter(function (item) {
      return item.chave !== chave;
    });
    estado.carrinhoAchadinhos = estado.carrinhoAchadinhos.filter(function (item) {
      return item.chave !== chave;
    });
    persistirCarrinho();
    atualizarContadores();
    renderizarCarrinho();
    mostrarToast("Item removido do carrinho.");
  }

  /* Resumo da sacola (subtotal, total, desconto, contagem, frete):
     so textos/largura da barra, nenhum item recriado. Usado pelo
     render completo e pela troca de quantidade sem piscada. */
  function atualizarResumoCarrinho() {
    var vazio = estado.carrinho.length === 0 &&
      estado.carrinhoAchadinhos.length === 0;
    var extrasSacola = $("[data-sacola-extras]", el.drawer);
    if (extrasSacola) extrasSacola.hidden = estado.carrinho.length === 0;
    if (el.carrinhoVazio) el.carrinhoVazio.hidden = !vazio;
    if (el.msgFreteGratis) el.msgFreteGratis.hidden = vazio;
    if (el.barraFreteGratis && el.barraFreteGratis.parentElement) {
      el.barraFreteGratis.parentElement.hidden = vazio;
    }
    if (el.rodapeCarrinho) el.rodapeCarrinho.hidden = vazio;
    if (el.btnFinalizar) el.btnFinalizar.disabled = vazio;
    var subtotal = subtotalCarrinho();
    if (el.subtotal) el.subtotal.textContent = formatarPreco(subtotal);
    if (el.totalCarrinho) el.totalCarrinho.textContent = formatarPreco(totalCarrinho());
    var linhaDesconto = $("[data-linha-desconto]", el.drawer);
    if (linhaDesconto) {
      var desconto = descontoCupom();
      linhaDesconto.hidden = desconto <= 0;
      var campoDesconto = $("[data-cart-desconto]", el.drawer);
      if (campoDesconto) campoDesconto.textContent = "− " + formatarPreco(desconto);
      var nomeCupom = $("[data-cupom-nome]", el.drawer);
      if (nomeCupom) nomeCupom.textContent = estado.cupomAplicado
        ? "(" + estado.cupomAplicado + ")" : "";
    }
    if (el.contagemDrawer) {
      var totalItens = totalItensCarrinho();
      el.contagemDrawer.textContent = "(" + totalItens +
        (totalItens === 1 ? " item)" : " itens)");
    }
    /* Barra de progresso so sobre a Loja Propria; metas de EXEMPLO,
       a confirmar pela dona. Achadinho nunca entra nessa conta. */
    if (el.msgFreteGratis) {
      el.msgFreteGratis.textContent = subtotal >= META_BRINDE
        ? "Você atingiu frete grátis e brinde (exemplo — confirmar) 🎉"
        : subtotal >= META_FRETE_GRATIS
          ? "Frete grátis atingido (exemplo). Faltam " +
            formatarPreco(META_BRINDE - subtotal) + " para o brinde (exemplo)."
          : "Faltam " + formatarPreco(META_FRETE_GRATIS - subtotal) +
            " para frete grátis e " + formatarPreco(META_BRINDE - subtotal) +
            " para o brinde (exemplo — confirmar).";
    }
    if (el.barraFreteGratis) {
      el.barraFreteGratis.style.width =
        Math.min(100, Math.round(subtotal / META_BRINDE * 100)) + "%";
    }
  }

  function renderizarCarrinho(chaveAnimar) {
    var restaurarFocoCarrinho = capturarFoco(el.drawer);
    atualizarResumoCarrinho();

    var htmlProprios = estado.carrinho.length
      ? '<h3 class="sacola-grupo-titulo">Da nossa loja · pedido no WhatsApp</h3>' +
        '<ul class="cart-items">' +
        estado.carrinho.map(function (item, indiceItem) {
      var detalhes = [];
      if (item.tamanho) detalhes.push("Tamanho: " + item.tamanho);
      if (item.cor) detalhes.push("Cor: " + item.cor);
      var estilo = item.gradiente
        ? ' style="background:' + escaparHTML(item.gradiente) + '"' : "";
      var visual = item.imagem
        ? '<img src="' + escaparHTML(item.imagem) + '" alt="">'
        : '<span aria-hidden="true">' + escaparHTML(item.emoji || "🛍️") + "</span>";
      var animarItem = !chaveAnimar || chaveAnimar === item.chave;
      return '<div class="item-carrinho cart-item' + (animarItem ? " item-entrando" : "") + '"' +
        (animarItem ? estiloEntrada(indiceItem) : "") +
        ' data-cart-item data-chave="' + escaparHTML(item.chave) + '">' +
        '<div class="item-visual" data-fundo-item="' +
          escaparHTML(item.id) + '"' + estilo + ">" + visual + "</div>" +
        '<div class="item-info">' +
          '<strong class="item-nome item-carrinho-nome">' + escaparHTML(item.nome) + "</strong>" +
          (detalhes.length
            ? '<span class="item-detalhes item-carrinho-detalhe">' + escaparHTML(detalhes.join(" • ")) + "</span>" : "") +
          '<span class="item-preco-unitario">' + formatarPreco(item.preco) + " cada</span>" +
          '<div class="seletor-quantidade quantidade-controle item-quantidade">' +
            '<button type="button" data-acao="item-diminuir" data-action="decrease-quantity" data-chave="' +
              escaparHTML(item.chave) + '" aria-label="Diminuir quantidade de ' +
              escaparHTML(item.nome) + '">−</button>' +
            '<span class="quantidade-valor">' + item.quantidade + "</span>" +
            '<button type="button" data-acao="item-aumentar" data-action="increase-quantity" data-chave="' +
              escaparHTML(item.chave) + '" aria-label="Aumentar quantidade de ' +
              escaparHTML(item.nome) + '">+</button>' +
          "</div>" +
        "</div>" +
        '<div class="item-lateral">' +
          '<strong class="item-total item-carrinho-preco">' +
            formatarPreco(item.preco * item.quantidade) + "</strong>" +
          '<button type="button" class="btn-remover-item item-remover" data-acao="item-remover" data-action="remove-cart-item" ' +
            'data-chave="' + escaparHTML(item.chave) + '">Remover</button>' +
          '<button type="button" class="btn-guardar-depois" data-acao="guardar-depois" ' +
            'data-chave="' + escaparHTML(item.chave) + '">Guardar para depois</button>' +
        "</div></div>";
        }).join("") + "</ul>"
      : "";
    var htmlAchadinhos = estado.carrinhoAchadinhos.length
      ? '<h3 class="sacola-grupo-titulo sacola-grupo-titulo--shopee">' +
        "Achadinhos da Shopee salvos</h3>" +
        '<p class="sacola-grupo-aviso">Estes itens não entram no total da ' +
        "nossa loja: a compra é feita na Shopee, que define preço, frete, " +
        "prazo e troca.</p>" +
        '<ul class="cart-items">' +
        estado.carrinhoAchadinhos.map(function (item) {
          var href = item.url && /^https?:\/\//i.test(item.url) ? item.url : "https://shopee.com.br";
          var visual = item.imagem
            ? '<img src="' + escaparHTML(item.imagem) + '" alt="">'
            : '<span aria-hidden="true">' + escaparHTML(item.emoji || "🛍️") + "</span>";
          return '<div class="item-carrinho cart-item item-achadinho-salvo" data-cart-item data-chave="' +
            escaparHTML(item.chave) + '">' +
            '<div class="item-visual" data-fundo-item="' +
              escaparHTML(item.id) + '">' + visual + "</div>" +
            '<div class="item-info"><strong class="item-nome">' +
            escaparHTML(item.nome) + "</strong>" +
            '<span class="item-preco-unitario">' +
            formatarPreco(item.preco) + " (referência Shopee)</span>" +
            '<a class="btn-ver-oferta btn btn-achadinho" href="' +
            escaparHTML(href) + '" target="_blank" ' +
            'rel="sponsored noopener noreferrer"><svg class="icon btn-shopee-icone" aria-hidden="true"><use href="#icon-shopee-branca"/></svg><span class="btn-shopee-texto">Ver na Shopee</span><span class="btn-shopee-seta" aria-hidden="true">↗</span></a></div>' +
            '<div class="item-lateral">' +
            '<button type="button" class="btn-remover-item item-remover" data-acao="item-remover" ' +
            'data-chave="' + escaparHTML(item.chave) + '">Remover</button>' +
            "</div></div>";
        }).join("") + "</ul>"
      : "";
    el.itensCarrinho.innerHTML = htmlProprios + htmlAchadinhos;
    restaurarFocoCarrinho();
  }

  function mostrarOverlay(mostrar) {
    if (mostrar) {
      abrirPainelVisual(el.overlay);
      el.overlay.classList.add("visivel");
    } else {
      el.overlay.classList.remove("visivel");
      fecharPainelVisual(el.overlay);
    }
  }

  function abrirCarrinho() {
    if (!aplicandoTela && !telaAtualEh("carrinho")) {
      empurrarTela({ tipo: "carrinho" });
      return;
    }
    renderizarCarrinho();
    var fechar = $("#btn-fechar-carrinho", el.drawer) ||
      $('[data-action="close-cart"]', el.drawer);
    abrirPainelVisual(el.drawer, fechar);
    sincronizarOverlay();
  }

  function fecharCarrinho() {
    if (!aplicandoTela && telaAtualEh("carrinho")) { voltarTela(); return; }
    fecharPainelVisual(el.drawer);
    sincronizarOverlay();
  }

  /* ------------------------- Finalizar pelo WhatsApp ------------------------ */

  function montarMensagemPedido() {
    var linhas = ["Olá! Quero fazer um pedido na loja 💗", ""];
    estado.carrinho.forEach(function (item, indice) {
      var detalhes = [];
      if (item.tamanho) detalhes.push("tamanho " + item.tamanho);
      if (item.cor) detalhes.push("cor " + item.cor);
      linhas.push((indice + 1) + ". " + item.nome +
        (detalhes.length ? " (" + detalhes.join(", ") + ")" : ""));
      linhas.push("   " + item.quantidade + " x " + formatarPreco(item.preco) +
        " = " + formatarPreco(item.preco * item.quantidade));
    });
    linhas.push("", "Subtotal: " + formatarPreco(subtotalCarrinho()));
    if (descontoCupom() > 0) {
      linhas.push("Cupom " + estado.cupomAplicado + ": − " +
        formatarPreco(descontoCupom()));
      linhas.push("Total estimado: " + formatarPreco(totalCarrinho()));
    }
    if (estado.embalagemDiscreta) {
      linhas.push("Embalagem discreta, sem nome da loja por fora, por favor.");
    }
    if (estado.embalagemPresente) {
      linhas.push("É presente: esconder o preço, por favor." +
        (estado.mensagemCartao
          ? " Mensagem do cartão: \"" + estado.mensagemCartao + "\"" : ""));
    }
    linhas.push("Pode me passar o frete e as formas de pagamento? Obrigada!");
    return linhas.join("\n");
  }

  function finalizarPeloWhatsApp() {
    if (!estado.carrinho.length) {
      mostrarToast(estado.carrinhoAchadinhos.length
        ? "Achadinhos são comprados na Shopee, não por aqui."
        : "Sua sacola está vazia.", true);
      return;
    }
    var url = "https://wa.me/" + WHATSAPP_NUMERO +
      "?text=" + encodeURIComponent(montarMensagemPedido());
    // Aviso explícito: abrir o WhatsApp não confirma o pedido.
    if (el.avisoWhatsApp) el.avisoWhatsApp.classList.add("destaque");
    mostrarToast("Abrindo o WhatsApp… lembre: isso ainda não confirma o " +
      "pedido — envie a mensagem e aguarde a resposta da loja.");
    window.open(url, "_blank", "noopener");
  }

  /* -------------------------------- Newsletter ------------------------------ */

  function emailValido(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
  }

  function ligarNewsletter() {
    $$("#form-newsletter, #newsletter-form, .form-newsletter, [data-newsletter]").forEach(function (form) {
      form.addEventListener("submit", function (evento) {
        evento.preventDefault();
        var campo = $("#newsletter-email", form) ||
          $('input[type="email"]', form) || $("input", form);
        var feedback = $("#newsletter-feedback", form) ||
          $(".newsletter__feedback", form) ||
          $(".newsletter-feedback", form) ||
          $("[data-newsletter-feedback]", form) ||
          primeiro(["#newsletter-feedback", ".newsletter-feedback"]);
        var email = campo ? campo.value.trim() : "";
        function responder(mensagem, erro) {
          if (feedback) {
            feedback.textContent = mensagem;
            feedback.classList.toggle("erro", !!erro);
            feedback.classList.toggle("sucesso", !erro);
            feedback.hidden = false;
          }
          mostrarToast(mensagem, erro);
        }
        if (!emailValido(email)) {
          if (campo) {
            campo.setAttribute("aria-invalid", "true");
            campo.focus();
          }
          responder("Confira o e-mail: parece que falta algo (ex.: voce@email.com).", true);
          return;
        }
        if (campo) {
          campo.removeAttribute("aria-invalid");
          campo.value = "";
        }
        responder("Prontinho! Você entrou para a lista de novidades e ofertas. 💌", false);
      });
    });
  }

  /* -------------------------------- Menu mobile ----------------------------- */

  function alternarMenuVisual(deveAbrir, rolagemMenu) {
    if (!el.menu) return;
    if (deveAbrir) {
      /* Menu rola inteiro; pagina de tras travada. Reabre na posicao
         guardada quando volta de categoria/desejos/painel. */
      var fecharMenu = $('[data-action="close-mobile-menu"]', el.menu);
      abrirPainelVisual(el.menu, fecharMenu);
      el.menu.scrollTop = rolagemMenu || 0;
    } else {
      fecharPainelVisual(el.menu);
    }
    el.botoesMenu.forEach(function (botao) {
      botao.setAttribute("aria-expanded", deveAbrir ? "true" : "false");
    });
    sincronizarOverlay();
  }
  function alternarMenu(abrir) {
    if (!el.menu) return;
    var deveAbrir = typeof abrir === "boolean"
      ? abrir : !painelAberto(el.menu);
    if (deveAbrir) {
      if (!aplicandoTela && !telaAtualEh("menu")) {
        empurrarTela({ tipo: "menu" });
        return;
      }
      alternarMenuVisual(true, 0);
    } else if (!aplicandoTela && telaAtualEh("menu")) {
      voltarTela();
    } else {
      alternarMenuVisual(false);
    }
  }




  /* ------------------------------ Modal de contato ----------------------------- */

  function abrirContato() {
    if (!el.modalContato) return;
    if (!aplicandoTela && !telaAtualEh("contato")) {
      empurrarTela({ tipo: "contato" });
      return;
    }
    var fechar = $('[data-action="close-contact"]', el.modalContato);
    abrirPainelVisual(el.modalContato, fechar);
    sincronizarOverlay();
  }

  function fecharContato() {
    if (!el.modalContato) return;
    if (!aplicandoTela && telaAtualEh("contato")) { voltarTela(); return; }
    fecharPainelVisual(el.modalContato);
    sincronizarOverlay();
  }

  /* ------------------------------ Modal de busca ----------------------------- */

  function abrirBusca() {
    if (!el.modalBusca) { rolarParaCatalogo(); return; }
    if (!aplicandoTela && !telaAtualEh("busca")) {
      empurrarTela({ tipo: "busca" });
      return;
    }
    renderizarResultadosBusca();
    var campo = $("#search-input", el.modalBusca);
    abrirPainelVisual(el.modalBusca, campo);
    sincronizarOverlay();
  }

  function fecharBusca() {
    if (!el.modalBusca) return;
    if (!aplicandoTela && telaAtualEh("busca")) { voltarTela(); return; }
    fecharPainelVisual(el.modalBusca);
    sincronizarOverlay();
  }

  /* ------------- Busca completa: sinonimos e tolerancia ------------- */
  var SINONIMOS_BUSCA = {
    sutia: ["sutia", "top", "bojo"], sutien: ["sutia"], soutien: ["sutia"],
    calcola: ["calcinha alta", "calcinha", "cintura alta"],
    calsinha: ["calcinha"], calcinha: ["calcinha"],
    fio: ["fio", "calcinha fio"], tanga: ["calcinha"],
    conjunto: ["conjunto", "lingerie"], lingerie: ["lingerie", "conjunto", "sutia", "calcinha"],
    pijama: ["pijama", "short doll"], camisola: ["camisola", "pijama"],
    robe: ["robe", "roupao"], roupao: ["robe"],
    body: ["body", "bodies"], bodi: ["body"],
    cinta: ["modelador", "cinta"], modelador: ["modelador", "body"],
    renda: ["renda"], cetim: ["cetim", "acetinado"], acetinado: ["acetinado", "cetim"],
    plus: ["plus size"], grande: ["plus size", "gg"],
    sembojo: ["sem bojo"], semaro: ["sem aro"],
    presente: ["presente", "presentear"], kit: ["kit"]
  };
  function distanciaEdicao(a, b) {
    var i, j, anterior, atual;
    if (Math.abs(a.length - b.length) > 1) return 2;
    anterior = [];
    for (j = 0; j <= b.length; j++) anterior[j] = j;
    for (i = 1; i <= a.length; i++) {
      atual = [i];
      for (j = 1; j <= b.length; j++) {
        atual[j] = Math.min(anterior[j] + 1, atual[j - 1] + 1,
          anterior[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      }
      anterior = atual;
    }
    return anterior[b.length];
  }
  function textoBuscavel(produto) {
    return normalizar([produto.nome, produto.categoria, produto.descricao,
      produto.loja || "", produto.tipoPeca || "", produto.tecido || "",
      produto.bojo || "", produto.aro || "", produto.modeloCalcinha || "",
      produto.sustentacao || "", produto.plusSize ? "plus size" : "",
      (produto.ocasioes || []).join(" "),
      produto.tipo === "achadinho" ? "shopee achadinho" : "loja propria"
    ].join(" "));
  }
  function pontuarBusca(produto, termoBruto) {
    var termo = normalizar(termoBruto);
    if (!termo) return 0;
    var nome = normalizar(produto.nome);
    var texto = textoBuscavel(produto);
    var palavras = texto.split(/\s+/).filter(Boolean);
    var total = 0;
    var termos = termo.split(/\s+/).filter(Boolean);
    for (var i = 0; i < termos.length; i++) {
      var t = termos[i];
      var alternativas = [t].concat(SINONIMOS_BUSCA[t] || []);
      var melhor = -1;
      alternativas.forEach(function (alt) {
        var pontos = -1;
        if (nome.indexOf(alt) === 0) pontos = 0;
        else if (nome.split(/\s+/).some(function (palavra) {
          return palavra.indexOf(alt) === 0;
        })) pontos = 1;
        else if (nome.indexOf(alt) !== -1) pontos = 2;
        else if (texto.indexOf(alt) !== -1) pontos = 3;
        else if (alt.length >= 5 && palavras.some(function (palavra) {
          return distanciaEdicao(palavra, alt) <= 1;
        })) pontos = 4; /* erro simples de digitacao */
        if (pontos >= 0 && (melhor < 0 || pontos < melhor)) melhor = pontos;
      });
      if (melhor < 0) return -1;
      total += melhor;
    }
    return total;
  }
  function buscarProdutos(termo) {
    return produtosProprios.concat(achadinhos)
      .map(function (produto) {
        return { produto: produto, pontos: pontuarBusca(produto, termo) };
      })
      .filter(function (item) { return item.pontos >= 0; })
      .sort(function (a, b) {
        return a.pontos - b.pontos ||
          a.produto.nome.localeCompare(b.produto.nome, "pt-BR");
      });
  }
  function registrarBuscaRecente(termo) {
    var limpo = String(termo || "").trim();
    if (limpo.length < 2) return;
    var recentes = lerStorage(CHAVE_BUSCAS, []);
    if (!Array.isArray(recentes)) recentes = [];
    recentes = recentes.filter(function (r) {
      return normalizar(r) !== normalizar(limpo);
    });
    recentes.unshift(limpo);
    salvarStorage(CHAVE_BUSCAS, recentes.slice(0, 6));
  }
  function quisDizer(termo) {
    var candidatos = {};
    produtosProprios.concat(achadinhos).forEach(function (produto) {
      [produto.nome, produto.categoria, produto.tipoPeca || ""]
        .join(" ").split(/\s+/).forEach(function (palavra) {
          var limpa = normalizar(palavra).replace(/[^a-z0-9]/g, "");
          if (limpa.length >= 4) candidatos[limpa] = palavra;
        });
    });
    categorias.forEach(function (c) { candidatos[normalizar(c.nome)] = c.nome; });
    var alvo = normalizar(termo).split(/\s+/)[0] || "";
    var melhor = null, melhorDistancia = 3;
    Object.keys(candidatos).forEach(function (candidato) {
      var d = distanciaEdicao(candidato, alvo);
      if (d < melhorDistancia) {
        melhorDistancia = d; melhor = candidatos[candidato];
      }
    });
    return melhorDistancia <= 2 ? melhor : null;
  }

  function sugestaoBuscaHTML(produto, indice) {
    var foto = produto.imagem
      ? '<img src="' + escaparHTML(produto.imagem) + '" alt="" loading="lazy">'
      : '<span aria-hidden="true">' + escaparHTML(produto.emoji) + "</span>";
    /* Sugestao: foto + nome, SEM preco (pedido do Edvaldo). */
    return '<button type="button" class="resultado-busca item-entrando"' +
      estiloEntrada(indice) +
      ' data-acao="abrir-quickview" data-tipo="' + produto.tipo + '" data-id="' +
      escaparHTML(produto.id) + '">' +
      '<span class="resultado-busca__foto" data-fundo-item="' +
        escaparHTML(produto.id) + '">' + foto + "</span>" +
      '<span class="resultado-busca__texto">' +
        '<span class="resultado-busca__nome">' + escaparHTML(produto.nome) + "</span>" +
        '<span class="resultado-busca__meta">' +
          escaparHTML(produto.categoria || "") +
          (produto.tipo === "achadinho"
            ? " · Achadinho Shopee" : " · Da nossa loja") +
        "</span></span></button>";
  }
  function renderizarResultadosBusca() {
    $$("[data-search-term]").forEach(function (chip) {
      var ativo = normalizar(chip.getAttribute("data-search-term")) ===
        normalizar(estado.busca) && !!estado.busca.trim();
      chip.setAttribute("aria-pressed", ativo ? "true" : "false");
    });
    if (!el.resultadosBusca) return;
    var statusBusca = $("#search-results-status");
    var inicioBusca = $("[data-busca-inicio]");
    var termo = estado.busca.trim();
    if (!termo) {
      el.resultadosBusca.innerHTML = "";
      if (el.buscaVazia) el.buscaVazia.hidden = true;
      if (statusBusca) statusBusca.textContent = "";
      if (inicioBusca) {
        var recentes = lerStorage(CHAVE_BUSCAS, []);
        inicioBusca.innerHTML =
          (Array.isArray(recentes) && recentes.length
            ? '<p class="busca-inicio__titulo">Buscas recentes</p>' +
              '<div class="busca-inicio__chips">' + recentes.map(function (r) {
                return '<button type="button" class="search-chip" data-acao="busca-recente" data-termo="' +
                  escaparHTML(r) + '">' + escaparHTML(r) + "</button>";
              }).join("") +
              '<button type="button" class="search-chip search-chip--limpar" data-acao="limpar-buscas-recentes">Limpar</button></div>'
            : "");
      }
      return;
    }
    if (inicioBusca) inicioBusca.innerHTML = "";
    var encontrados = buscarProdutos(termo);
    if (el.buscaVazia) {
      el.buscaVazia.hidden = encontrados.length > 0;
      if (!encontrados.length) {
        var sugestao = quisDizer(termo);
        el.buscaVazia.innerHTML =
          "<p>Nada encontrado para <strong>\"" + escaparHTML(termo) +
          "\"</strong>.</p>" +
          (sugestao
            ? '<p>Você quis dizer <button type="button" class="search-chip" data-acao="busca-recente" data-termo="' +
              escaparHTML(sugestao) + '">' + escaparHTML(sugestao) +
              "</button>?</p>"
            : "") +
          '<p class="busca-inicio__titulo">Veja por categoria</p>' +
          '<div class="busca-inicio__chips">' +
          categorias.slice(0, 6).map(function (c) {
            return '<button type="button" class="search-chip" data-categoria="' +
              escaparHTML(c.nome) + '">' + escaparHTML(c.nome) + "</button>";
          }).join("") + "</div>" +
          '<p><a class="button button--primary" target="_blank" rel="noopener" href="' +
          escaparHTML(linkWhatsApp("Olá! Procurei \"" + termo +
            "\" no site e não achei. Vocês têm algo parecido?")) +
          '">Perguntar no WhatsApp</a></p>';
      }
    }
    if (statusBusca) {
      statusBusca.textContent = encontrados.length
        ? encontrados.length + (encontrados.length === 1
            ? " resultado para \"" : " resultados para \"") + termo + "\""
        : "";
    }
    el.resultadosBusca.innerHTML = encontrados
      .map(function (item, i) { return sugestaoBuscaHTML(item.produto, i); })
      .join("");
  }

  // "lingerie" / "achadinhos-lingerie" / "ofertas" -> nome da categoria.
  function categoriaPorSlug(slug) {
    var bruto = normalizar(slug);
    if (bruto === "achadinhos" || bruto === "achadinhos-da-shopee") {
      return "Achadinhos da Shopee";
    }
    if (bruto === "loja-propria") return "Loja Própria";
    if (bruto === "destaques" || bruto === "destaques-da-loja" ||
        bruto === "mais-vendidos" || bruto === "mais-vendidos-da-nossa-loja") {
      return "Destaques da loja";
    }
    var limpo = bruto.replace(/^achadinhos-/, "");
    for (var i = 0; i < categorias.length; i++) {
      if (normalizar(categorias[i].nome) === limpo) return categorias[i].nome;
    }
    return limpo ? limpo.charAt(0).toUpperCase() + limpo.slice(1) : "todas";
  }

  // Links genéricos de WhatsApp do HTML: [data-whatsapp].
  function ligarWhatsAppGenerico() {
    /* Mensagem já pronta justificando o motivo, conforme o botão. */
    var mensagens = {
      geral: "Olá! Vim pelo site e quero saber mais sobre os produtos. 💗",
      ajuda: "Olá! Vim pelo site e preciso de ajuda. Pode me ajudar?",
      "ajuda-troca": "Olá! Vim pelo site e quero trocar o tamanho de uma peça da Loja Própria. Pode me ajudar com os próximos passos?",
      "ajuda-pedido": "Olá! Vim pelo site e quero saber sobre o meu pedido da Loja Própria. Pode me ajudar?",
      "ajuda-tamanho": "Olá! Vim pelo site e tenho uma dúvida sobre qual tamanho escolher. Pode me ajudar?",
      "ajuda-pagamento-entrega": "Olá! Vim pelo site e tenho uma dúvida sobre pagamento e entrega da Loja Própria. Pode me ajudar?",
      "ajuda-duvida": "Olá! Vim pelo site e tenho uma dúvida. Pode me ajudar?"
    };
    $$("[data-whatsapp]").forEach(function (link) {
      var contexto = link.getAttribute("data-whatsapp-context") || "geral";
      link.href = "https://wa.me/" + WHATSAPP_NUMERO + "?text=" +
        encodeURIComponent(mensagens[contexto] || mensagens.geral);
      link.target = "_blank";
      link.rel = "noopener";
    });
    var redesExemplo = {
      instagram: "https://instagram.com/suamarca",
      facebook: "https://facebook.com/suamarca",
      telegram: "https://t.me/suamarca",
      tiktok: "https://tiktok.com/@suamarca",
      youtube: "https://youtube.com/@suamarca",
      pinterest: "https://pinterest.com/suamarca"
    };
    $$("[data-social]").forEach(function (link) {
      var rede = link.getAttribute("data-social");
      if (redesExemplo[rede] && (!link.getAttribute("href") ||
          link.getAttribute("href") === "#")) {
        link.href = redesExemplo[rede];
      }
      link.target = "_blank";
      link.rel = "noopener";
    });
    $$("[data-current-year]").forEach(function (elAno) {
      elAno.textContent = String(new Date().getFullYear());
    });
  }


  /* ------- Hero de destaques arrastavel (pedido do Edvaldo: a
     primeira imagem que arrasta, como toda loja tem): loop circular
     com dedo/mouse, setinhas e pontinhos, SEM autoplay. ------- */
  function slugCategoria(nome) {
    return normalizar(nome).replace(/\s+/g, "-");
  }
  var heroEstado = { indice: 1, total: 0, arrastando: false,
    animando: false, fila: 0, alvo: null, timer: null };
  function slideHeroHTML(banner, clone) {
    return '<article class="hero__slide"' + (clone ? ' aria-hidden="true"' : "") + ">" +
      '<img class="hero__image" src="' + escaparHTML(banner.imagem) + '" alt=""' +
      ' style="object-position:' + escaparHTML(banner.posicao) + '"' +
      (clone ? ' loading="lazy"' : ' fetchpriority="high"') + ">" +
      '<div class="container hero__inner"><div class="hero__content">' +
      '<h1 class="hero__title">' + escaparHTML(banner.titulo) + "</h1>" +
      (banner.subtitulo ? '<p class="hero__subtitle">' +
        escaparHTML(banner.subtitulo) + "</p>" : "") +
      "</div></div></article>";
  }
  function renderizarHero() {
    var track = $("[data-hero-track]");
    if (!track || !banners.length) return;
    heroEstado.total = banners.length;
    heroEstado.indice = 1;
    heroEstado.animando = false; heroEstado.fila = 0; heroEstado.alvo = null;
    if (heroEstado.timer) { window.clearTimeout(heroEstado.timer); heroEstado.timer = null; }
    track.innerHTML = slideHeroHTML(banners[banners.length - 1], true) +
      banners.map(function (b) { return slideHeroHTML(b, false); }).join("") +
      slideHeroHTML(banners[0], true);
    var dots = $("[data-hero-dots]");
    if (dots) {
      dots.innerHTML = banners.map(function (b, i) {
        return '<button type="button" class="hero__dot" data-hero-ir="' + i +
          '" aria-label="Destaque ' + (i + 1) + ": " +
          escaparHTML(b.titulo) + '"></button>';
      }).join("");
    }
    posicionarHero(false);
  }
  function posicionarHero(animar) {
    var track = $("[data-hero-track]");
    if (!track) return;
    track.style.transition = animar && !semAnimacao()
      ? "transform .38s cubic-bezier(.22,.9,.3,1)" : "none";
    track.style.transform = "translateX(" + (-heroEstado.indice * 100) + "%)";
    var ativo = ((heroEstado.indice - 1) % heroEstado.total + heroEstado.total) %
      heroEstado.total;
    $$("[data-hero-ir]").forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === ativo);
      if (i === ativo) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
  }
  /* Cliques rapidos nas setas (Edvaldo 03:03): antes cada clique
     somava no indice sem trava -- clicar avancar varias vezes
     levava o indice alem do clone (total+2, total+3...) e o
     banner ficava EM BRANCO, porque a correcao so tratava
     exatamente 0 e total+1. Agora: fila de passos, um por
     transicao (.38s), indice sempre entre 0 e total+1, clone
     normalizado antes do proximo passo. Fila limitada a uma
     volta completa: clicar 100 vezes nao vira 100 animacoes. */
  function normalizarHero() {
    if (heroEstado.indice === 0) {
      heroEstado.indice = heroEstado.total; posicionarHero(false);
    } else if (heroEstado.indice === heroEstado.total + 1) {
      heroEstado.indice = 1; posicionarHero(false);
    }
  }
  function executarHero() {
    if (!heroEstado.total || heroEstado.animando) return;
    normalizarHero();
    if (heroEstado.alvo !== null) {
      var destino = heroEstado.alvo;
      heroEstado.alvo = null; heroEstado.fila = 0;
      if (destino === heroEstado.indice) return;
      heroEstado.indice = destino;
    } else if (heroEstado.fila !== 0) {
      var passo = heroEstado.fila > 0 ? 1 : -1;
      heroEstado.fila -= passo;
      heroEstado.indice += passo;
    } else return;
    posicionarHero(true);
    heroEstado.animando = true;
    heroEstado.timer = window.setTimeout(function () {
      heroEstado.animando = false; heroEstado.timer = null;
      normalizarHero(); executarHero();
    }, semAnimacao() ? 0 : 400);
  }
  function passoHero(delta) {
    if (!heroEstado.total) return;
    heroEstado.alvo = null;
    heroEstado.fila += delta;
    if (heroEstado.fila > heroEstado.total) heroEstado.fila = heroEstado.total;
    if (heroEstado.fila < -heroEstado.total) heroEstado.fila = -heroEstado.total;
    executarHero();
  }
  function irHero(destino) { /* pontinhos: alvo direto, sem fila */
    if (!heroEstado.total) return;
    heroEstado.alvo = Math.max(1, Math.min(heroEstado.total, destino));
    heroEstado.fila = 0;
    executarHero();
  }
  function pararHero() {}
  function iniciarHero() {} /* sem autoplay: so dedo, setinhas e pontinhos */
  function ligarHero() {
    var viewport = $("[data-hero-viewport]");
    if (!viewport || viewport.getAttribute("data-ligado")) return;
    viewport.setAttribute("data-ligado", "1");
    var antes = $("[data-hero-antes]"), depois = $("[data-hero-depois]");
    if (antes) antes.addEventListener("click", function () {
      passoHero(-1);
    });
    if (depois) depois.addEventListener("click", function () {
      passoHero(1);
    });
    $$("[data-hero-ir]").forEach(function (dot) {
      dot.addEventListener("click", function () {
        irHero(Number(dot.getAttribute("data-hero-ir")) + 1);
      });
    });
    var inicioX = 0, inicioY = 0, deltaX = 0, moveu = false, ponteiro = null;
    viewport.addEventListener("pointerdown", function (ev) {
      heroEstado.arrastando = true; moveu = false; deltaX = 0;
      inicioX = ev.clientX; inicioY = ev.clientY; ponteiro = ev.pointerId;
    });
    viewport.addEventListener("pointermove", function (ev) {
      if (!heroEstado.arrastando || ev.pointerId !== ponteiro) return;
      deltaX = ev.clientX - inicioX;
      if (Math.abs(deltaX) > 8 &&
          Math.abs(deltaX) > Math.abs(ev.clientY - inicioY)) {
        moveu = true;
        if (viewport.setPointerCapture) {
          try { viewport.setPointerCapture(ponteiro); } catch (e) {}
        }
      }
      if (!moveu) return;
      var track = $("[data-hero-track]");
      if (track) {
        track.style.transition = "none";
        track.style.transform = "translateX(calc(" +
          (-heroEstado.indice * 100) + "% + " + deltaX + "px))";
      }
    });
    function soltarHero(ev) {
      if (!heroEstado.arrastando || (ev && ev.pointerId !== ponteiro)) return;
      heroEstado.arrastando = false;
      if (moveu && Math.abs(deltaX) > 40) {
        passoHero(deltaX < 0 ? 1 : -1);
      } else if (!heroEstado.animando) {
        posicionarHero(true);
      }
    }
    viewport.addEventListener("pointerup", soltarHero);
    viewport.addEventListener("pointercancel", soltarHero);
    viewport.addEventListener("click", function (ev) {
      if (moveu) { ev.preventDefault(); ev.stopPropagation(); moveu = false; }
    }, true);
    viewport.addEventListener("dragstart", function (ev) {
      ev.preventDefault();
    });
  }

  /* ---------------- Menu: cartoes de categoria com foto ---------------- */

  function renderizarMenuCategorias() {
    var html = categorias.map(function (c) {
      var foto = c.imagem
        ? '<img src="' + escaparHTML(c.imagem) + '" alt="" aria-hidden="true" loading="lazy"' +
          ' style="object-position:' + escaparHTML(c.posicao || "center 25%") + '">'
        : '<span class="menu-categoria__sem-foto" aria-hidden="true">' + escaparHTML(c.icone || "🌸") + "</span>";
      return '<a class="menu-categoria" href="#categoria-' + slugCategoria(c.nome) + '"' +
        ' data-category-link="' + slugCategoria(c.nome) + '">' +
        '<span class="menu-categoria__foto">' + foto + "</span>" +
        '<span class="menu-categoria__nome">' + escaparHTML(c.nome) + "</span></a>";
    }).join("");
    $$("[data-menu-categorias]").forEach(function (caixa) { caixa.innerHTML = html; });
  }

  /* --------------- Pagina propria da categoria: filtrar/ordenar --------------- */

  var ORDENACOES = [
    { valor: "destaque", rotulo: "Destaque", icone: "icon-estrela" },
    { valor: "menor-preco", rotulo: "Menor preço", icone: "icon-preco-menor" },
    { valor: "maior-preco", rotulo: "Maior preço", icone: "icon-preco-maior" },
    { valor: "novidades", rotulo: "Novidades", icone: "icon-brilho" },
    { valor: "mais-vendidos", rotulo: "Mais vendidos", icone: "icon-grafico" }
  ];
  var CORES_HEX = {
    preto: "#2b2b2b", branco: "#ffffff", vermelho: "#18918f", rosa: "#b2e9e8",
    nude: "#e3c2a8", champagne: "#e8d5b0", vinho: "#147877", sortidas: "#8bc9c8",
    azul: "#5b8dd9", verde: "#4caf7d", marrom: "#8a5a3b", bege: "#e6d7c3",
    cinza: "#9aa0a6", dourado: "#d4af37", cru: "#efe6da"
  };

  /* ------- Filtros de lingerie + colecoes por ocasiao ------- */
  var GRUPOS_LINGERIE = [
    { chave: "bojo", rotulo: "Bojo", valor: function (p) { return p.bojo; } },
    { chave: "aro", rotulo: "Aro", valor: function (p) { return p.aro; } },
    { chave: "modelo", rotulo: "Modelo de calcinha",
      valor: function (p) { return p.modeloCalcinha; } },
    { chave: "tecido", rotulo: "Tecido", valor: function (p) { return p.tecido; } },
    { chave: "sustentacao", rotulo: "Sustentação",
      valor: function (p) { return p.sustentacao; } }
  ];
  function produtoDisponivel(produto) {
    if (produto.esgotado) return false;
    if (!produto.tamanhos.length) return true;
    return produto.tamanhos.some(function (o) { return o.disponivel; });
  }
  function passaFiltrosLingerie(produto) {
    var filtros = estado.filtroLingerie;
    for (var i = 0; i < GRUPOS_LINGERIE.length; i++) {
      var grupo = GRUPOS_LINGERIE[i];
      var selecionados = Object.keys(filtros[grupo.chave] || {});
      if (!selecionados.length) continue;
      var valor = grupo.valor(produto);
      if (!valor || selecionados.indexOf(normalizar(valor)) === -1) return false;
    }
    if (filtros.plusSize && !produto.plusSize) return false;
    if (filtros.soDisponiveis && !produtoDisponivel(produto)) return false;
    return true;
  }
  function contarFiltrosLingerie() {
    var filtros = estado.filtroLingerie;
    var total = (filtros.plusSize ? 1 : 0) + (filtros.soDisponiveis ? 1 : 0);
    GRUPOS_LINGERIE.forEach(function (grupo) {
      total += Object.keys(filtros[grupo.chave] || {}).length;
    });
    return total;
  }
  function limparFiltrosLingerie() {
    estado.filtroLingerie = { bojo: {}, aro: {}, modelo: {}, tecido: {},
      sustentacao: {}, plusSize: false, soDisponiveis: false };
  }
  function renderizarFiltrosLingerie(base) {
    var caixa = $("[data-filtros-lingerie]");
    if (!caixa) return;
    var html = "";
    GRUPOS_LINGERIE.forEach(function (grupo) {
      var contagens = {};
      base.forEach(function (p) {
        var valor = grupo.valor(p);
        if (!valor) return;
        var chave = normalizar(valor);
        if (!contagens[chave]) contagens[chave] = { nome: valor, total: 0 };
        contagens[chave].total++;
      });
      var opcoes = Object.keys(contagens).map(function (k) { return contagens[k]; });
      if (!opcoes.length) return;
      html += '<section class="categoria-filtros__grupo">' +
        '<div class="categoria-filtros__titulo-linha"><h3>' +
        escaparHTML(grupo.rotulo) + "</h3></div>" +
        '<div class="categoria-filtros__opcoes categoria-filtros__opcoes--lingerie">' +
        opcoes.map(function (opcao) {
          var chave = normalizar(opcao.nome);
          var ativo = !!(estado.filtroLingerie[grupo.chave] || {})[chave];
          return '<button type="button" class="categoria-filtro-opcao' +
            (ativo ? " is-active" : "") + '" data-filtro-lingerie="' +
            grupo.chave + '" data-valor="' + escaparHTML(chave) +
            '" aria-pressed="' + ativo + '">' +
            (ativo ? '<span class="categoria-filtro-opcao__badge" aria-hidden="true">✓</span>' : "") +
            "<span>" + escaparHTML(opcao.nome) + " (" + opcao.total +
            ")</span></button>";
        }).join("") + "</div></section>";
    });
    var totalPlus = base.filter(function (p) { return p.plusSize; }).length;
    html += '<section class="categoria-filtros__grupo">' +
      '<div class="categoria-filtros__titulo-linha"><h3>Mais filtros</h3></div>' +
      '<div class="categoria-filtros__opcoes categoria-filtros__opcoes--lingerie">' +
      (totalPlus
        ? '<button type="button" class="categoria-filtro-opcao' +
          (estado.filtroLingerie.plusSize ? " is-active" : "") +
          '" data-filtro-lingerie="plusSize" aria-pressed="' +
          estado.filtroLingerie.plusSize + '">' +
          (estado.filtroLingerie.plusSize ? '<span class="categoria-filtro-opcao__badge" aria-hidden="true">✓</span>' : "") +
          '<span>Plus size (' +
          totalPlus + ")</span></button>"
        : "") +
      '<button type="button" class="categoria-filtro-opcao' +
      (estado.filtroLingerie.soDisponiveis ? " is-active" : "") +
      '" data-filtro-lingerie="soDisponiveis" aria-pressed="' +
      estado.filtroLingerie.soDisponiveis + '">' +
      (estado.filtroLingerie.soDisponiveis ? '<span class="categoria-filtro-opcao__badge" aria-hidden="true">✓</span>' : "") +
      '<span>Só disponíveis</span></button>' +
      "</div></section>";
    caixa.innerHTML = html;
  }
  function renderizarChipsFiltros() {
    var caixas = $$("[data-filtros-ativos-chips]");
    if (!caixas.length) return;
    var chips = [];
    function chip(rotulo, attrs) {
      chips.push('<button type="button" class="chip-filtro-ativo" ' + attrs +
        ' aria-label="Remover filtro ' + escaparHTML(rotulo) + '">' +
        escaparHTML(rotulo) + ' <span aria-hidden="true">✕</span></button>');
    }
    Object.keys(estado.filtroCores).forEach(function (cor) {
      chip("Cor: " + cor, 'data-remover-chip="cor" data-valor="' +
        escaparHTML(cor) + '"');
    });
    Object.keys(estado.filtroTamanhos).forEach(function (tam) {
      chip("Tamanho: " + tam.toUpperCase(), 'data-remover-chip="tamanho" data-valor="' +
        escaparHTML(tam) + '"');
    });
    if (estado.precoMin != null || estado.precoMax != null) {
      chip("Preço: " + (estado.precoMin != null ? formatarPreco(estado.precoMin) : "…") +
        " a " + (estado.precoMax != null ? formatarPreco(estado.precoMax) : "…"),
        'data-remover-chip="preco"');
    }
    GRUPOS_LINGERIE.forEach(function (grupo) {
      Object.keys(estado.filtroLingerie[grupo.chave] || {}).forEach(function (valor) {
        chip(grupo.rotulo + ": " + valor, 'data-remover-chip="lingerie" data-grupo="' +
          grupo.chave + '" data-valor="' + escaparHTML(valor) + '"');
      });
    });
    if (estado.filtroLingerie.plusSize) {
      chip("Plus size", 'data-remover-chip="plusSize"');
    }
    if (estado.filtroLingerie.soDisponiveis) {
      chip("Só disponíveis", 'data-remover-chip="soDisponiveis"');
    }
    var htmlChips = chips.length
      ? '<span class="filtros-ativos__rotulo">Filtros ativos:</span>' +
        chips.join("") +
        '<button type="button" class="chip-filtro-ativo chip-filtro-ativo--limpar" data-action="limpar-filtros">Limpar tudo</button>'
      : "";
    caixas.forEach(function (caixa) {
      caixa.hidden = !chips.length;
      caixa.innerHTML = htmlChips;
    });
  }
  function colecoesOcasiao() {
    var mapa = {};
    produtosProprios.concat(achadinhos).forEach(function (p) {
      (p.ocasioes || []).forEach(function (ocasiao) {
        var chave = normalizar(ocasiao);
        if (!mapa[chave]) mapa[chave] = { nome: ocasiao, total: 0 };
        mapa[chave].total++;
      });
    });
    var lista = Object.keys(mapa).map(function (k) { return mapa[k]; })
      .sort(function (a, b) { return b.total - a.total; });
    /* Colecoes derivadas dos campos, so se houver peca dentro. */
    var derivadas = [
      { nome: "Sem bojo", teste: function (p) {
          return normalizar(p.bojo || "").indexOf("sem bojo") !== -1; } },
      { nome: "Sem aro", teste: function (p) {
          return normalizar(p.aro || "").indexOf("sem aro") !== -1; } },
      { nome: "Plus size", teste: function (p) { return p.plusSize; } },
      { nome: "Novidades", teste: function () { return true; } },
      { nome: "Ofertas", teste: function (p) {
          return p.tipo === "achadinho" ||
            (p.precoAntigo && p.precoAntigo > p.preco); } }
    ];
    derivadas.forEach(function (derivada) {
      var total = produtosProprios.concat(achadinhos)
        .filter(derivada.teste).length;
      if (total && !lista.some(function (c) {
        return normalizar(c.nome) === normalizar(derivada.nome);
      })) lista.push({ nome: derivada.nome, total: total });
    });
    return lista;
  }

  function ehVistaEspecial(nome) {
    return ["achadinhos da shopee", "loja propria",
      "destaques da loja"].indexOf(normalizar(nome)) !== -1;
  }
  function itensDaCategoria(nome) {
    var todos = produtosProprios.concat(achadinhos);
    if (normalizar(nome) === "achadinhos da shopee") return achadinhos.slice();
    if (normalizar(nome) === "loja propria" ||
        normalizar(nome) === "destaques da loja") {
      return produtosProprios.slice();
    }
    if (normalizar(nome) === "kits") {
      return todos.filter(function (p) { return !!p.kit; });
    }
    if (normalizar(nome) === "novidades") return todos.slice();
    if (normalizar(nome) === "ofertas") {
      return todos.filter(function (p) {
        return p.tipo === "achadinho" || (p.precoAntigo && p.precoAntigo > p.preco) || p.selo;
      });
    }
    if (normalizar(nome) === "sem bojo") {
      return todos.filter(function (p) {
        return normalizar(p.bojo || "").indexOf("sem bojo") !== -1;
      });
    }
    if (normalizar(nome) === "sem aro") {
      return todos.filter(function (p) {
        return normalizar(p.aro || "").indexOf("sem aro") !== -1;
      });
    }
    if (normalizar(nome) === "plus size") {
      return todos.filter(function (p) {
        return p.plusSize || (p.ocasioes || []).some(function (o) {
          return normalizar(o) === "plus size";
        });
      });
    }
    var porCategoria = todos.filter(function (p) {
      return normalizar(p.categoria) === normalizar(nome);
    });
    if (porCategoria.length) return porCategoria;
    /* Colecao por ocasiao (ocasioes[] do catalogo novo). */
    return todos.filter(function (p) {
      return (p.ocasioes || []).some(function (ocasiao) {
        return normalizar(ocasiao) === normalizar(nome);
      });
    });
  }

  function ordenarItens(itens) {
    var lista = itens.slice();
    function tempo(p) {
      var t = p.criadoEm ? Date.parse(p.criadoEm) : NaN;
      return isNaN(t) ? 0 : t;
    }
    switch (estado.ordenacao) {
      case "menor-preco": lista.sort(function (a, b) { return a.preco - b.preco; }); break;
      case "maior-preco": lista.sort(function (a, b) { return b.preco - a.preco; }); break;
      case "novidades":
        lista.sort(function (a, b) { return tempo(b) - tempo(a) || b.ordem - a.ordem; });
        break;
      case "mais-vendidos":
        lista.sort(function (a, b) {
          return b.vendas - a.vendas || (b.destaque - a.destaque) || a.ordem - b.ordem;
        });
        break;
      default:
        lista.sort(function (a, b) {
          return (b.destaque - a.destaque) || b.vendas - a.vendas || a.ordem - b.ordem;
        });
    }
    return lista;
  }

  function temOpcao(produto, campo, selecionadas) {
    var nomes = Object.keys(selecionadas);
    if (!nomes.length) return true;
    return (produto[campo] || []).some(function (opcao) {
      return selecionadas[normalizar(opcao.nome)] && opcao.disponivel !== false;
    });
  }

  function contagensOpcoes(itens, campo) {
    var mapa = {}, ordem = [];
    itens.forEach(function (p) {
      (p[campo] || []).forEach(function (opcao) {
        var chave = normalizar(opcao.nome);
        if (!mapa[chave]) { mapa[chave] = { nome: opcao.nome, total: 0 }; ordem.push(chave); }
        mapa[chave].total++;
      });
    });
    return ordem.map(function (chave) { return mapa[chave]; });
  }

  function renderizarFiltrosCategoria(base) {
    var caixaOrdem = $("[data-ordenar-opcoes]");
    if (caixaOrdem) {
      caixaOrdem.innerHTML = ORDENACOES.map(function (o) {
        var ativo = estado.ordenacao === o.valor;
        return '<button type="button" class="categoria-filtro-opcao categoria-filtro-opcao--ordenar' + (ativo ? " is-active" : "") + '"' +
          ' data-ordenar="' + o.valor + '" role="radio" aria-checked="' + ativo + '">' +
          (ativo ? '<span class="categoria-filtro-opcao__badge" aria-hidden="true">✓</span>' : "") +
          '<svg class="icon" aria-hidden="true"><use href="#' + o.icone + '"/></svg>' +
          '<span>' + escaparHTML(o.rotulo) + "</span></button>";
      }).join("");
    }
    var caixaCores = $("[data-filtro-cores]");
    if (caixaCores) {
      var cores = contagensOpcoes(base, "cores");
      caixaCores.innerHTML = cores.length ? cores.map(function (c) {
        var chave = normalizar(c.nome);
        var ativo = !!estado.filtroCores[chave];
        var hex = CORES_HEX[chave] || "#a9e6e5";
        var fundo = chave === "sortidas"
          ? "conic-gradient(#18918f,#b2e9e8,#e8d5b0,#5b8dd9,#4caf7d,#18918f)" : hex;
        var clara = ["branco","nude","champagne","bege","cru","rosa"].indexOf(chave) !== -1;
        return '<button type="button" class="categoria-filtro-cor' + (ativo ? " is-active" : "") + (clara ? " is-clara" : "") + '"' +
          ' data-filtro-cor="' + escaparHTML(chave) + '" aria-pressed="' + ativo + '"' +
          ' aria-label="' + escaparHTML(c.nome) + " (" + c.total + ')" title="' + escaparHTML(c.nome) + " (" + c.total + ')">' +
          '<span class="categoria-filtro-cor__bolinha" style="background:' + fundo + '" aria-hidden="true">' +
          (ativo ? "✓" : "") + "</span></button>";
      }).join("") : '<p class="categoria-filtros__dica">Sem cores informadas nesta categoria.</p>';
    }
    var caixaTamanhos = $("[data-filtro-tamanhos]");
    if (caixaTamanhos) {
      /* Tamanhos sempre criados na secao de filtro (pedido do usuario):
         P/M/G/GG/Unico existem mesmo sem produto na vista; selecionar
         um ausente mostra os itens como Indisponivel, sem esconder. */
      var encontradosTam = {};
      contagensOpcoes(base, "tamanhos").forEach(function (t) {
        encontradosTam[normalizar(t.nome)] = t;
      });
      var tamanhos = ["P", "M", "G", "GG", "Único"].map(function (nome) {
        var achado = encontradosTam[normalizar(nome)];
        return { nome: nome, total: achado ? achado.total : 0 };
      });
      Object.keys(encontradosTam).forEach(function (chave) {
        if (!tamanhos.some(function (t) { return normalizar(t.nome) === chave; })) {
          tamanhos.push(encontradosTam[chave]);
        }
      });
      var ordemTam = ["pp", "p", "m", "g", "gg", "unico"];
      tamanhos.sort(function (a, b) {
        var ia = ordemTam.indexOf(normalizar(a.nome));
        var ib = ordemTam.indexOf(normalizar(b.nome));
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      caixaTamanhos.innerHTML = tamanhos.map(function (t) {
        var chave = normalizar(t.nome);
        var ativo = !!estado.filtroTamanhos[chave];
        return '<button type="button" class="categoria-tamanho' + (ativo ? " is-active" : "") + '"' +
          ' data-filtro-tamanho="' + escaparHTML(chave) + '" aria-pressed="' + ativo + '">' +
          (ativo ? '<span class="categoria-filtro-opcao__badge" aria-hidden="true">✓</span>' : "") +
          escaparHTML(t.nome) + "</button>";
      }).join("");
    }
    var ordenacaoPadrao = normalizar(estado.paginaCategoria) === "novidades"
      ? "novidades" : "destaque";
    renderizarFiltrosLingerie(base);
    var ativos = Object.keys(estado.filtroCores).length +
      Object.keys(estado.filtroTamanhos).length +
      contarFiltrosLingerie() +
      (estado.precoMin != null || estado.precoMax != null ? 1 : 0) +
      (estado.ordenacao !== ordenacaoPadrao ? 1 : 0) +
      (!ehVistaEspecial(estado.paginaCategoria) && estado.origemCategoria !== "todas" ? 1 : 0);
    var ativosFiltrar = Object.keys(estado.filtroCores).length +
      Object.keys(estado.filtroTamanhos).length +
      contarFiltrosLingerie() +
      (estado.precoMin != null || estado.precoMax != null ? 1 : 0);
    $$("[data-filtros-ativos]").forEach(function (badge) {
      var totalBadge = badge.getAttribute("data-badge") === "filtrar"
        ? ativosFiltrar : ativos;
      badge.hidden = totalBadge === 0;
      badge.textContent = String(totalBadge);
    });
    var badgeOrdenar = $("[data-ordenacao-ativa]");
    if (badgeOrdenar) {
      badgeOrdenar.hidden = estado.ordenacao === ordenacaoPadrao;
    }
    var selTam = $('[data-action="selecionar-todos-tamanhos"]');
    if (selTam) {
      var todosTam = Object.keys(estado.filtroTamanhos).length === 0;
      selTam.classList.toggle("is-active", todosTam);
      selTam.setAttribute("aria-pressed", todosTam ? "true" : "false");
    }
    var selCor = $('[data-action="selecionar-todas-cores"]');
    if (selCor) {
      var todasCor = Object.keys(estado.filtroCores).length === 0;
      selCor.classList.toggle("is-active", todasCor);
      selCor.setAttribute("aria-pressed", todasCor ? "true" : "false");
    }
    $$("[data-categoria-origem] [data-origem]").forEach(function (b) {
      var origemAtiva = b.getAttribute("data-origem") === estado.origemCategoria;
      b.classList.toggle("is-active", origemAtiva);
      b.setAttribute("aria-pressed", origemAtiva ? "true" : "false");
    });
  }


  /* Banner/fundo UNICO de cada categoria (Edvaldo 02:41): cada
     categoria tem o seu desenho no topo, um so da loja e um so
     da Shopee, diferentes entre si. Desenho leve gerado por
     codigo (SVG na hora, sem arquivo novo), preenchendo o
     branco do cabecalho atras do nome, da frase, da contagem e
     da foto, sem aumentar a altura do topo. Categoria aberta
     em "Todas" usa o desenho da loja; filtrando Achadinhos,
     troca para o desenho Shopee daquela categoria. */
  var FUNDO_CATEGORIA = {
    "lingerie":   { motivo: "renda",    matizLoja: 340, matizShopee: 16 },
    "calcinhas":  { motivo: "lacos",    matizLoja: 326, matizShopee: 24 },
    "pijamas":    { motivo: "lua",      matizLoja: 292, matizShopee: 30 },
    "roupas":     { motivo: "ondas",    matizLoja: 352, matizShopee: 12 },
    "bodies":     { motivo: "brilhos",  matizLoja: 314, matizShopee: 20 },
    "acessorios": { motivo: "gemas",    matizLoja: 32,  matizShopee: 36 },
    "ofertas":    { motivo: "etiquetas",matizLoja: 356, matizShopee: 8 },
    "novidades":  { motivo: "flores",   matizLoja: 332, matizShopee: 27 }
  };
  var fundoCategoriaCache = {};
  function fundoCategoria(nomeNorm, shopee) {
    var chave = nomeNorm + "|" + (shopee ? "shopee" : "loja");
    if (fundoCategoriaCache[chave]) return fundoCategoriaCache[chave];
    var info = FUNDO_CATEGORIA[nomeNorm] ||
      { motivo: "brilhos", matizLoja: 338, matizShopee: 18 };
    var matiz = shopee ? info.matizShopee : info.matizLoja;
    var sat = shopee ? 78 : 52;
    var base = "hsl(" + matiz + "," + sat + "%,94%)";
    var forma = "hsl(" + matiz + "," + (sat + 6) + "%,78%)";
    var forma2 = "hsl(" + ((matiz + 22) % 360) + "," + sat + "%,85%)";
    var semente = shopee ? 987654321 : 123456789;
    for (var k = 0; k < nomeNorm.length; k++) {
      semente = (semente ^ nomeNorm.charCodeAt(k)) * 16777619;
    }
    var estadoRng = semente >>> 0;
    function rng() {
      estadoRng = (estadoRng + 0x6D2B79F5) >>> 0;
      var t = estadoRng;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function motivo(x, y, r, cor, op, giro) {
      var m = info.motivo;
      if (m === "renda") {
        return '<path d="M' + (x - r * 2) + " " + y + " a" + r + " " + r +
          " 0 0 1 " + (r * 2) + ' 0 a' + r + " " + r + " 0 0 1 " +
          (r * 2) + ' 0" fill="none" stroke="' + cor +
          '" stroke-width="3" stroke-linecap="round" opacity="' + op + '"/>' +
          '<circle cx="' + x + '" cy="' + (y + r * 0.9) + '" r="2.6" fill="' +
          cor + '" opacity="' + op + '"/>';
      }
      if (m === "lacos") {
        return '<g transform="translate(' + x + " " + y + ") rotate(" + giro +
          ')" opacity="' + op + '" fill="' + cor + '">' +
          '<ellipse cx="' + (-r) + '" cy="0" rx="' + r + '" ry="' +
          (r * 0.62) + '" transform="rotate(-24)"/>' +
          '<ellipse cx="' + r + '" cy="0" rx="' + r + '" ry="' +
          (r * 0.62) + '" transform="rotate(24)"/>' +
          '<circle r="' + (r * 0.34) + '"/></g>';
      }
      if (m === "lua") {
        return '<path d="M' + (x + r) + " " + (y - r * 1.4) + " A" +
          (r * 1.5) + " " + (r * 1.5) + " 0 1 0 " + (x + r) + " " +
          (y + r * 1.4) + " A" + (r * 1.15) + " " + (r * 1.15) +
          ' 0 1 1 ' + (x + r) + " " + (y - r * 1.4) + ' Z" fill="' + cor +
          '" opacity="' + op + '"/>' +
          '<circle cx="' + (x + r * 2.1) + '" cy="' + (y - r) +
          '" r="2.8" fill="' + cor + '" opacity="' + op + '"/>';
      }
      if (m === "ondas") {
        return '<path d="M' + (x - r * 3) + " " + y + " q" + (r * 1.5) +
          " " + (-r * 1.6) + " " + (r * 3) + ' 0 t' + (r * 3) + " 0 t" +
          (r * 3) + ' 0" fill="none" stroke="' + cor +
          '" stroke-width="3.2" stroke-linecap="round" opacity="' + op + '"/>';
      }
      if (m === "gemas") {
        return '<path d="M' + x + " " + (y - r * 1.5) + " L" + (x + r * 1.2) +
          " " + (y - r * 0.4) + " L" + x + " " + (y + r * 1.6) + " L" +
          (x - r * 1.2) + " " + (y - r * 0.4) + ' Z" fill="' + cor +
          '" opacity="' + op + '"/><path d="M' + (x - r * 1.2) + " " +
          (y - r * 0.4) + " L" + (x + r * 1.2) + " " + (y - r * 0.4) +
          '" stroke="#ffffff" stroke-width="2" opacity="' + op + '"/>';
      }
      if (m === "etiquetas") {
        return '<g transform="translate(' + x + " " + y + ") rotate(" + giro +
          ')" opacity="' + op + '">' +
          '<path d="M' + (-r * 1.7) + " " + (-r) + " L" + (r * 0.6) + " " +
          (-r) + " L" + (r * 1.8) + " 0 L" + (r * 0.6) + " " + r + " L" +
          (-r * 1.7) + " " + r + ' Z" fill="' + cor + '"/>' +
          '<circle cx="' + (-r * 1.15) + '" cy="0" r="' + (r * 0.3) +
          '" fill="#ffffff"/></g>';
      }
      if (m === "flores") {
        var flor = "";
        for (var p = 0; p < 5; p++) {
          var ang = (p / 5) * Math.PI * 2 + giro * Math.PI / 180;
          flor += '<circle cx="' + (x + Math.cos(ang) * r).toFixed(1) +
            '" cy="' + (y + Math.sin(ang) * r).toFixed(1) + '" r="' +
            (r * 0.66).toFixed(1) + '" fill="' + cor + '" opacity="' +
            op + '"/>';
        }
        return flor + '<circle cx="' + x + '" cy="' + y + '" r="' +
          (r * 0.4) + '" fill="#ffffff" opacity="' + op + '"/>';
      }
      /* brilhos */
      return '<path d="M' + x + " " + (y - r * 1.9) + " L" +
        (x + r * 0.48) + " " + (y - r * 0.48) + " L" + (x + r * 1.9) +
        " " + y + " L" + (x + r * 0.48) + " " + (y + r * 0.48) +
        " L" + x + " " + (y + r * 1.9) + " L" + (x - r * 0.48) + " " +
        (y + r * 0.48) + " L" + (x - r * 1.9) + " " + y + " L" +
        (x - r * 0.48) + " " + (y - r * 0.48) + ' Z" fill="' + cor +
        '" opacity="' + op + '"/>';
    }
    var pecas = ['<rect width="1200" height="360" fill="' + base + '"/>',
      '<circle cx="' + (shopee ? 90 : 1110) + '" cy="-40" r="190" fill="' +
        forma2 + '" opacity="0.55"/>',
      '<circle cx="' + (shopee ? 1140 : 60) + '" cy="400" r="160" fill="' +
        forma2 + '" opacity="0.45"/>'];
    for (var n = 0; n < 26; n++) {
      var x = Math.round(30 + rng() * 1140);
      var y = Math.round(24 + rng() * 312);
      var r = 9 + rng() * 13;
      var cor = n % 3 === 2 ? forma2 : forma;
      var op = (0.30 + rng() * 0.28).toFixed(2);
      var giro = Math.round(rng() * 50 - 25);
      pecas.push(motivo(x, y, r, cor, op, giro));
    }
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" ' +
      'height="360" viewBox="0 0 1200 360">' + pecas.join("") + "</svg>";
    var fundo = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
    fundoCategoriaCache[chave] = fundo;
    return fundo;
  }

  function atualizarTemaAchadinhos() {
    var nome = normalizar(estado.paginaCategoria || "");
    var ehAchadinhos = nome === "achadinhos da shopee" ||
      estado.origemCategoria === "achadinho";
    document.body.classList.toggle("em-achadinhos", ehAchadinhos);
    /* Banners de fundo do topo so nas paginas principais de cada
       lado: banner Shopee so na pagina Achadinhos da Shopee e
       banner da loja so em Destaques da loja. */
    document.body.classList.toggle("pagina-achadinhos-shopee",
      nome === "achadinhos da shopee");
    document.body.classList.toggle("pagina-destaques-loja",
      nome === "destaques da loja");
    /* Fundo leve da Shopee (Edvaldo 02:19): toda categoria comum
       filtrada em Achadinhos ganha o fundo clarinho atras do
       titulo, do subtitulo, da contagem e da imagenzinha, sem
       esconder nada. Pagina principal Achadinhos fica com o
       banner dela; paginas da loja (Destaques/Loja Propria) e
       Ofertas nao ganham esse fundo. Ao trocar o filtro para
       Loja Propria/Todos, o fundo sai junto. */
    var paginasSemFundoShopee = ["achadinhos da shopee",
      "destaques da loja", "loja propria"];
    var ehCategoriaComFundo = !!estado.paginaCategoria &&
      paginasSemFundoShopee.indexOf(nome) === -1;
    var fundoShopee = ehCategoriaComFundo &&
      estado.origemCategoria === "achadinho";
    document.body.classList.toggle("categoria-shopee-fundo", fundoShopee);
    if (ehCategoriaComFundo) {
      document.body.style.setProperty("--fundo-categoria",
        fundoCategoria(nome, fundoShopee));
      document.body.setAttribute("data-fundo-categoria",
        nome + "|" + (fundoShopee ? "shopee" : "loja"));
    } else {
      document.body.style.removeProperty("--fundo-categoria");
      document.body.removeAttribute("data-fundo-categoria");
    }
    /* Fundo leve da loja (Edvaldo 02:19/02:26): espelho do fundo
       Shopee para toda categoria comum da loja propria, fundo
       rosa clarinho com ondas vinho/rosa suaves, lotus
       translucidos e brilhinhos, so de fundo. Destaques, Loja
       Propria geral, Achadinhos, Ofertas e Todos sem esse fundo. */
    document.body.classList.toggle("categoria-loja-fundo",
      ehCategoriaComFundo && !fundoShopee);
    var troca = $("[data-loja-switch]");
    if (troca) {
      var mostrar = ["ofertas", "achadinhos da shopee", "loja propria"]
        .indexOf(nome) !== -1;
      troca.hidden = !mostrar;
      $$("[data-loja-switch-btn]", troca).forEach(function (b) {
        var ativa = b.getAttribute("data-loja-switch-btn") ===
          (ehAchadinhos ? "shopee" : "nossa");
        b.classList.toggle("is-active", ativa);
        b.setAttribute("aria-pressed", ativa ? "true" : "false");
      });
    }
  }
  function renderizarPaginaCategoria() {
    if (!estado.paginaCategoria) return;
    atualizarTemaAchadinhos();
    var restaurarFocoCategoria = capturarFoco($("#pagina-categoria"));
    var nome = estado.paginaCategoria;
    var base = itensDaCategoria(nome).filter(function (p) {
      return estado.origemCategoria === "todas" || p.tipo === estado.origemCategoria;
    });
    renderizarFiltrosCategoria(base);

    /* Cor e preco escondem quem nao combina. Tamanho NAO esconde: quem nao
       tem o tamanho escolhido vai para o fim, esmaecido e com selo
       "Indisponivel", como o usuario pediu. */
    var visiveis = base.filter(function (p) {
      if (!passaFiltrosLingerie(p)) return false;
      if (!temOpcao(p, "cores", estado.filtroCores)) return false;
      if (estado.precoMin != null && p.preco < estado.precoMin) return false;
      if (estado.precoMax != null && p.preco > estado.precoMax) return false;
      return true;
    });
    var ordenados = ordenarItens(visiveis);
    var disponiveis = [], indisponiveis = [];
    ordenados.forEach(function (p) {
      if (temOpcao(p, "tamanhos", estado.filtroTamanhos)) disponiveis.push(p);
      else indisponiveis.push(p);
    });

    var grade = $("#categoria-pagina-grade");
    if (grade) {
      /* Ofertas (painel tipo AMARO): lista lateral. As demais
         categorias seguem em grade, como a vitrine principal. */
      var ehOfertas = normalizar(nome) === "ofertas";
      var ehAchadinhos = normalizar(nome) === "achadinhos da shopee";
      grade.classList.toggle("lista-lateral", ehOfertas);
      grade.classList.toggle("fileiras-achadinhos", ehAchadinhos);
      grade.classList.toggle("products-grid", !ehOfertas && !ehAchadinhos);
      if (ehAchadinhos) {
        /* Estilo Netflix (ideia do Edvaldo): fileiras por categoria,
           cada uma arrastando para o lado so com itens dela; rolando
           a pagina para baixo vem as outras categorias. */
        var ordemFileiras = ["Lingerie", "Calcinhas", "Pijamas",
          "Roupas", "Bodies", "Acessórios"];
        var porCategoria = {};
        disponiveis.forEach(function (p) {
          (porCategoria[p.categoria] = porCategoria[p.categoria] || [])
            .push({ produto: p, indisponivel: false });
        });
        indisponiveis.forEach(function (p) {
          (porCategoria[p.categoria] = porCategoria[p.categoria] || [])
            .push({ produto: p, indisponivel: true });
        });
        var nomesFileiras = ordemFileiras.filter(function (c) {
          return porCategoria[c] && porCategoria[c].length;
        }).concat(Object.keys(porCategoria).filter(function (c) {
          return ordemFileiras.indexOf(c) === -1;
        }));
        var indiceFileira = 0;
        var destaquesAch = disponiveis.filter(function (p) {
          return p.destaque;
        });
        if (destaquesAch.length < 3) {
          destaquesAch = disponiveis.slice(0, 6);
        }
        var videosAch = listaVideosCarrossel("achadinho", disponiveis);
        var topoAchadinhos =
          '<section class="achadinhos-topo" aria-label="Destaques dos Achadinhos">' +
          '<h3 class="fileira-achadinhos__titulo">Destaques dos Achadinhos</h3>' +
          '<div class="fileira-achadinhos__trilho" data-destaques-achadinhos>' +
          destaquesAch.map(function (p) {
            return cardAchadinhoHTML(p, false, indiceFileira++);
          }).join("") + "</div></section>" +
          (videosAch.length
            ? '<section class="videos videos--achadinhos" aria-label="Vídeos dos Achadinhos da Shopee">' +
              '<p class="videos__olho">Veja a peça de pertinho</p>' +
              '<h3 class="videos__titulo-achadinhos">Vídeos dos Achadinhos</h3>' +
              '<div class="videos__palco"><div class="videos__trilho" data-videos-achadinhos-trilho>' +
              videosAch.map(function (item) {
                return cartaoVideoHTML(item, { emBreve: !!item.emBreve });
              }).join("") +
              "</div></div></section>"
            : "");
        grade.innerHTML = topoAchadinhos + nomesFileiras.map(function (categoria) {
          var itens = porCategoria[categoria];
          return '<section class="fileira-achadinhos" aria-label="Achadinhos de ' +
            escaparHTML(categoria) + '">' +
            '<h3 class="fileira-achadinhos__titulo">' +
            escaparHTML(categoria) + " <small>" + itens.length +
            (itens.length === 1 ? " item" : " itens") + "</small></h3>" +
            '<div class="fileira-achadinhos__trilho">' +
            itens.map(function (item) {
              return cardAchadinhoHTML(item.produto, item.indisponivel,
                indiceFileira++);
            }).join("") + "</div></section>";
        }).join("");
        $$(".fileira-achadinhos__trilho", grade).forEach(function (trilho) {
          ligarPontinhosTrilho(trilho, {
            rotulo: "Escolher achadinho", shopee: true
          });
        });
        var trilhoVideosAch = $("[data-videos-achadinhos-trilho]", grade);
        if (trilhoVideosAch && videosAch.length > 1) {
          iniciarVideosAutomatico(trilhoVideosAch, videosAch.length,
            videosAchadinhosEstado, { autoAvancar: false });
        }
      } else {
        grade.innerHTML =
          disponiveis.map(function (p, i) {
            return ehOfertas ? listaLateralHTML(p, false, i)
              : p.tipo === "achadinho" ? cardAchadinhoHTML(p, false, i) : cardProprioHTML(p, false, i);
          }).join("") +
          indisponiveis.map(function (p, i) {
            return ehOfertas ? listaLateralHTML(p, true, disponiveis.length + i)
              : p.tipo === "achadinho"
                ? cardAchadinhoHTML(p, true, disponiveis.length + i)
                : cardProprioHTML(p, true, disponiveis.length + i);
          }).join("");
      }
    }
    var vazio = $("#categoria-pagina-vazio");
    if (vazio) vazio.hidden = disponiveis.length + indisponiveis.length > 0;
    var total = disponiveis.length;
    $$("[data-filtros-contagem]").forEach(function (n) { n.textContent = String(total); });
    var verTexto = $("[data-ver-produtos-texto]");
    if (verTexto) {
      verTexto.textContent = total === 0 ? "Nenhum produto"
        : total === 1 ? "Ver 1 produto" : "Ver " + total + " produtos";
    }
    renderizarChipsFiltros();
    var contagem = $("#categoria-pagina-contagem");
    if (contagem) {
      contagem.textContent = total === 1 ? "1 produto" : total + " produtos";
      if (indisponiveis.length) {
        contagem.textContent += " · " + indisponiveis.length + " indisponível(is) no tamanho escolhido";
      }
    }
    restaurarFocoCategoria();
  }

  var rolagemAntesCategoria = 0;

  /* Transicao de pagina perceptivel, mas leve (home, categoria e
     lista de desejos, nos dois sentidos e no voltar do navegador):
     a pagina que sai desliza e desvanece (150ms), a troca acontece
     no meio e a nova entra deslizando do lado oposto (300ms) -
     total ~450ms, sem parecer carregamento e sem travar cliques
     (clique durante a transicao conclui a troca na hora e segue).
     Avancar desliza para a esquerda; voltar, para a direita.
     Sem animacao forcada com movimento reduzido (Brave/escala
     desativada) nem na abertura inicial pelo link/hash. */
  var paginaInicialPronta = false;
  var transicaoPagina = { saida: null, entrada: null, pendente: null };
  var CLASSES_TRANSICAO = ["pagina-saindo", "pagina-saindo-voltar",
    "pagina-entrando", "pagina-entrando-voltar"];
  function limparTransicaoPagina(principal) {
    if (transicaoPagina.saida) clearTimeout(transicaoPagina.saida);
    if (transicaoPagina.entrada) clearTimeout(transicaoPagina.entrada);
    transicaoPagina.saida = transicaoPagina.entrada = null;
    if (principal) CLASSES_TRANSICAO.forEach(function (c) {
      principal.classList.remove(c);
    });
  }
  function trocarPagina(trocar, direcao, aoConcluir) {
    var principal = document.querySelector("main");
    if (!principal || !paginaInicialPronta || semAnimacao()) {
      trocar();
      if (aoConcluir) aoConcluir();
      return;
    }
    if (transicaoPagina.pendente) {
      /* Clique no meio da transicao: conclui a troca pendente na
         hora, sem perder nenhuma navegacao, e anima so a entrada. */
      var pendente = transicaoPagina.pendente;
      transicaoPagina.pendente = null;
      limparTransicaoPagina(principal);
      pendente();
      trocar();
      void principal.offsetWidth;
      principal.classList.add(direcao === "voltar"
        ? "pagina-entrando-voltar" : "pagina-entrando");
      transicaoPagina.entrada = setTimeout(function () {
        limparTransicaoPagina(principal);
        if (aoConcluir) aoConcluir();
      }, 340);
      return;
    }
    limparTransicaoPagina(principal);
    transicaoPagina.pendente = trocar;
    void principal.offsetWidth; // reinicia a animacao a cada troca
    principal.classList.add(direcao === "voltar"
      ? "pagina-saindo-voltar" : "pagina-saindo");
    transicaoPagina.saida = setTimeout(function () {
      var executar = transicaoPagina.pendente;
      transicaoPagina.pendente = null;
      transicaoPagina.saida = null;
      CLASSES_TRANSICAO.forEach(function (c) {
        principal.classList.remove(c);
      });
      if (executar) executar();
      void principal.offsetWidth;
      principal.classList.add(direcao === "voltar"
        ? "pagina-entrando-voltar" : "pagina-entrando");
      transicaoPagina.entrada = setTimeout(function () {
        limparTransicaoPagina(principal);
        if (aoConcluir) aoConcluir();
      }, 340);
    }, 150);
  }

  /* Troca de tela nunca rola com animacao: a posicao muda de uma vez,
     junto da animacao leve de troca. O scroll-behavior:smooth do CSS
     arrastava a pagina inteira ao abrir outra tela (ex.: Ajuda e
     trocas aberta la de baixo da home "rolava" ate o topo), por isso
     o salto e forcado com behavior:"instant", que vence o CSS. A
     animacao de abrir e a mesma de fechar/voltar, espelhada:
     avancar sai p/ esquerda e entra da direita; voltar, o contrario. */
  function rolarInstantaneo(y) {
    var raiz = document.documentElement;
    var antes = raiz.style.scrollBehavior;
    raiz.style.scrollBehavior = "auto";
    try {
      window.scrollTo({ left: 0, top: y || 0, behavior: "instant" });
    } catch (e) {
      window.scrollTo(0, y || 0);
    }
    raiz.style.scrollBehavior = antes;
  }
  var modoPainelFiltros = "combinado";
  function definirPainelFiltros(aberto, animar, modo) {
    var painel = $("#categoria-filtros");
    if (modo) modoPainelFiltros = modo;
    if (painel) {
      painel.setAttribute("data-modo", modoPainelFiltros);
      var tituloPainel = $("#categoria-filtros-titulo");
      if (tituloPainel) {
        tituloPainel.textContent = modoPainelFiltros === "filtrar"
          ? "Filtrar" : modoPainelFiltros === "ordenar"
            ? "Ordenar" : "Filtrar e ordenar";
      }
      var iconePainel = $("[data-painel-icone]", painel);
      if (iconePainel) {
        iconePainel.setAttribute("href",
          modoPainelFiltros === "ordenar" ? "#icon-ordenar" : "#icon-funil");
      }
    }
    var botao = $('[data-action="alternar-filtros"][data-modo-painel="' +
      modoPainelFiltros + '"]');
    $$('[data-action="alternar-filtros"]').forEach(function (b) {
      var desteModo = b.getAttribute("data-modo-painel") === modoPainelFiltros;
      b.setAttribute("aria-expanded", aberto && desteModo ? "true" : "false");
      b.classList.toggle("is-open", !!(aberto && desteModo));
    });
    if (!painel) return;
    if (aberto) {
      var fecharBtn = $('[data-action="fechar-filtros"]', painel);
      if (animar) abrirPainelVisual(painel, fecharBtn);
      else {
        cancelarFechamentoPainel(painel);
        painel.hidden = false;
        painel.classList.remove("is-entering", "is-closing");
        painel.classList.add("aberto", "is-open");
        painel.setAttribute("aria-hidden", "false");
      }
    } else if (animar) {
      fecharPainelVisual(painel, function () {
        if (botao && !algumPainelAberto()) botao.focus();
      });
    } else {
      cancelarFechamentoPainel(painel);
      if (document.activeElement && painel.contains(document.activeElement) &&
          document.activeElement.blur) document.activeElement.blur();
      painel.hidden = true;
      painel.classList.remove("aberto", "is-open", "is-entering", "is-closing");
      painel.setAttribute("aria-hidden", "true");
    }
    sincronizarOverlay();
  }
  function aplicarPrecoFiltros() {
    var campoMin = $("[data-preco-min]"), campoMax = $("[data-preco-max]");
    function ler(campo) {
      if (!campo || campo.value === "") return null;
      var v = Number(String(campo.value).replace(",", "."));
      return isFinite(v) && v >= 0 ? Math.round(v * 100) : null;
    }
    estado.precoMin = ler(campoMin);
    estado.precoMax = ler(campoMax);
    if (estado.precoMin != null && estado.precoMax != null &&
        estado.precoMin > estado.precoMax) {
      var troca = estado.precoMin;
      estado.precoMin = estado.precoMax;
      estado.precoMax = troca;
    }
  }
  function snapshotCategoriaAtual() {
    return {
      origem: estado.origemCategoria,
      ordenacao: estado.ordenacao,
      cores: Object.assign({}, estado.filtroCores),
      tamanhos: Object.assign({}, estado.filtroTamanhos),
      lingerie: JSON.parse(JSON.stringify(estado.filtroLingerie)),
      precoMin: estado.precoMin,
      precoMax: estado.precoMax,
      filtrosAbertos: painelAberto($("#categoria-filtros")),
      filtrosModo: modoPainelFiltros,
      scrollY: window.scrollY || 0
    };
  }
  function mostrarPaginaCategoriaVisual(nome, snapshot) {
    var pagina = $("#pagina-categoria");
    if (!pagina) { aplicarCategoria(nome, true); return; }
    snapshot = snapshot || {};
    estado.paginaFavoritos = false;
    estado.paginaAjuda = false;
    estado.paginaCategoria = nome;
    estado.origemCategoria = snapshot.origem || "todas";
    estado.ordenacao = snapshot.ordenacao ||
      (normalizar(nome) === "novidades" ? "novidades" : "destaque");
    estado.filtroCores = Object.assign({}, snapshot.cores || {});
    estado.filtroTamanhos = Object.assign({}, snapshot.tamanhos || {});
    estado.filtroLingerie = snapshot.lingerie
      ? JSON.parse(JSON.stringify(snapshot.lingerie))
      : { bojo: {}, aro: {}, modelo: {}, tecido: {}, sustentacao: {},
          plusSize: false, soDisponiveis: false };
    estado.precoMin = snapshot.precoMin != null ? snapshot.precoMin : null;
    estado.precoMax = snapshot.precoMax != null ? snapshot.precoMax : null;
    var min = $("[data-preco-min]"), max = $("[data-preco-max]");
    if (min) min.value = estado.precoMin != null ? String(estado.precoMin / 100) : "";
    if (max) max.value = estado.precoMax != null ? String(estado.precoMax / 100) : "";
    definirPainelFiltros(!!snapshot.filtrosAbertos, false,
      snapshot.filtrosModo || "combinado");
    var info = categorias.filter(function (c) {
      return normalizar(c.nome) === normalizar(nome);
    })[0] || {};
    if (normalizar(nome) === "achadinhos da shopee") {
      info = { descricao: "Os melhores achados, com preços incríveis! " +
        "Ao clicar, você compra direto na Shopee.",
        imagem: "assets/novo/cat-ofertas.webp", posicao: "center 25%" };
    } else if (normalizar(nome) === "loja propria") {
      info = { descricao: "Produtos selecionados com todo carinho para você!",
        imagem: "assets/novo/hero-1.webp", posicao: "center 25%" };
    } else if (normalizar(nome) === "destaques da loja") {
      info = { descricao: "Seleção da vitrine de teste, reunida para você.",
        imagem: "assets/novo/hero-1.webp", posicao: "center 25%" };
    } else if (normalizar(nome) === "kits") {
      info = { descricao: "Kits com a conta fechada: total do kit e quanto sai cada peça.",
        imagem: "assets/novo/hero-3.webp", posicao: "center 25%" };
    }
    if (!info.descricao && !ehVistaEspecial(nome)) {
      info = { descricao: "Coleção por ocasião, montada das peças do catálogo.",
        imagem: info.imagem || "assets/novo/hero-2.webp", posicao: "center 25%" };
    }
    var grupoOrigem = $("[data-categoria-origem]");
    if (grupoOrigem) grupoOrigem.hidden = ehVistaEspecial(nome);
    var titulo = $("#categoria-pagina-titulo");
    if (titulo) titulo.textContent = nome;
    var descricao = $("#categoria-pagina-descricao");
    if (descricao) descricao.textContent = info.descricao || "";
    var foto = $("#categoria-pagina-foto");
    if (foto && info.imagem) {
      foto.src = info.imagem;
      foto.style.objectPosition = info.posicao || "center 25%";
    }
    $$("main > section").forEach(function (secao) {
      secao.hidden = secao.id !== "pagina-categoria";
    });
    document.body.classList.remove("em-favoritos");
    document.body.classList.add("em-categoria");
    pararHero();
    renderizarPaginaCategoria();
    atualizarContadores();
    atualizarNavAtiva();
    rolarInstantaneo(snapshot.scrollY || 0);
  }
  function mostrarHomeVisual() {
    renderizarVistos();
    definirPainelFiltros(false, false);
    estado.paginaCategoria = null;
    estado.paginaFavoritos = false;
    estado.paginaAjuda = false;
    $$("main > section").forEach(function (secao) {
      secao.hidden = secao.id === "pagina-categoria" ||
        secao.id === "pagina-favoritos" || secao.id === "pagina-ajuda";
    });
    document.body.classList.remove("em-categoria", "em-favoritos", "em-achadinhos",
      "pagina-achadinhos-shopee", "pagina-destaques-loja",
      "categoria-shopee-fundo", "categoria-loja-fundo");
    renderizarVistos();
    iniciarHero();
    atualizarContadores();
    atualizarNavAtiva();
  }
  /* Ajuda direta: cada botão grande abre só a sua resposta curta.
     Não empilha tela/histórico: Voltar sai da Ajuda de uma vez,
     para a tela de onde a cliente veio. */
  function alternarRespostaAjuda(topico) {
    var botoes = $$("[data-ajuda-topico]");
    var paineis = $$("[data-ajuda-resposta]");
    var jaAberto = false;
    botoes.forEach(function (b) {
      if (b.getAttribute("data-ajuda-topico") === topico &&
          b.getAttribute("aria-expanded") === "true") jaAberto = true;
    });
    botoes.forEach(function (b) {
      var ativo = !jaAberto &&
        b.getAttribute("data-ajuda-topico") === topico;
      b.setAttribute("aria-expanded", ativo ? "true" : "false");
      b.classList.toggle("is-ativo", ativo);
    });
    paineis.forEach(function (painel) {
      var mostrar = !jaAberto &&
        painel.getAttribute("data-ajuda-resposta") === topico;
      painel.hidden = !mostrar;
      if (mostrar) {
        painel.classList.remove("ajuda-resposta--entrando");
        void painel.offsetWidth; // reinicia a animação de entrada
        painel.classList.add("ajuda-resposta--entrando");
      }
    });
  }
  function mostrarAjudaVisual() {
    /* Topo antes da troca: a tela vem de uma vez, sem arrastar a
       pagina rolando; so a animacao de troca (ida) aparece. */
    rolarInstantaneo(0);
    estado.paginaCategoria = null;
    estado.paginaFavoritos = false;
    estado.paginaAjuda = true;
    $$("main > section").forEach(function (secao) {
      secao.hidden = secao.id !== "pagina-ajuda";
    });
    document.body.classList.remove("em-categoria", "em-favoritos", "em-achadinhos",
      "pagina-achadinhos-shopee", "pagina-destaques-loja",
      "categoria-shopee-fundo", "categoria-loja-fundo");
    $$("[data-ajuda-topico]").forEach(function (b) {
      b.setAttribute("aria-expanded", "false");
      b.classList.remove("is-ativo");
    });
    $$("[data-ajuda-resposta]").forEach(function (painel) {
      painel.hidden = true;
    });
    atualizarContadores();
    atualizarNavAtiva();
  }
  function abrirPaginaAjuda() {
    if (telaAtualEh("ajuda") && estado.paginaAjuda) return;
    if (telaAtualEh("ajuda")) { mostrarAjudaVisual(); return; }
    empurrarTela({ tipo: "ajuda" });
  }
  function abrirPaginaCategoria(nome, origem, preset) {
    if (telaAtualEh("categoria") &&
        normalizar(pilhaTelas[indiceTela].nome) === normalizar(nome)) {
      /* Mesma categoria: sem transicao nem historico duplicado;
         so ajusta a origem se veio por outro caminho. */
      if (origem && origem !== estado.origemCategoria) {
        estado.origemCategoria = origem;
        pilhaTelas[indiceTela].origem = origem;
      }
      if (preset && preset.tamanhos) {
        estado.filtroTamanhos = Object.assign({}, preset.tamanhos);
        pilhaTelas[indiceTela].tamanhos = Object.assign({}, preset.tamanhos);
      }
      if (preset && preset.lingerie) {
        estado.filtroLingerie = JSON.parse(JSON.stringify(preset.lingerie));
        pilhaTelas[indiceTela].lingerie =
          JSON.parse(JSON.stringify(preset.lingerie));
      }
      renderizarPaginaCategoria();
      return;
    }
    if (aplicandoTela) {
      mostrarPaginaCategoriaVisual(nome,
        Object.assign({ origem: origem }, preset || {}));
      return;
    }
    empurrarTela(Object.assign(
      { tipo: "categoria", nome: nome, origem: origem || "todas" },
      preset || {}));
  }
  function fecharPaginaCategoria() {
    if (!aplicandoTela && (telaAtualEh("categoria") || telaAtualEh("desejos"))) {
      voltarTela();
      return;
    }
    mostrarHomeVisual();
  }

  function ligarPaginaCategoria() {
    var pagina = $("#pagina-categoria");
    if (!pagina) return;
    var timerPreco = null;
    pagina.addEventListener("input", function (ev) {
      if (!ev.target.matches("[data-preco-min], [data-preco-max]")) return;
      window.clearTimeout(timerPreco);
      timerPreco = window.setTimeout(function () {
        aplicarPrecoFiltros();
        renderizarPaginaCategoria();
      }, 350);
    });
    pagina.addEventListener("click", function (ev) {
      var trocaLoja = ev.target.closest("[data-loja-switch-btn]");
      if (trocaLoja) {
        if (trocaLoja.getAttribute("data-loja-switch-btn") === "shopee") {
          abrirPaginaCategoria("Achadinhos da Shopee", "achadinho");
        } else {
          abrirPaginaCategoria("Loja Própria", "proprio");
        }
        return;
      }
      var origem = ev.target.closest("[data-origem]");
      if (origem) {
        estado.origemCategoria = origem.getAttribute("data-origem");
        renderizarPaginaCategoria();
        return;
      }
      var ordenar = ev.target.closest("[data-ordenar]");
      if (ordenar) {
        estado.ordenacao = ordenar.getAttribute("data-ordenar");
        renderizarPaginaCategoria();
        return;
      }
      var cor = ev.target.closest("[data-filtro-cor]");
      if (cor) {
        var chaveCor = cor.getAttribute("data-filtro-cor");
        if (estado.filtroCores[chaveCor]) delete estado.filtroCores[chaveCor];
        else estado.filtroCores[chaveCor] = true;
        renderizarPaginaCategoria();
        return;
      }
      var lingerie = ev.target.closest("[data-filtro-lingerie]");
      if (lingerie) {
        var grupoL = lingerie.getAttribute("data-filtro-lingerie");
        if (grupoL === "plusSize" || grupoL === "soDisponiveis") {
          estado.filtroLingerie[grupoL] = !estado.filtroLingerie[grupoL];
        } else {
          var valorL = lingerie.getAttribute("data-valor");
          if (estado.filtroLingerie[grupoL][valorL]) {
            delete estado.filtroLingerie[grupoL][valorL];
          } else estado.filtroLingerie[grupoL][valorL] = true;
        }
        renderizarPaginaCategoria();
        return;
      }
      var chipRemover = ev.target.closest("[data-remover-chip]");
      if (chipRemover) {
        var tipoChip = chipRemover.getAttribute("data-remover-chip");
        var valorChip = chipRemover.getAttribute("data-valor");
        if (tipoChip === "cor") delete estado.filtroCores[valorChip];
        else if (tipoChip === "tamanho") delete estado.filtroTamanhos[valorChip];
        else if (tipoChip === "preco") {
          estado.precoMin = null; estado.precoMax = null;
          var cMin = $("[data-preco-min]"), cMax = $("[data-preco-max]");
          if (cMin) cMin.value = "";
          if (cMax) cMax.value = "";
        } else if (tipoChip === "lingerie") {
          delete estado.filtroLingerie[
            chipRemover.getAttribute("data-grupo")][valorChip];
        } else if (tipoChip === "plusSize") estado.filtroLingerie.plusSize = false;
        else if (tipoChip === "soDisponiveis") {
          estado.filtroLingerie.soDisponiveis = false;
        }
        renderizarPaginaCategoria();
        return;
      }
      var tamanho = ev.target.closest("[data-filtro-tamanho]");
      if (tamanho) {
        var chaveTam = tamanho.getAttribute("data-filtro-tamanho");
        if (estado.filtroTamanhos[chaveTam]) delete estado.filtroTamanhos[chaveTam];
        else estado.filtroTamanhos[chaveTam] = true;
        renderizarPaginaCategoria();
        return;
      }
    });
  }

  /* ------------- Pagina propria: Minha lista de desejos ------------- */

  function itensFavoritos() {
    return Object.keys(estado.favoritos).map(function (chave) {
      var partes = chave.split(":");
      var tipo = partes.shift();
      return buscarProduto(tipo, partes.join(":"));
    }).filter(Boolean);
  }

  function renderizarPaginaFavoritos() {
    var restaurarFocoFavoritos = capturarFoco($("#pagina-favoritos"));
    var itens = itensFavoritos();
    var grade = $("#favoritos-pagina-grade");
    if (grade) {
      /* Lista de desejos é painel de lista: formato lateral AMARO. */
      grade.innerHTML = itens.map(function (produto, i) {
        return listaLateralHTML(produto, false, i, "favoritos");
      }).join("");
      grade.hidden = itens.length === 0;
    }
    var vazio = $("#favoritos-pagina-vazio");
    if (vazio) vazio.hidden = itens.length > 0;
    var acoesDesejos = $("[data-desejos-acoes]");
    if (acoesDesejos) acoesDesejos.hidden = itens.length === 0;
    var contagem = $("#favoritos-pagina-contagem");
    if (contagem) {
      contagem.textContent = itens.length === 1
        ? "1 produto guardado"
        : itens.length + " produtos guardados";
    }
    restaurarFocoFavoritos();
    if (!itens.length && document.activeElement === document.body) {
      var explorar = $('[data-action="explorar-favoritos"]');
      if (explorar && estado.paginaFavoritos) explorar.focus();
    }
  }

  function linkListaDesejos() {
    var chaves = Object.keys(estado.favoritos);
    return urlCompartilhavel("#desejos=" +
      chaves.map(encodeURIComponent).join(","));
  }
  function compartilharDesejosWhatsApp() {
    var itens = itensFavoritos();
    if (!itens.length) return;
    var linhas = ["Minha lista de desejos da loja 💗", ""];
    itens.forEach(function (produto, i) {
      linhas.push((i + 1) + ". " + produto.nome + " — " +
        precoTexto(produto) +
        (produto.tipo === "achadinho" ? " (Achadinho Shopee)" : " (Loja Própria)"));
    });
    linhas.push("", "Veja a lista: " + linkListaDesejos());
    window.open("https://wa.me/?text=" +
      encodeURIComponent(linhas.join("\n")), "_blank", "noopener");
  }
  function mostrarPaginaFavoritosVisual(scrollY) {
    var pagina = $("#pagina-favoritos");
    if (!pagina) return;
    definirPainelFiltros(false, false);
    estado.paginaCategoria = null;
    estado.paginaFavoritos = true;
    estado.paginaAjuda = false;
    estado.somenteFavoritos = false;
    $$("main > section").forEach(function (secao) {
      secao.hidden = secao.id !== "pagina-favoritos";
    });
    document.body.classList.remove("em-categoria",
      "pagina-destaques-loja", "categoria-shopee-fundo", "categoria-loja-fundo");
    document.body.classList.add("em-favoritos");
    pararHero();
    renderizarPaginaFavoritos();
    atualizarContadores();
    atualizarNavAtiva();
    rolarInstantaneo(scrollY || 0);
  }
  function abrirPaginaFavoritos() {
    if (telaAtualEh("desejos")) return; /* reclicar coracao: nada muda */
    if (aplicandoTela) { mostrarPaginaFavoritosVisual(0); return; }
    empurrarTela({ tipo: "desejos" });
  }
  function fecharPaginaFavoritos() {
    if (!aplicandoTela && telaAtualEh("desejos")) { voltarTela(); return; }
    mostrarHomeVisual();
  }


  /* ------------- Pilha de navegação: voltar volta de onde veio -------------
     Cada tela empilhada guarda a origem (home/menu/mega/dropdown/
     categoria/desejos/busca), rolagem da página e do menu e, na
     categoria, filtros/ordenação/origem. Botão voltar interno,
     fechar painel/produto, overlay, Escape e voltar do navegador
     desempilham para a tela anterior, reabrindo menu/painel com
     entrada suave e restaurando a posição. Histórico sem duplicado:
     cada tela é um pushState com seu índice; popstate aplica a tela
     daquele índice (voltar desliza para a direita). */
  var pilhaTelas = [{ tipo: "home", secao: "#inicio", scrollY: 0 }];
  var indiceTela = 0;
  var aplicandoTela = false;
  var contextoOrigem = null; /* mega/dropdown de onde o clique veio */

  function telaAtual() { return pilhaTelas[indiceTela]; }
  function telaAtualEh(tipo, chave) {
    var tela = telaAtual();
    if (!tela || tela.tipo !== tipo) return false;
    if (tipo === "produto" && chave) {
      return tela.produtoTipo + ":" + tela.produtoId === chave;
    }
    return true;
  }
  function telaAncestral(tela, tipo) {
    var atual = tela;
    while (atual) {
      if (atual.tipo === tipo) return atual;
      atual = atual.fundo;
    }
    return null;
  }
  function atualizarSnapshotTopo() {
    var tela = telaAtual();
    if (!tela) return;
    if (tela.tipo === "home" || tela.tipo === "secao" ||
        tela.tipo === "mega" || tela.tipo === "dropdown") {
      tela.scrollY = window.scrollY || 0;
    } else if (tela.tipo === "menu") {
      tela.scrollY = window.scrollY || 0;
      tela.menuScroll = el.menu ? el.menu.scrollTop : 0;
    } else if (tela.tipo === "categoria") {
      Object.assign(tela, snapshotCategoriaAtual());
    } else if (tela.tipo === "desejos") {
      tela.scrollY = window.scrollY || 0;
    } else if (tela.tipo === "busca") {
      tela.termo = estado.busca;
    }
  }
  function hashDaTela(tela) {
    if (!tela) return "#inicio";
    switch (tela.tipo) {
      case "categoria":
        return normalizar(tela.nome) === "achadinhos da shopee"
          ? "#achadinhos" : "#categoria-" + slugCategoria(tela.nome);
      case "desejos": return "#lista-de-desejos";
      case "produto": return "#produto-" + tela.produtoTipo + "-" + tela.produtoId;
      case "ajuda": return "#ajuda";
      case "secao": return tela.secao || "#inicio";
      case "busca": case "carrinho": case "contato":
        return hashDaTela(tela.fundo);
      default: return tela.secao || "#inicio";
    }
  }
  function gravarHistorico(substituir) {
    if (!window.history || !history.pushState) return;
    try {
      var estadoHist = { lojaTela: indiceTela };
      if (substituir) history.replaceState(estadoHist, "", hashDaTela(telaAtual()));
      else history.pushState(estadoHist, "", hashDaTela(telaAtual()));
    } catch (e) { /* file:// sem histórico: pilha interna segue valendo */ }
  }
  function paginaDaTela(tela) {
    if (!tela) return "home";
    if (tela.tipo === "categoria" || tela.tipo === "desejos" ||
        tela.tipo === "ajuda") return tela.tipo;
    if (tela.tipo === "busca" || tela.tipo === "carrinho" ||
        tela.tipo === "contato" || tela.tipo === "produto") {
      return paginaDaTela(tela.fundo);
    }
    return "home";
  }
  function atualizarNavAtiva() {
    var tela = telaAtual();
    var secao = tela && (tela.tipo === "secao" || tela.tipo === "home")
      ? (tela.secao || "#inicio") : null;
    $$(".nav__link").forEach(function (link) {
      var ativo = !!secao && link.getAttribute("href") === secao;
      link.classList.toggle("is-active", ativo);
      if (ativo) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }
  function rolarParaSecao(hash, suave) {
    if (!hash || hash === "#inicio") {
      window.scrollTo({ top: 0, behavior: suave && !semAnimacao() ? "smooth" : "auto" });
      return;
    }
    var alvo = $(hash);
    if (alvo && alvo.scrollIntoView) {
      alvo.scrollIntoView({
        behavior: suave && !semAnimacao() ? "smooth" : "auto", block: "start"
      });
    }
  }
  function aplicarTela(tela, direcao, focoRetorno) {
    if (!tela) return;
    var paginaDestino = paginaDaTela(tela);
    var paginaAtual = estado.paginaCategoria ? "categoria"
      : estado.paginaFavoritos ? "desejos"
      : estado.paginaAjuda ? "ajuda" : "home";
    var trocaPagina = paginaDestino !== paginaAtual;
    function executar() {
      aplicandoTela = true;
      if (paginaDestino === "categoria") {
        var telaCategoria = tela.tipo === "categoria" ? tela : tela.fundo;
        mostrarPaginaCategoriaVisual(telaCategoria.nome, telaCategoria);
      } else if (paginaDestino === "ajuda") {
        mostrarAjudaVisual();
      } else if (paginaDestino === "desejos") {
        var telaDesejos = tela.tipo === "desejos" ? tela : tela.fundo;
        mostrarPaginaFavoritosVisual(telaDesejos ? telaDesejos.scrollY : 0);
      } else {
        mostrarHomeVisual();
        if (direcao === "voltar" || tela.tipo !== "secao") {
          /* Painel aberto da home mantém a página atrás onde estava:
             a rolagem é a guardada na tela do painel (ou na ancestral),
             nunca zero só por abrir menu/busca/carrinho/contato/produto. */
          var rolagemDestino = tela.scrollY;
          var ancestralRolagem = tela.fundo;
          while (rolagemDestino == null && ancestralRolagem) {
            rolagemDestino = ancestralRolagem.scrollY;
            ancestralRolagem = ancestralRolagem.fundo;
          }
          rolarInstantaneo(rolagemDestino || 0);
        }
      }
      /* Termo de busca só vive com a busca na pilha (aberta ou atrás do
         produto/carrinho vindo dela). Fechou a busca, a home volta
         limpa, sem grade filtrada sem aviso. */
      if (!telaAncestral(tela, "busca") && estado.busca) {
        estado.busca = "";
        el.camposBusca.forEach(function (campo) { campo.value = ""; });
        renderizarGrades();
      }
      /* Painéis: só o da tela atual fica aberto, mas o menu continua
         atrás de busca/carrinho/contato/produto vindos dele (inclusive
         menu -> busca -> produto): voltar à busca mostra o menu atrás
         e fechar a busca volta ao menu na rolagem guardada. */
      var telaMenuAtras = ["busca", "carrinho", "contato", "produto"]
        .indexOf(tela.tipo) !== -1
        ? telaAncestral(tela.fundo, "menu") : null;
      if (tela.tipo === "menu") {
        if (!trocaPagina) alternarMenuVisual(true, tela.menuScroll || 0);
      } else if (telaMenuAtras) {
        if (!painelAberto(el.menu)) {
          alternarMenuVisual(true, telaMenuAtras.menuScroll || 0);
        }
      } else if (painelAberto(el.menu)) {
        alternarMenuVisual(false);
      }
      if (tela.tipo === "busca") {
        if (tela.termo != null) {
          estado.busca = tela.termo;
          el.camposBusca.forEach(function (campo) { campo.value = estado.busca; });
        }
        abrirBusca();
      } else if (painelAberto(el.modalBusca)) fecharBusca();
      if (tela.tipo === "carrinho") abrirCarrinho();
      else if (painelAberto(el.drawer)) fecharCarrinho();
      if (tela.tipo === "contato") abrirContato();
      else if (painelAberto(el.modalContato)) fecharContato();
      if (tela.tipo === "produto") abrirModal(tela.produtoTipo, tela.produtoId);
      else if (painelAberto(el.modal)) fecharModal();
      if (tela.tipo !== "mega" && tela.tipo !== "dropdown") fecharDropdowns();
      sincronizarOverlay();
      atualizarNavAtiva();
      aplicandoTela = false;
    }
    function aoConcluir() {
      if (tela.tipo === "menu" && trocaPagina && telaAtual() === tela) {
        alternarMenuVisual(true, tela.menuScroll || 0);
      }
      if (tela.tipo === "mega" || tela.tipo === "dropdown") {
        abrirDropdownDaTela(tela);
      }
      if (tela.tipo === "secao" && direcao !== "voltar") {
        rolarParaSecao(tela.secao, true);
      }
      if (direcao === "voltar" && focoRetorno) focoRetorno();
    }
    if (trocaPagina) trocarPagina(executar, direcao, aoConcluir);
    else { executar(); aoConcluir(); }
  }
  function empurrarTela(tela) {
    atualizarSnapshotTopo();
    /* Produto sobre produto NAO empilha (erro relatado pelo Edvaldo):
       clicar item A -> B -> C e apertar Voltar voltava item por item.
       O item novo SUBSTITUI o anterior na pilha (mesma entrada do
       historico), guardando a tela de onde entrou nos itens (ex.:
       Achadinhos/home) como fundo: um Voltar so sai direto para ela.
       Telas intermediarias (busca/menu sobre o item) ficam marcadas
       "saltar" e o voltar pula por cima delas de uma vez. */
    if (tela.tipo === "produto") {
      var primeiroProduto = -1;
      for (var iProd = 0; iProd <= indiceTela; iProd++) {
        if (pilhaTelas[iProd] && pilhaTelas[iProd].tipo === "produto" &&
            !pilhaTelas[iProd].saltar) { primeiroProduto = iProd; break; }
      }
      if (primeiroProduto !== -1) {
        var telaBase = pilhaTelas[primeiroProduto];
        for (var iSaltar = primeiroProduto; iSaltar < indiceTela; iSaltar++) {
          pilhaTelas[iSaltar].saltar = true;
        }
        contextoOrigem = null;
        tela.focoRetorno = telaBase.focoRetorno;
        tela.fundo = telaBase.fundo;
        tela.scrollY = telaBase.scrollY;
        pilhaTelas = pilhaTelas.slice(0, indiceTela + 1);
        pilhaTelas[indiceTela] = tela;
        gravarHistorico(true); /* substitui: historico nao cresce */
        aplicarTela(tela, "avancar");
        return;
      }
    }
    /* Clique vindo do mega-menu/dropdown PC: a origem entra na pilha
       para o voltar reabri-la sobre a home. */
    if (contextoOrigem && (telaAtual().tipo === "home" ||
        telaAtual().tipo === "secao")) {
      pilhaTelas = pilhaTelas.slice(0, indiceTela + 1);
      contextoOrigem.scrollY = window.scrollY || 0;
      pilhaTelas.push(contextoOrigem);
      indiceTela++;
      gravarHistorico(false);
    }
    contextoOrigem = null;
    tela.focoRetorno = capturarFoco(document.body);
    tela.fundo = telaAtual();
    if (["menu", "busca", "carrinho", "contato", "produto"]
        .indexOf(tela.tipo) !== -1 && tela.scrollY == null) {
      tela.scrollY = window.scrollY || 0;
    }
    pilhaTelas = pilhaTelas.slice(0, indiceTela + 1);
    pilhaTelas.push(tela);
    indiceTela++;
    gravarHistorico(false);
    /* Menu/mega fecham já no clique, junto da transição de página. */
    if (tela.fundo.tipo === "menu" &&
        ["categoria", "desejos", "secao", "ajuda"].indexOf(tela.tipo) !== -1) {
      alternarMenuVisual(false);
    }
    if ((tela.fundo.tipo === "mega" || tela.fundo.tipo === "dropdown")) {
      fecharDropdowns();
    }
    aplicarTela(tela, "avancar");
  }
  function substituirTelaAtual(tela) {
    atualizarSnapshotTopo();
    if (tela.scrollY == null) {
      tela.scrollY = telaAtual().scrollY != null
        ? telaAtual().scrollY : (window.scrollY || 0);
    }
    tela.fundo = telaAtual().fundo || pilhaTelas[indiceTela - 1] || telaAtual();
    pilhaTelas[indiceTela] = tela;
    gravarHistorico(true);
    aplicarTela(tela, "avancar");
  }
  function voltarTela() {
    if (indiceTela <= 0) return false;
    atualizarSnapshotTopo();
    /* Pula telas marcadas "saltar" (itens intermediarios): voltar
       sai tudo de uma vez para a tela de onde entrou nos itens. */
    var destino = indiceTela - 1;
    while (destino > 0 && pilhaTelas[destino] &&
           pilhaTelas[destino].saltar) destino--;
    var estadoHist = window.history && history.state;
    if (estadoHist && estadoHist.lojaTela === indiceTela) {
      history.go(destino - indiceTela); /* popstate aplica o destino */
    } else {
      var focoVoltar = telaAtual().focoRetorno;
      indiceTela = destino;
      aplicarTela(telaAtual(), "voltar", focoVoltar);
    }
    return true;
  }
  function navegarSecao(hash) {
    if (hash === "#ajuda" || hash === "#sobre" || hash === "#beneficios") {
      abrirPaginaAjuda();
      return;
    }
    if (hash === "#achadinhos") {
      abrirPaginaCategoria("Achadinhos da Shopee", "achadinho");
      return;
    }
    var tela = telaAtual();
    if ((tela.tipo === "home" || tela.tipo === "secao") &&
        (tela.secao || "#inicio") === hash &&
        !estado.paginaCategoria && !estado.paginaFavoritos) {
      rolarParaSecao(hash, true);
      return;
    }
    empurrarTela({ tipo: "secao", secao: hash, scrollY: 0 });
  }
  function ligarPilhaNavegacao() {
    window.addEventListener("popstate", function (evento) {
      var destino = evento.state && typeof evento.state.lojaTela === "number"
        ? evento.state.lojaTela : 0;
      if (destino === indiceTela || !pilhaTelas[destino]) return;
      /* Voltar/avancar do navegador caindo numa tela "saltar" (item
         intermediario substituido): continua no mesmo sentido ate
         a tela de verdade, sem mostrar item por item. */
      if (pilhaTelas[destino].saltar) {
        if (destino < indiceTela) history.back();
        else history.forward();
        return;
      }
      atualizarSnapshotTopo();
      var direcao = destino < indiceTela ? "voltar" : "avancar";
      var focoPop = direcao === "voltar" ? telaAtual().focoRetorno : null;
      indiceTela = destino;
      aplicarTela(telaAtual(), direcao, focoPop);
    });
  }
  function iniciarPilha(hashInicial) {
    gravarHistorico(true);
    if (hashInicial === "#achadinhos") {
      pilhaTelas.push({ tipo: "categoria", fundo: pilhaTelas[0],
        nome: "Achadinhos da Shopee", origem: "achadinho" });
      indiceTela = 1;
      gravarHistorico(false);
      aplicarTela(telaAtual(), "avancar");
    } else if (hashInicial.indexOf("#categoria-") === 0) {
      var nomeInicial = categoriaPorSlug(hashInicial.replace("#categoria-", ""));
      pilhaTelas.push({ tipo: "categoria", fundo: pilhaTelas[0],
        nome: nomeInicial,
        origem: normalizar(nomeInicial) === "achadinhos da shopee" ? "achadinho"
          : ehVistaEspecial(nomeInicial) ? "proprio" : "todas" });
      indiceTela = 1;
      gravarHistorico(false);
      aplicarTela(telaAtual(), "avancar");
    } else if (hashInicial.indexOf("#desejos=") === 0) {
      decodeURIComponent(hashInicial.replace("#desejos=", ""))
        .split(",").filter(Boolean).forEach(function (chave) {
          var partes = chave.split(":");
          var tipo = partes.shift();
          if (buscarProduto(tipo, partes.join(":"))) {
            estado.favoritos[chave] = true;
          }
        });
      persistirFavoritos();
      atualizarContadores();
      pilhaTelas.push({ tipo: "desejos", fundo: pilhaTelas[0] });
      indiceTela = 1;
      gravarHistorico(false);
      aplicarTela(telaAtual(), "avancar");
    } else if (hashInicial === "#lista-de-desejos" || hashInicial === "#favoritos") {
      pilhaTelas.push({ tipo: "desejos", fundo: pilhaTelas[0] });
      indiceTela = 1;
      gravarHistorico(false);
      aplicarTela(telaAtual(), "avancar");
    } else if (hashInicial.indexOf("#produto-") === 0) {
      var resto = hashInicial.replace("#produto-", "");
      var corte = resto.indexOf("-");
      var tipoProd = resto.slice(0, corte), idProd = resto.slice(corte + 1);
      if (buscarProduto(tipoProd, idProd)) {
        pilhaTelas.push({ tipo: "produto", fundo: pilhaTelas[0],
          produtoTipo: tipoProd, produtoId: idProd });
        indiceTela = 1;
        gravarHistorico(false);
        aplicarTela(telaAtual(), "avancar");
      }
    } else if (hashInicial === "#ajuda" || hashInicial === "#sobre" ||
               hashInicial === "#beneficios") {
      /* Recarregamento/atualizacao nunca cai em Ajuda: volta para a
         home e limpa a ancora antiga. Ajuda abre so pelo clique. */
      pilhaTelas[0].secao = "#inicio";
      gravarHistorico(true);
      mostrarHomeVisual();
      rolarInstantaneo(0);
    } else if (hashInicial === "#descubra-seu-tamanho") {
      abrirMoldeTamanho();
    } else if (hashInicial && hashInicial !== "#inicio" && $(hashInicial)) {
      pilhaTelas[0].secao = hashInicial;
      gravarHistorico(true);
      rolarParaSecao(hashInicial, false);
    }
  }

  /* Dropdowns/mega PC — comportamento definido:
     - Categorias: clicar (nome ou setinha) alterna o mega-menu, sem
       navegar para a seção. Clicar de novo fecha.
     - Loja Própria/Achadinhos: clicar no nome navega para a seção;
       clicar na setinha alterna o dropdown sem navegar.
     - Hover e foco também abrem; clique fora e Esc fecham de verdade
       (fechado forçado vence hover/focus-within até sair e voltar).
     - Teclado: focar abre, Tab entra nos itens, Esc fecha e devolve
       o foco ao link sem reabrir; Enter no nome navega (Loja/
       Achadinhos) ou alterna (Categorias). */
  function itensDropdown() {
    return $$(".nav__item--has-dropdown");
  }
  function fecharDropdowns(exceto) {
    itensDropdown().forEach(function (item) {
      if (item === exceto) return;
      item.classList.remove("is-open", "is-hover");
      /* Fechado forçado: hover/focus-within do clique de navegação não
         mantêm o dropdown/mega aberto sobre a categoria/seção. O
         próximo hover/foco de verdade (sair e voltar) remove a marca
         no pointerenter/focusin e reabre normalmente. */
      item.classList.add("is-fechado-forcado");
      var link = $("[data-dropdown-toggle]", item);
      if (link) link.setAttribute("aria-expanded", "false");
    });
  }
  function dropdownVisivel(item) {
    return !!item && !item.classList.contains("is-fechado-forcado") &&
      (item.classList.contains("is-open") ||
       item.classList.contains("is-hover") ||
       item.contains(document.activeElement));
  }
  function fecharDropdownVisual(item) {
    if (!item) return;
    item.classList.remove("is-open", "is-hover");
    item.classList.add("is-fechado-forcado");
    var link = $("[data-dropdown-toggle]", item);
    if (link) link.setAttribute("aria-expanded", "false");
  }
  function alternarDropdownVisual(item) {
    if (dropdownVisivel(item)) fecharDropdownVisual(item);
    else abrirDropdownVisual(item);
  }
  function abrirDropdownVisual(item) {
    if (!item) return;
    fecharDropdowns(item);
    item.classList.remove("is-fechado-forcado");
    item.classList.add("is-open");
    var link = $("[data-dropdown-toggle]", item);
    if (link) link.setAttribute("aria-expanded", "true");
    ajustarMega(item);
  }
  function abrirDropdownDaTela(tela) {
    var itens = itensDropdown();
    var item = tela.tipo === "mega"
      ? $(".nav__item--mega")
      : itens[tela.indiceItem || 0];
    if (item && window.matchMedia("(min-width: 821px)").matches) {
      abrirDropdownVisual(item);
    }
  }
  function ajustarMega(item) {
    var mega = $(".nav__mega", item);
    if (!mega) return;
    var largura = Math.min(760, window.innerWidth * 0.92);
    var centro = item.getBoundingClientRect().left +
      item.getBoundingClientRect().width / 2;
    var desloc = 0;
    if (centro - largura / 2 < 16) desloc = 16 - (centro - largura / 2);
    if (centro + largura / 2 > window.innerWidth - 16) {
      desloc = window.innerWidth - 16 - (centro + largura / 2);
    }
    mega.style.setProperty("--mega-shift", desloc + "px");
  }
  function ligarDropdownsPC() {
    itensDropdown().forEach(function (item, indiceItem) {
      var link = $("[data-dropdown-toggle]", item);
      item.addEventListener("pointerenter", function (ev) {
        if (ev.pointerType !== "mouse") return;
        /* Fechado (escolha feita, toggle, fora ou Esc): hover nao
           reabre; so clicar de novo no item abre. */
        if (item.classList.contains("is-fechado-forcado")) return;
        item.classList.add("is-hover");
        if (link) link.setAttribute("aria-expanded", "true");
        ajustarMega(item);
      });
      item.addEventListener("pointerleave", function (ev) {
        if (ev.pointerType !== "mouse") return;
        item.classList.remove("is-open", "is-hover");
        if (link) link.setAttribute("aria-expanded", "false");
      });
      item.addEventListener("focusin", function (ev) {
        /* Mover o foco dentro do item (ex.: Esc devolvendo o foco ao
           link) nao reabre o que foi fechado de proposito. So entrar
           vindo de fora limpa o fechado forcado. */
        if (item.classList.contains("is-fechado-forcado")) {
          if (link) link.setAttribute("aria-expanded", "false");
          return;
        }
        if (ev.relatedTarget && item.contains(ev.relatedTarget)) {
          if (link) link.setAttribute("aria-expanded", "true");
          return;
        }
        if (link) link.setAttribute("aria-expanded", "true");
        ajustarMega(item);
      });
      item.addEventListener("focusout", function (ev) {
        if (!item.contains(ev.relatedTarget)) {
          item.classList.remove("is-open", "is-hover");
          if (link) link.setAttribute("aria-expanded", "false");
        }
      });
      if (link) link.setAttribute("data-indice-dropdown", String(indiceItem));
    });
    document.addEventListener("pointerdown", function (ev) {
      if (!ev.target.closest(".nav__item--has-dropdown")) fecharDropdowns();
    });
  }

  /* Focus trap básico: com painel/modal aberto, Tab circula só dentro
     do painel do topo da pilha (menu atrás da busca não recebe foco). */
  function prenderFocoNoPainel(evento) {
    var porTipo = {
      menu: el.menu, busca: el.modalBusca, carrinho: el.drawer,
      contato: el.modalContato, produto: el.modal
    };
    var painel = porTipo[telaAtual() && telaAtual().tipo];
    if (!painelAberto(painel)) {
      painel = [el.modal, el.modalBusca, el.modalContato, el.drawer,
        $("#categoria-filtros"), el.menu].filter(painelAberto)[0] || null;
    }
    if (!painel) return false;
    var focaveis = $$('a[href], button, input, select, textarea, ' +
      '[tabindex]:not([tabindex="-1"])', painel).filter(function (item) {
      return !item.disabled && item.type !== "hidden" &&
        !item.closest("[hidden]") &&
        item.getAttribute("tabindex") !== "-1";
    });
    if (!focaveis.length) { evento.preventDefault(); return true; }
    var primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
    var ativo = document.activeElement;
    if (focaveis.indexOf(ativo) === -1) {
      evento.preventDefault();
      (evento.shiftKey ? ultimo : primeiro).focus();
      return true;
    }
    if (evento.shiftKey && ativo === primeiro) {
      evento.preventDefault(); ultimo.focus(); return true;
    }
    if (!evento.shiftKey && ativo === ultimo) {
      evento.preventDefault(); primeiro.focus(); return true;
    }
    return false;
  }

  /* ------- Home: colecoes, quiz, vistos, FAQ ------- */
  var ATALHOS_MENU = [
    { rotulo: "Novidades", categoria: "Novidades" },
    { rotulo: "Ofertas", categoria: "Ofertas" },
    { rotulo: "Destaques da loja", categoria: "Destaques da loja" },
    { rotulo: "Com bojo", necessidade: "com-bojo" },
    { rotulo: "Sem bojo", necessidade: "sem-bojo" },
    { rotulo: "Com aro", necessidade: "com-aro" },
    { rotulo: "Sem aro", necessidade: "sem-aro" },
    { rotulo: "Fio", necessidade: "fio" },
    { rotulo: "Cintura alta", necessidade: "cintura-alta" },
    { rotulo: "Kit", necessidade: "kit" },
    { rotulo: "Achadinhos da Shopee", categoria: "Achadinhos da Shopee" },
    { rotulo: "Descubra seu tamanho", moldeTamanho: true },
    { rotulo: "Ajuda e trocas", secao: "#ajuda" }
  ];
  /* Atalhos por necessidade (item 8): abrem a pagina da categoria
     ja com o filtro existente aplicado (bojo/aro/modelo). */
  function abrirAtalhoNecessidade(chave) {
    function preset(grupo, valores) {
      var lingerie = { bojo: {}, aro: {}, modelo: {}, tecido: {},
        sustentacao: {}, plusSize: false, soDisponiveis: false };
      valores.forEach(function (v) { lingerie[grupo][v] = true; });
      return { lingerie: lingerie };
    }
    switch (chave) {
      case "com-bojo":
        abrirPaginaCategoria("Lingerie", "todas",
          preset("bojo", ["com bojo", "bojo removivel"])); return;
      case "sem-bojo":
        abrirPaginaCategoria("Lingerie", "todas", preset("bojo", ["sem bojo"])); return;
      case "com-aro":
        abrirPaginaCategoria("Lingerie", "todas", preset("aro", ["com aro"])); return;
      case "sem-aro":
        abrirPaginaCategoria("Lingerie", "todas", preset("aro", ["sem aro"])); return;
      case "fio":
        abrirPaginaCategoria("Calcinhas", "todas", preset("modelo", ["fio"])); return;
      case "cintura-alta":
        abrirPaginaCategoria("Calcinhas", "todas",
          preset("modelo", ["cintura alta"])); return;
      case "kit":
        abrirPaginaCategoria("Kits", "todas"); return;
    }
  }
  function renderizarMenuDoisNiveis() {
    var ocasioes = colecoesOcasiao();
    var htmlOcasioes = ocasioes.length
      ? ocasioes.map(function (colecao) {
          return '<button type="button" class="menu-atalho" data-acao="abrir-colecao" data-categoria="' +
            escaparHTML(colecao.nome) + '">' + escaparHTML(colecao.nome) +
            ' <small>(' + colecao.total + ")</small></button>";
        }).join("")
      : '<p class="menu-atalhos__vazio">Coleções por ocasião aparecem aqui quando o catálogo tiver ocasiões cadastradas.</p>';
    $$("[data-menu-ocasioes]").forEach(function (caixa) {
      caixa.innerHTML = htmlOcasioes;
    });
    var htmlAtalhos = ATALHOS_MENU.map(function (atalho) {
      if (atalho.necessidade) {
        return '<button type="button" class="menu-atalho" data-acao="atalho-necessidade" data-necessidade="' +
          atalho.necessidade + '">' + escaparHTML(atalho.rotulo) + "</button>";
      }
      if (atalho.moldeTamanho) {
        return '<button type="button" class="menu-atalho" data-acao="abrir-molde-tamanho">' +
          escaparHTML(atalho.rotulo) + "</button>";
      }
      return atalho.categoria
        ? '<button type="button" class="menu-atalho" data-acao="abrir-colecao" data-categoria="' +
          escaparHTML(atalho.categoria) + '">' + escaparHTML(atalho.rotulo) + "</button>"
        : '<button type="button" class="menu-atalho" data-acao="ir-secao" data-secao="' +
          atalho.secao + '">' + escaparHTML(atalho.rotulo) + "</button>";
    }).join("");
    $$("[data-menu-atalhos]").forEach(function (caixa) {
      caixa.innerHTML = htmlAtalhos;
    });
    var gradeColecoes = $("[data-colecoes]");
    if (gradeColecoes) {
      gradeColecoes.innerHTML = ocasioes.length
        ? ocasioes.map(function (colecao) {
            return '<button type="button" class="colecao-card" data-acao="abrir-colecao" data-categoria="' +
              escaparHTML(colecao.nome) + '"><strong>' +
              escaparHTML(colecao.nome) + "</strong><span>" + colecao.total +
              (colecao.total === 1 ? " peça" : " peças") + "</span></button>";
          }).join("")
        : '<p class="secao-subtitulo">As coleções por ocasião aparecem aqui assim que o catálogo tiver ocasiões cadastradas nas peças.</p>';
    }
  }
  function renderizarMeuTamanho() {
    var caixa = $("[data-meu-tamanho]");
    if (!caixa) return;
    var salvo = meuTamanhoSalvo();
    caixa.innerHTML = salvo
      ? '<p class="meu-tamanho-salvo"><strong>Seu tamanho ficou salvo neste aparelho:</strong> ' +
        escaparHTML(salvo.geral) +
        (salvo.sutia ? " · sutiã " + escaparHTML(salvo.sutia) : "") +
        (salvo.calcinha ? " · calcinha " + escaparHTML(salvo.calcinha) : "") +
        '.<br>Toque em <strong>"Ver itens no meu tamanho"</strong> para ver as peças certas para você.</p>' +
        '<div class="quiz-acoes">' +
        '<button type="button" class="button button--primary" data-acao="ver-meu-tamanho-categoria">Ver itens no meu tamanho</button>' +
        '<button type="button" class="button button--ghost" data-acao="apagar-meu-tamanho">Apagar meu tamanho</button>' +
        "</div>"
      : "";
  }
  function renderizarVistos() {
    var secao = $("#vistos-recentemente");
    var grade = $("[data-vistos-grade]");
    if (!secao || !grade) return;
    var vistos = produtosVistos().slice(0, 8);
    secao.hidden = !vistos.length;
    /* Histórico/vistos: lista lateral AMARO, não grade. */
    grade.innerHTML = vistos.map(function (produto, i) {
      return listaLateralHTML(produto, false, i);
    }).join("");
  }
  var FAQ_CATEGORIAS = [
    { titulo: "Tamanhos", itens: [
      ["Como sei meu tamanho?",
       "Use o Descobrir meu tamanho aqui do site: informe suas medidas e ele sugere o tamanho. Na dúvida, fale com a loja."],
      ["Estou entre dois tamanhos, e agora?",
       "Depende da peça: renda estica mais, modelador aperta mais. Fale com a loja antes de fechar que a gente ajuda a escolher."]] },
    { titulo: "Entrega e frete", itens: [
      ["Qual o prazo e o frete para meu CEP?",
       "Prazo e frete dependem do seu CEP e são informados pela loja antes de fechar o pedido. Vale só para a Loja Própria; nos Achadinhos, quem entrega é a Shopee."]] },
    { titulo: "Troca", itens: [
      ["Posso trocar se não servir?",
       "Por higiene, peça íntima só troca sem uso e com etiqueta e lacre intactos. Prazos e envio são informados pela loja."]] },
    { titulo: "Pagamento", itens: [
      ["Como pago?",
       "As formas de pagamento são informadas pela loja antes de fechar o pedido."]] },
    { titulo: "Achadinhos", itens: [
      ["Achadinho é da loja?",
       "Não: é produto da Shopee, indicado pela loja. Compra, pagamento, frete, prazo e troca são com a Shopee/vendedor, e os benefícios da nossa loja não valem lá."]] }
  ];
  function renderizarFaq() {
    var caixa = $("[data-faq]");
    if (!caixa) return;
    caixa.innerHTML = FAQ_CATEGORIAS.map(function (categoria) {
      return '<h3 class="faq-categoria">' + escaparHTML(categoria.titulo) +
        "</h3>" + categoria.itens.map(function (item) {
          return '<details class="detalhe-item"><summary>' +
            escaparHTML(item[0]) + "</summary><p>" + escaparHTML(item[1]) +
            '</p></details>';
        }).join("");
    }).join("");
  }

  /* ------- Molde de tamanho: abre sobre a tela, sem rolar a pagina.
     Mesma animacao leve das trocas de tela (paginaEntrando). ------- */
  var moldeCategoria = "Loja Própria";
  var moldeFocoRetorno = null;
  function renderizarMoldeCategorias() {
    var caixa = $("[data-molde-categorias]");
    if (!caixa) return;
    var opcoes = ["Loja Própria"].concat(categorias
      .filter(function (c) { return !c.virtual; })
      .map(function (c) { return c.nome; }));
    var htmlCategorias = opcoes.map(function (nome) {
      var ativa = nome === moldeCategoria;
      return '<button type="button" class="molde-tamanho__categoria' +
        (ativa ? " selecionada" : "") + '" data-acao="molde-categoria" ' +
        'data-categoria="' + escaparHTML(nome) + '" aria-pressed="' + ativa +
        '">' + escaparHTML(nome) + "</button>";
    }).join("");
    caixa.innerHTML = htmlCategorias;
    var painel = $("[data-molde-categorias-painel]");
    if (painel) painel.innerHTML = htmlCategorias;
  }
  function abrirMoldeCategorias() {
    var painel = $("#molde-categorias");
    if (!painel) return;
    renderizarMoldeCategorias();
    painel.hidden = false;
    var caixa = $(".molde-categorias__caixa", painel);
    if (caixa && !semAnimacao()) {
      caixa.classList.remove("molde-entrando");
      void caixa.offsetWidth;
      caixa.classList.add("molde-entrando");
    }
    var fechar = $(".molde-tamanho__fechar", painel);
    if (fechar) fechar.focus({ preventScroll: true });
  }
  function fecharMoldeCategorias() {
    var painel = $("#molde-categorias");
    if (painel) painel.hidden = true;
  }
  function abrirMoldeTamanho() {
    var molde = $("#molde-tamanho");
    if (!molde) return;
    fecharDropdowns();
    if (estado.paginaCategoria || estado.paginaFavoritos) {
      /* veio de outra tela: fecha a pagina e volta para a home antes */
    }
    moldeFocoRetorno = document.activeElement;
    /* Aberto de item/aba Shopee: botoes em laranja elegante Shopee.
       Fora da Shopee, vinho/vermelho da loja como sempre. */
    var contextoShopee =
      (estado.modalProduto && estado.modalProduto.tipo === "achadinho") ||
      (estado.quickProduto && estado.quickProduto.tipo === "achadinho") ||
      document.body.classList.contains("em-achadinhos") ||
      !!(document.activeElement && document.activeElement.closest &&
        document.activeElement.closest(
          ".product-modal--shopee,.quickview__painel--shopee,#pagina-achadinhos,.achadinhos"));
    molde.classList.toggle("molde-tamanho--shopee", !!contextoShopee);
    renderizarMoldeCategorias();
    renderizarMeuTamanho();
    molde.hidden = false;
    document.body.classList.add("molde-aberto");
    var caixa = $(".molde-tamanho__caixa", molde);
    if (caixa && !semAnimacao()) {
      caixa.classList.remove("molde-entrando");
      void caixa.offsetWidth;
      caixa.classList.add("molde-entrando");
    }
    var primeiro = ehCelular()
      ? ($(".molde-tamanho__fechar", molde) || $("input", molde))
      : ($("input", molde) || $(".molde-tamanho__fechar", molde));
    if (primeiro) primeiro.focus({ preventScroll: true });
  }
  function fecharMoldeTamanho() {
    fecharMoldeCategorias();
    var molde = $("#molde-tamanho");
    if (!molde || molde.hidden) return;
    molde.hidden = true;
    document.body.classList.remove("molde-aberto");
    if (moldeFocoRetorno && moldeFocoRetorno.focus) {
      moldeFocoRetorno.focus({ preventScroll: true });
    }
  }
  function verPecasMeuTamanho(categoria) {
    var salvo = meuTamanhoSalvo();
    if (!salvo) {
      mostrarToast("Descubra seu tamanho primeiro, aqui no molde.", true);
      abrirMoldeTamanho();
      return;
    }
    fecharMoldeTamanho();
    /* Quick View nao vive na pilha de telas: sem fechar, a categoria
       abria ATRAS do grandao e parecia que nada aconteceu. */
    if (quickViewAberta()) fecharQuickView();
    var preset = { tamanhos: {} };
    preset.tamanhos[normalizar(salvo.geral)] = true;
    var nome = categoria || moldeCategoria || "Loja Própria";
    abrirPaginaCategoria(nome, nome === "Loja Própria" ? "proprio" : "todas",
      preset);
  }
  function ligarQuizTamanho() {
    var form = $("[data-quiz-tamanho]");
    if (!form || form.getAttribute("data-ligado")) return;
    form.setAttribute("data-ligado", "1");
    form.addEventListener("submit", function (evento) {
      evento.preventDefault();
      function numero(nome) {
        var campo = form.elements[nome];
        var valor = campo ? Number(String(campo.value).replace(",", ".")) : NaN;
        return isFinite(valor) && valor > 0 ? valor : null;
      }
      var medidas = {
        abaixoBusto: numero("abaixoBusto"), busto: numero("busto"),
        cintura: numero("cintura"), quadril: numero("quadril")
      };
      var resultado = $("[data-quiz-resultado]");
      var faixas = { abaixoBusto: [45, 160], busto: [55, 180],
        cintura: [40, 180], quadril: [55, 200] };
      var invalida = Object.keys(faixas).some(function (chave) {
        return medidas[chave] != null &&
          (medidas[chave] < faixas[chave][0] || medidas[chave] > faixas[chave][1]);
      });
      if (invalida) {
        if (resultado) {
          resultado.innerHTML = '<p class="quiz-erro">Confira as medidas em centímetros (ex.: abaixo do busto 78, busto 94, cintura 74, quadril 102). Seu tamanho salvo não foi alterado.</p>';
        }
        return;
      }
      if (!medidas.abaixoBusto && !medidas.busto &&
          !medidas.cintura && !medidas.quadril) {
        if (resultado) {
          resultado.innerHTML = '<p class="quiz-erro">Preencha pelo menos uma medida em centímetros para descobrir seu tamanho.</p>';
        }
        return;
      }
      var sugestao = sugerirTamanho(medidas);
      salvarStorage(CHAVE_MEU_TAMANHO, {
        geral: sugestao.geral, sutia: sugestao.sutia,
        calcinha: sugestao.calcinha, medidas: medidas
      });
      var partesMedidas = [];
      if (medidas.abaixoBusto) partesMedidas.push("abaixo do busto " + medidas.abaixoBusto + " cm");
      if (medidas.busto) partesMedidas.push("busto " + medidas.busto + " cm");
      if (medidas.cintura) partesMedidas.push("cintura " + medidas.cintura + " cm");
      if (medidas.quadril) partesMedidas.push("quadril " + medidas.quadril + " cm");
      if (resultado) {
        resultado.innerHTML =
          '<p class="quiz-sugestao">Seu tamanho sugerido: <strong>' +
          escaparHTML(sugestao.geral) + "</strong>" +
          (sugestao.sutia ? " · sutiã " + escaparHTML(sugestao.sutia) : "") +
          (sugestao.calcinha ? " · calcinha " + escaparHTML(sugestao.calcinha) : "") +
          (sugestao.copa ? " · " + escaparHTML(sugestao.copa) : "") + "</p>" +
          '<p class="exemplo-aviso">Sugestão a partir das medidas que você informou — confira o caimento de cada peça. Seu tamanho ficou salvo neste aparelho.</p>' +
          '<div class="quiz-acoes">' +
          '<a class="button button--whatsapp" target="_blank" rel="noopener" href="' +
          escaparHTML(linkWhatsApp("Olá! Descobri meu tamanho no site: " +
            sugestao.geral + " (" + partesMedidas.join(", ") +
            "). Pode me ajudar a escolher uma peça?")) +
          '">Mandar meu tamanho no WhatsApp</a>' +
          '<button type="button" class="button button--primary" data-acao="ver-meu-tamanho-categoria">Ver itens no meu tamanho</button>' +
          "</div>";
      }
      renderizarMeuTamanho();
      renderizarGrades();
      renderizarVistos();
      if (estado.paginaCategoria) renderizarPaginaCategoria();
      mostrarToast("Seu tamanho (" + sugestao.geral + ") ficou salvo 💗");
    });
  }

  function ligarSacolaExtras() {
    var campoCartao = $("[data-mensagem-cartao]");
    var discreta = $("[data-embalagem-discreta]");
    var presente = $("[data-embalagem-presente]");
    var caixaCartao = $("[data-cartao-presente]");
    if (discreta) discreta.addEventListener("change", function () {
      estado.embalagemDiscreta = discreta.checked;
    });
    if (presente) presente.addEventListener("change", function () {
      estado.embalagemPresente = presente.checked;
      if (caixaCartao) caixaCartao.hidden = !presente.checked;
    });
    if (campoCartao) campoCartao.addEventListener("input", function () {
      estado.mensagemCartao = campoCartao.value.trim();
    });
    var campoCupom = $("[data-cupom-campo]");
    if (campoCupom) campoCupom.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); aplicarCupom(); }
    });
  }
  function aplicarCupom() {
    var campo = $("[data-cupom-campo]");
    var feedback = $("[data-cupom-feedback]");
    var codigo = campo ? campo.value.trim().toUpperCase() : "";
    function responder(texto, erro) {
      if (feedback) {
        feedback.textContent = texto;
        feedback.classList.toggle("erro", !!erro);
      }
      mostrarToast(texto, erro);
    }
    if (!codigo) { responder("Digite o código do cupom.", true); return; }
    if (codigo !== CUPOM_EXEMPLO.codigo) {
      estado.cupomAplicado = null;
      renderizarCarrinho();
      responder("Cupom não reconhecido. Confira o código e tente de novo.", true);
      return;
    }
    if (subtotalCarrinho() < CUPOM_EXEMPLO.minimo) {
      responder("Este cupom (exemplo) vale em pedidos da Loja Própria a partir de " +
        formatarPreco(CUPOM_EXEMPLO.minimo) + ".", true);
      return;
    }
    estado.cupomAplicado = codigo;
    renderizarCarrinho();
    responder("Cupom aplicado: − " + formatarPreco(descontoCupom()) +
      " (exemplo). O código vai na mensagem do WhatsApp.", false);
  }

  /* --------------------------------- Eventos -------------------------------- */

  function ligarEventos() {
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") fecharMoldeTamanho();
    });
    // Delegação geral: cards, filtros, modal e drawer são re-renderizados.
    document.addEventListener("click", function (evento) {
      /* Dropdown/mega PC: Categorias alterna sem navegar; nos
         dropdowns, a setinha alterna e o nome navega para a secao
         (fluxo de secao abaixo). Vale mouse, toque e Enter. */
      var linkDropdown = evento.target.closest("[data-dropdown-toggle]");
      if (linkDropdown && window.matchMedia("(min-width: 821px)").matches) {
        var itemDropdown = linkDropdown.closest(".nav__item--has-dropdown");
        var ehMega = linkDropdown.getAttribute("data-dropdown-toggle") === "mega";
        var naSetinha = !!evento.target.closest("[data-dropdown-chevron]");
        if (ehMega || naSetinha) {
          evento.preventDefault();
          alternarDropdownVisual(itemDropdown);
          return;
        }
      }
      var alvo = evento.target.closest("[data-acao], [data-action], " +
        "[data-categoria], [data-category-link], [data-search-term], " +
        "[data-info-link], [data-card-destino], " +
        "#btn-carrinho, .btn-carrinho, [data-abrir-carrinho], " +
        "#btn-fechar-carrinho, #btn-finalizar, #btn-continuar-comprando, " +
        "#btn-favoritos, .btn-favoritos, [data-filtro-favoritos], " +
        "#btn-menu, #btn-menu-mobile, .btn-menu, [data-abrir-menu], " +
        "#btn-fechar-menu, .btn-fechar-menu, [data-fechar-menu]");
      if (!alvo) {
        // Clique no fundo do modal (fora da caixa) volta de onde veio.
        if (evento.target === el.modal) fecharModal();
        else if (el.modalBusca && evento.target === el.modalBusca) fecharBusca();
        else if (el.modalContato && evento.target === el.modalContato) fecharContato();
        else {
          /* Navegacao para secao: handler unico (menu, nav PC, logo,
             rodape, showcase). preventDefault + pilha + rola apos a
             transicao quando sai de categoria/desejos. */
          /* Skip-link: interceptar para nao resolver "#conteudo"
             contra a <base> do htmlpreview e sair da loja. */
          var linkPular = evento.target.closest(
            'a.skip-link, a[href="#conteudo"]');
          if (linkPular) {
            evento.preventDefault();
            var conteudo = document.getElementById("conteudo");
            if (conteudo) {
              conteudo.focus({preventScroll: true});
              conteudo.scrollIntoView();
            }
            return;
          }
          var linkDescobrir = evento.target.closest(
            'a[href="#descubra-seu-tamanho"]');
          if (linkDescobrir) {
            evento.preventDefault();
            abrirMoldeTamanho();
            return;
          }
          var linkSecao = evento.target.closest(
            'a[href="#inicio"], a[href="#loja-propria"], ' +
            'a[href="#achadinhos"], a[href="#sobre"], a[href="#categorias"], ' +
            'a[href="#beneficios"], a[href="#colecoes"], ' +
            'a[href="#ajuda"]');
          if (linkSecao && !linkSecao.hasAttribute("data-action") &&
              !linkSecao.hasAttribute("data-category-link")) {
            evento.preventDefault();
            navegarSecao(linkSecao.getAttribute("href"));
          }
        }
        return;
      }
      /* Showcase/ofertas inteiros clicaveis (botao interno tem prioridade) */
      if (alvo.hasAttribute("data-card-destino")) {
        var linkInternoCard = evento.target.closest("a,button,input");
        if (linkInternoCard) {
          var hrefInterno = linkInternoCard.getAttribute("href") || "";
          if (["#inicio", "#loja-propria", "#achadinhos", "#sobre", "#categorias"]
              .indexOf(hrefInterno) !== -1) {
            evento.preventDefault();
            navegarSecao(hrefInterno);
            return;
          }
          /* outros botoes internos seguem o fluxo normal abaixo */
          if (!linkInternoCard.hasAttribute("data-category-link")) return;
          alvo = linkInternoCard;
        } else {
        var destinoCard = alvo.getAttribute("data-card-destino");
        if (destinoCard.indexOf("categoria:") === 0) {
          abrirPaginaCategoria(
            categoriaPorSlug(destinoCard.replace("categoria:", "")), "todas");
        } else {
          navegarSecao(destinoCard);
        }
        return;
        }
      }
      /* Ajuda do rodape abre Fale conosco (fase de teste) */
      if (alvo.hasAttribute("data-info-link")) {
        evento.preventDefault();
        abrirContato();
        return;
      }

      // Hooks do HTML (06-estrutura.html): [data-action], links de
      // categoria por slug e chips de busca popular.
      if (alvo.hasAttribute("data-category-link")) {
        evento.preventDefault();
        var slug = alvo.getAttribute("data-category-link");
        if (alvo.closest(".nav__mega")) {
          contextoOrigem = { tipo: "mega", secao: "#inicio" };
        } else if (alvo.closest(".nav__dropdown")) {
          var itemOrigem = alvo.closest(".nav__item--has-dropdown");
          contextoOrigem = { tipo: "dropdown", secao: "#inicio",
            indiceItem: itensDropdown().indexOf(itemOrigem) };
        }
        /* Escolheu a categoria: mega/dropdown some na hora e so
           reaparece clicando de novo em Categorias/dropdown. */
        fecharDropdowns();
        abrirPaginaCategoria(
          categoriaPorSlug(slug),
          normalizar(slug).indexOf("achadinhos-") === 0 ? "achadinho" : "todas");
        return;
      }
      if (alvo.hasAttribute("data-search-term")) {
        estado.busca = alvo.getAttribute("data-search-term");
        el.camposBusca.forEach(function (campo) { campo.value = estado.busca; });
        renderizarGrades();
        return;
      }
      var acaoHtml = alvo.getAttribute("data-action");
      if (acaoHtml && !alvo.getAttribute("data-acao")) {
        var cartao = alvo.closest("[data-id]");
        var idCartao = cartao ? cartao.getAttribute("data-id") : null;
        var itemEl = alvo.closest("[data-chave]");
        var chaveItemEl = itemEl ? itemEl.getAttribute("data-chave") : null;
        switch (acaoHtml) {
          case "open-cart": evento.preventDefault(); abrirCarrinho(); return;
          case "close-cart": fecharCarrinho(); return;
          case "checkout-whatsapp": finalizarPeloWhatsApp(); return;
          case "open-favorites":
            evento.preventDefault();
            abrirPaginaFavoritos();
            return;
          case "voltar-favoritos":
            fecharPaginaFavoritos();
            return;
          case "explorar-favoritos":
            /* Avanca para o catalogo; voltar retorna aos desejos. */
            navegarSecao("#loja-propria");
            return;
          case "open-mobile-menu": evento.preventDefault(); alternarMenu(true); return;
          case "close-mobile-menu": alternarMenu(false); return;
          case "open-search": evento.preventDefault(); abrirBusca(); return;
          case "close-search": fecharBusca(); return;
          case "open-contact":
            evento.preventDefault(); abrirContato(); return;
          case "close-contact": fecharContato(); return;
          case "voltar-categoria": fecharPaginaCategoria(); return;
          case "voltar-ajuda": voltarTela(); return;
          case "ajuda-topico":
            alternarRespostaAjuda(alvo.getAttribute("data-ajuda-topico"));
            return;
          case "alternar-filtros": {
            var painelFiltros = $("#categoria-filtros");
            if (painelFiltros) {
              var modoPedido = alvo.getAttribute("data-modo-painel") ||
                "combinado";
              var jaAberto = !painelFiltros.hidden &&
                !painelFiltros.classList.contains("is-closing");
              if (jaAberto && modoPedido === modoPainelFiltros) {
                definirPainelFiltros(false, true, modoPedido);
              } else {
                definirPainelFiltros(true, true, modoPedido);
              }
            }
            return;
          }
          case "fechar-filtros":
            definirPainelFiltros(false, true);
            return;
          case "selecionar-todos-tamanhos":
            estado.filtroTamanhos = {};
            renderizarPaginaCategoria();
            return;
          case "selecionar-todas-cores":
            estado.filtroCores = {};
            renderizarPaginaCategoria();
            return;
          case "ver-produtos-filtros":
            aplicarPrecoFiltros();
            renderizarPaginaCategoria();
            definirPainelFiltros(false, true);
            return;
          case "aplicar-preco":
            aplicarPrecoFiltros();
            renderizarPaginaCategoria();
            return;
          case "limpar-filtros":
            estado.origemCategoria =
              normalizar(estado.paginaCategoria) === "achadinhos da shopee"
                ? "achadinho"
                : ehVistaEspecial(estado.paginaCategoria) ? "proprio" : "todas";
            estado.filtroCores = {};
            estado.filtroTamanhos = {};
            limparFiltrosLingerie();
            estado.precoMin = null;
            estado.precoMax = null;
            estado.ordenacao = normalizar(estado.paginaCategoria) === "novidades"
              ? "novidades" : "destaque";
            var limparMin = $("[data-preco-min]"), limparMax = $("[data-preco-max]");
            if (limparMin) limparMin.value = "";
            if (limparMax) limparMax.value = "";
            renderizarPaginaCategoria();
            return;
          case "close-overlays":
            if (painelAberto($("#categoria-filtros")) &&
                !painelAberto(el.modal) && !painelAberto(el.modalBusca) &&
                !painelAberto(el.modalContato) && !painelAberto(el.drawer)) {
              definirPainelFiltros(false, true);
              return;
            }
            if (!voltarTela()) {
              fecharModal(); fecharCarrinho(); fecharBusca();
              fecharContato(); alternarMenuVisual(false);
            }
            return;
          case "close-toast": fecharToast(); return;
          case "close-product-modal": fecharModal(); return;
          case "open-account":
            /* Cadastre-se: cadastro/login Google e fase seguinte,
               nada de simular login agora. */
            evento.preventDefault();
            mostrarToast("Cadastro em breve. Por enquanto, " +
              "finalize seu pedido pelo WhatsApp. 💗");
            return;
          case "ver-todos-proprios":
            evento.preventDefault();
            abrirPaginaCategoria("Destaques da loja", "proprio");
            return;
          case "ver-produtos-proprios":
            evento.preventDefault();
            abrirPaginaCategoria("Loja Própria", "proprio");
            return;
          case "conheca-mais": {
            evento.preventDefault();
            var extra = $("#sobre-extra");
            var aberto = extra && extra.hidden;
            if (extra) extra.hidden = !aberto;
            alvo.setAttribute("aria-expanded", aberto ? "true" : "false");
            return;
          }
          case "load-more-shopee":
            evento.preventDefault();
            mostrarToast("Todos os achadinhos já estão na tela. 🛍️");
            return;
          case "toggle-favorite":
            if (idCartao) {
              alternarFavorito(
                buscarProduto("achadinho", idCartao) &&
                !buscarProduto("proprio", idCartao) ? "achadinho" : "proprio",
                idCartao, alvo);
            }
            return;
          case "add-to-cart":
          case "open-product":
            if (idCartao && buscarProduto("proprio", idCartao)) {
              abrirModal("proprio", idCartao);
            }
            return;
          case "add-to-cart-from-modal": confirmarAdicao(); return;
          case "increase-modal-quantity":
            estado.modalQuantidade = Math.min(QUANTIDADE_MAXIMA,
              estado.modalQuantidade + 1);
            if (ehCelular()) atualizarQuantidadeModalParcial();
            else renderizarModal();
            return;
          case "decrease-modal-quantity":
            estado.modalQuantidade = Math.max(1, estado.modalQuantidade - 1);
            if (ehCelular()) atualizarQuantidadeModalParcial();
            else renderizarModal();
            return;
          case "increase-quantity":
            if (chaveItemEl) alterarQuantidadeItem(chaveItemEl, 1, alvo);
            return;
          case "decrease-quantity":
            if (chaveItemEl) alterarQuantidadeItem(chaveItemEl, -1, alvo);
            return;
          case "remove-cart-item":
            if (chaveItemEl) removerItem(chaveItemEl);
            return;
        }
      }

      var acao = alvo.getAttribute("data-acao");

      if (alvo.matches("#btn-carrinho, .btn-carrinho, [data-abrir-carrinho]")) {
        evento.preventDefault(); abrirCarrinho(); return;
      }
      if (alvo.id === "btn-fechar-carrinho" || alvo.id === "btn-continuar-comprando") {
        fecharCarrinho(); return;
      }
      if (alvo.id === "btn-finalizar") { finalizarPeloWhatsApp(); return; }
      if (alvo.matches("#btn-favoritos, .btn-favoritos, [data-filtro-favoritos]")) {
        evento.preventDefault();
        abrirPaginaFavoritos();
        return;
      }
      if (alvo.matches("#btn-menu, #btn-menu-mobile, .btn-menu, [data-abrir-menu]")) {
        evento.preventDefault(); alternarMenu(); return;
      }
      if (alvo.matches("#btn-fechar-menu, .btn-fechar-menu, [data-fechar-menu]")) {
        alternarMenu(false); return;
      }

      switch (acao) {
        case "ver-ajuda":
          evento.preventDefault();
          abrirPaginaAjuda();
          return;
        case "ver-achadinhos":
          evento.preventDefault();
          navegarSecao("#achadinhos");
          return;
        case "favoritar":
          alternarFavorito(alvo.getAttribute("data-tipo"),
            alvo.getAttribute("data-id"), alvo);
          return;
        case "abrir-modal":
          if (estado.busca.trim()) registrarBuscaRecente(estado.busca);
          abrirModal(alvo.getAttribute("data-tipo") || "proprio",
            alvo.getAttribute("data-id"));
          return;
        case "remover-favorito-lista":
          alternarFavorito(alvo.getAttribute("data-tipo") || "proprio",
            alvo.getAttribute("data-id"), alvo);
          renderizarPaginaFavoritos();
          return;
        case "abrir-quickview":
          if (estado.busca.trim()) registrarBuscaRecente(estado.busca);
          fecharBusca();
          abrirQuickView(alvo.getAttribute("data-tipo") || "proprio",
            alvo.getAttribute("data-id"));
          return;
        case "fechar-quickview":
          fecharQuickView();
          return;
        case "quick-foto": {
          var destinoFoto = parseInt(alvo.getAttribute("data-valor"), 10) || 0;
          var direcaoFoto = destinoFoto >= estado.quickFoto ? 1 : -1;
          cancelarFilaQuick();
          estado.quickFoto = destinoFoto;
          atualizarQuickFoto(direcaoFoto);
          return;
        }
        case "quick-foto-antes":
          passoQuick(-1);
          return;
        case "quick-foto-depois":
          passoQuick(1);
          return;
        case "quick-cor":
          estado.quickCor = alvo.getAttribute("data-valor");
          if (estado.quickProduto) {
            estado.cardCores[estado.quickProduto.id] = estado.quickCor;
          }
          mostrarErroQuick("");
          atualizarQuickEscolhas();
          return;
        case "quick-tamanho":
          estado.quickTamanho = alvo.getAttribute("data-valor");
          mostrarErroQuick("");
          atualizarQuickEscolhas();
          return;
        case "quick-aumentar":
          estado.quickQuantidade = Math.min(QUANTIDADE_MAXIMA,
            estado.quickQuantidade + 1);
          atualizarQuickQuantidade();
          return;
        case "quick-diminuir":
          estado.quickQuantidade = Math.max(1, estado.quickQuantidade - 1);
          atualizarQuickQuantidade();
          return;
        case "quick-adicionar":
          confirmarAdicaoQuick();
          return;
        case "quick-detalhes": {
          var qp = estado.quickProduto;
          if (qp) {
            var escolhas = { cor: estado.quickCor,
              tamanho: estado.quickTamanho,
              quantidade: estado.quickQuantidade };
            fecharQuickView();
            abrirModal(qp.tipo, qp.id, escolhas);
          }
          return;
        }
        case "card-cor": {
          var idCor = alvo.getAttribute("data-id");
          var valorCor = alvo.getAttribute("data-valor");
          if (estado.cardCores[idCor] === valorCor) {
            delete estado.cardCores[idCor]; // tocar de novo desmarca
          } else {
            estado.cardCores[idCor] = valorCor;
          }
          renderizarGrades();
          renderizarPaginaCategoria();
          return;
        }
        case "calcular-frete":
          calcularFreteCep();
          return;
        case "abrir-molde-videos":
          abrirMoldeVideos(alvo.getAttribute("data-video-id"));
          return;
        case "fechar-molde-videos":
          fecharMoldeVideos();
          return;
        case "videos-antes":
          if (videosEstado.irPara) videosEstado.irPara(-1);
          return;
        case "videos-depois":
          if (videosEstado.irPara) videosEstado.irPara(1);
          return;
        case "videos-seq-antes":
          avancarSequenciaVideos(-1);
          return;
        case "videos-seq-depois":
          avancarSequenciaVideos(1);
          return;
        case "videos-som": {
          moldeVideosEstado.som = !moldeVideosEstado.som;
          atualizarBotaoSomVideos();
          $$("video", $("#molde-videos")).forEach(function (vd) {
            vd.muted = !moldeVideosEstado.som;
          });
          return;
        }
        case "videos-ver-produto": {
          var vp = moldeVideosEstado.produto;
          fecharMoldeVideos();
          if (vp) abrirQuickView(vp.tipo, vp.id);
          return;
        }
        case "videos-compartilhar":
          compartilharVideoProduto();
          return;
        case "galeria-foto":
          galeriaInteragindo = false;
          irParaFoto(parseInt(alvo.getAttribute("data-indice"), 10) || 0, true);
          pausarGaleriaEretomar();
          return;
        case "fechar-modal":
          fecharModal();
          return;
        case "selecionar-tamanho":
          estado.modalTamanho = alvo.getAttribute("data-valor");
          if (ehCelular()) atualizarSelecaoModalParcial("tamanho");
          else renderizarModal();
          return;
        case "selecionar-cor":
          estado.modalCor = alvo.getAttribute("data-valor");
          if (ehCelular()) atualizarSelecaoModalParcial("cor");
          else renderizarModal();
          if (estado.modalProduto) {
            var indiceCor = -1;
            estado.modalProduto.imagens.forEach(function (foto, i) {
              if (foto.cor && normalizar(foto.cor) ===
                  normalizar(estado.modalCor)) indiceCor = i;
            });
            if (indiceCor >= 0) {
              irParaFoto(indiceCor, true);
              pausarGaleriaEretomar();
            }
          }
          return;
        case "modal-aumentar":
          estado.modalQuantidade = Math.min(QUANTIDADE_MAXIMA,
            estado.modalQuantidade + 1);
          if (ehCelular()) atualizarQuantidadeModalParcial();
          else renderizarModal();
          return;
        case "modal-diminuir":
          estado.modalQuantidade = Math.max(1, estado.modalQuantidade - 1);
          if (ehCelular()) atualizarQuantidadeModalParcial();
          else renderizarModal();
          return;
        case "confirmar-adicao":
          confirmarAdicao();
          return;
        case "item-aumentar":
          alterarQuantidadeItem(alvo.getAttribute("data-chave"), 1, alvo);
          return;
        case "item-diminuir":
          alterarQuantidadeItem(alvo.getAttribute("data-chave"), -1, alvo);
          return;
        case "item-remover":
          removerItem(alvo.getAttribute("data-chave"));
          return;
        case "filtrar-categoria":
          // Toda categoria abre a pagina propria dela; nenhuma rola a home.
          if (normalizar(alvo.getAttribute("data-categoria")) === "todas") {
            fecharPaginaCategoria();
            aplicarCategoria("todas", false);
          } else {
            abrirPaginaCategoria(alvo.getAttribute("data-categoria"), "todas");
          }
          return;
        case "pedir-agora-whatsapp":
          pedirAgoraWhatsApp();
          return;
        case "adicionar-conjunto":
          adicionarConjunto();
          return;
        case "conjunto-tamanho":
          estado.conjuntoTamanho = alvo.getAttribute("data-valor");
          renderizarModal();
          return;
        case "conjunto-cor":
          estado.conjuntoCor = alvo.getAttribute("data-valor");
          renderizarModal();
          return;
        case "compartilhar-produto":
          compartilharProduto();
          return;
        case "fechar-zoom":
          fecharZoomFoto();
          return;
        case "breadcrumb-inicio":
          substituirTelaAtual({ tipo: "secao", secao: "#inicio", scrollY: 0 });
          return;
        case "breadcrumb-categoria":
          substituirTelaAtual({ tipo: "categoria",
            nome: alvo.getAttribute("data-categoria"), origem: "todas" });
          return;
        case "abrir-colecao":
          fecharDropdowns();
          abrirPaginaCategoria(alvo.getAttribute("data-categoria"),
            normalizar(alvo.getAttribute("data-categoria")) ===
              "achadinhos da shopee" ? "achadinho" : "todas");
          return;
        case "atalho-necessidade":
          fecharDropdowns();
          abrirAtalhoNecessidade(alvo.getAttribute("data-necessidade"));
          return;
        case "ir-secao":
          fecharDropdowns();
          navegarSecao(alvo.getAttribute("data-secao"));
          return;
        case "abrir-molde-tamanho":
          evento.preventDefault();
          abrirMoldeTamanho();
          return;
        case "fechar-molde-tamanho":
          fecharMoldeTamanho();
          return;
        case "abrir-molde-categorias":
          abrirMoldeCategorias();
          return;
        case "fechar-molde-categorias":
          fecharMoldeCategorias();
          return;
        case "molde-categoria":
          moldeCategoria = alvo.getAttribute("data-categoria");
          if (alvo.closest && alvo.closest("#molde-categorias")) {
            fecharMoldeCategorias();
            verPecasMeuTamanho(moldeCategoria);
            return;
          }
          if (ehCelular()) {
            $$("[data-acao=\"molde-categoria\"]").forEach(function (chip) {
              var ativa = chip.getAttribute("data-categoria") === moldeCategoria;
              chip.classList.toggle("selecionada", ativa);
              chip.setAttribute("aria-pressed", ativa ? "true" : "false");
            });
          } else renderizarMoldeCategorias();
          return;
        case "ver-meu-tamanho":
        case "ver-meu-tamanho-categoria":
          verPecasMeuTamanho(moldeCategoria);
          return;
        case "apagar-meu-tamanho":
          try { window.localStorage.removeItem(CHAVE_MEU_TAMANHO); } catch (e) {}
          renderizarMeuTamanho();
          renderizarGrades();
          renderizarVistos();
          mostrarToast("Seu tamanho salvo foi apagado.");
          return;
        case "busca-recente":
          estado.busca = alvo.getAttribute("data-termo") || "";
          el.camposBusca.forEach(function (campo) { campo.value = estado.busca; });
          renderizarGrades();
          return;
        case "limpar-buscas-recentes":
          try { window.localStorage.removeItem(CHAVE_BUSCAS); } catch (e) {}
          renderizarResultadosBusca();
          return;
        case "aplicar-cupom":
          aplicarCupom();
          return;
        case "guardar-depois": {
          var chaveGuardar = alvo.getAttribute("data-chave");
          var itemGuardar = estado.carrinho.filter(function (item) {
            return item.chave === chaveGuardar;
          })[0];
          if (itemGuardar) {
            estado.favoritos[chaveFavorito("proprio", itemGuardar.id)] = true;
            persistirFavoritos();
            atualizarContadores();
            removerItem(chaveGuardar);
            mostrarToast("Guardado na sua lista de desejos ♥ " + itemGuardar.nome);
          }
          return;
        }
        case "mini-ver-sacola":
          fecharMiniResumo();
          abrirCarrinho();
          return;
        case "mini-continuar":
          fecharMiniResumo();
          return;
        case "compartilhar-desejos-whatsapp":
          compartilharDesejosWhatsApp();
          return;
        case "copiar-link-desejos": {
          var linkDesejos = linkListaDesejos();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(linkDesejos).then(function () {
              mostrarToast("Link da lista copiado 💗");
            }, function () {
              mostrarToast("Não consegui copiar; use Compartilhar no WhatsApp.", true);
            });
          } else {
            mostrarToast("Copiar não disponível aqui; use Compartilhar no WhatsApp.", true);
          }
          return;
        }
        case "ver-oferta":
          // Link externo de afiliado: o navegador segue o href normalmente
          // (target=_blank, rel=sponsored noopener noreferrer). Nunca entra
          // no carrinho.
          return;
      }

      // Cards/links de categoria fora dos filtros: [data-categoria]
      if (alvo.hasAttribute("data-categoria")) {
        evento.preventDefault();
        if (normalizar(alvo.getAttribute("data-categoria")) === "todas") {
          fecharPaginaCategoria();
          aplicarCategoria("todas", false);
        } else {
          abrirPaginaCategoria(alvo.getAttribute("data-categoria"), "todas");
        }
      }
    });

    // Busca (todos os campos sincronizados).
    el.camposBusca.forEach(function (campo) {
      campo.addEventListener("input", function () {
        estado.busca = campo.value;
        el.camposBusca.forEach(function (outro) {
          if (outro !== campo) outro.value = campo.value;
        });
        renderizarGrades();
      });
      var formBusca = campo.closest("form");
      if (formBusca) {
        formBusca.addEventListener("submit", function (evento) {
          evento.preventDefault();
          registrarBuscaRecente(estado.busca);
          if (el.modalBusca && el.modalBusca.contains(campo)) {
            renderizarResultadosBusca();
          } else {
            abrirBusca();
          }
        });
      }
    });

    /* Overlay: handler único é o delegado [data-action="close-overlays"]
       acima. Sem listener direto aqui: um clique fora volta exatamente
       uma tela (nada de history.back duplicado). */
    [el.modal, el.modalBusca, el.modalContato].forEach(function (modalEl) {
      if (!modalEl) return;
      modalEl.addEventListener("pointerdown", function (ev) {
        if (ev.target === modalEl) modalEl.classList.add("is-pressed");
      });
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (tipoEv) {
        modalEl.addEventListener(tipoEv, function () {
          modalEl.classList.remove("is-pressed");
        });
      });
    });

    document.addEventListener("keydown", function (evento) {
      if (evento.key === "Tab" && prenderFocoNoPainel(evento)) return;
      if (!el.modal.hidden && estado.modalProduto &&
          (evento.key === "ArrowRight" || evento.key === "ArrowLeft")) {
        passoGaleria(evento.key === "ArrowRight" ? 1 : -1);
        pausarGaleriaEretomar();
        return;
      }
      if (evento.key === "Escape") {
        var moldeVideosAberto = $("#molde-videos");
        if (moldeVideosAberto && !moldeVideosAberto.hidden) {
          fecharMoldeVideos();
          return;
        }
        var zoomAberto = $("#zoom-foto");
        if (zoomAberto && painelAberto(zoomAberto)) {
          fecharZoomFoto();
          return;
        }
        if (quickViewAberta()) { fecharQuickView(); return; }
        if (painelAberto($("#categoria-filtros")) &&
            !painelAberto(el.modal) && !painelAberto(el.modalBusca) &&
            !painelAberto(el.modalContato) && !painelAberto(el.drawer)) {
          definirPainelFiltros(false, true);
          return;
        }
        var dropdownAberto = $$(".nav__item--has-dropdown")
          .filter(dropdownVisivel)[0];
        if (dropdownAberto && !algumPainelAberto()) {
          fecharDropdownVisual(dropdownAberto);
          var linkDrop = $("[data-dropdown-toggle]", dropdownAberto);
          if (linkDrop) linkDrop.focus();
        } else if (algumPainelAberto() || telaAtualEh("produto")) {
          voltarTela();
        }
      }
    });

  }

  /* ---------------------------------- Início -------------------------------- */

  /* Aviso de cookies e armazenamento do navegador: a persistência
     (sacola, favoritos, meu tamanho, vistos, buscas) usa localStorage,
     só no aparelho da cliente, sem rastreamento de terceiros. */
  function ligarAvisoCookies() {
    var aviso = document.getElementById("aviso-cookies");
    if (!aviso) return;
    var chave = "lojaFeminina:avisoCookies:v1";
    var jaViu = false;
    try { jaViu = window.localStorage.getItem(chave) === "1"; } catch (e) {}
    if (!jaViu) aviso.hidden = false;
    var detalhes = document.getElementById("aviso-cookies-detalhes");
    var texto = document.getElementById("aviso-cookies-texto");
    if (detalhes && texto) {
      detalhes.addEventListener("click", function () {
        var abrir = texto.hidden;
        texto.hidden = !abrir;
        detalhes.setAttribute("aria-expanded", abrir ? "true" : "false");
        detalhes.textContent = abrir ? "Mostrar menos" : "Saiba mais";
      });
    }
    $$(".aviso-cookies-reabrir, #aviso-cookies-reabrir").forEach(function (reabrir) {
      reabrir.addEventListener("click", function () {
        aviso.hidden = false;
        aviso.scrollIntoView({ block: "nearest" });
      });
    });
    var ok = document.getElementById("aviso-cookies-ok");
    if (ok) {
      ok.addEventListener("click", function () {
        try { window.localStorage.setItem(chave, "1"); } catch (e) {}
        aviso.hidden = true;
      });
    }
  }

  function iniciar() {
    garantirElementos();
    ligarAvisoCookies();
    renderizarHero();
    renderizarMenuCategorias();
    renderizarMenuDoisNiveis();
    renderizarMeuTamanho();
    renderizarVistos();
    renderizarFaq();
    ligarQuizTamanho();
    ligarSacolaExtras();
    renderizarFiltros();
    renderizarGrades();
    renderizarVideos();
    renderizarAchadinhosHome();
    var campoCep = $("[data-frete-cep-campo]");
    if (campoCep) {
      campoCep.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") { ev.preventDefault(); calcularFreteCep(); }
      });
    }
    renderizarCarrinho();
    atualizarContadores();
    ligarEventos();
    ligarHero();
    ligarPaginaCategoria();
    ligarNewsletter();
    ligarWhatsAppGenerico();
    ligarDropdownsPC();
    ligarPilhaNavegacao();
    iniciarHero(); /* hero sem autoplay: nao anda sozinho */
    iniciarPilha(window.location.hash || "");
    paginaInicialPronta = true;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }

  // API mínima para depuração e para outras partes da página.
  window.LojaApp = {
    abrirCarrinho: abrirCarrinho,
    abrirContato: abrirContato,
    fecharContato: fecharContato,
    fecharCarrinho: fecharCarrinho,
    abrirProduto: abrirModal,
    abrirQuickView: abrirQuickView,
    fecharQuickView: fecharQuickView,
    aplicarCategoria: function (nome) { abrirPaginaCategoria(nome, "todas"); },
    abrirCategoria: abrirPaginaCategoria,
    fecharCategoria: function () { fecharPaginaCategoria(); },
    abrirFavoritos: function () { abrirPaginaFavoritos(); },
    fecharFavoritos: function () { fecharPaginaFavoritos(); },
    voltar: voltarTela,
    pilha: function () {
      return pilhaTelas.slice(0, indiceTela + 1).map(function (t) {
        return t.tipo + (t.nome ? ":" + t.nome : "") +
          (t.secao ? " " + t.secao : "");
      });
    },
    limparBusca: function () {
      estado.busca = "";
      el.camposBusca.forEach(function (campo) { campo.value = ""; });
      renderizarGrades();
    },
    getCarrinho: function () { return estado.carrinho.slice(); },
    getFavoritos: function () { return Object.keys(estado.favoritos); }
  };
})();
/* Microinteração: pulso no contador ao adicionar (respeita reduced-motion) */
(function(){
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.addEventListener("click", function(ev){
    if (ev.target.closest && ev.target.closest(".btn-adicionar,.button--order")) {
      document.querySelectorAll("[data-cart-count]").forEach(function(b){
        b.classList.remove("pulsar"); void b.offsetWidth; b.classList.add("pulsar");
      });
    }
  });
})();

/* ===== Categorias: carrossel centralizado em loop infinito =====
   Celular e PC: mesma organização, formatação de cada tela.
   Centro destacado, lados transparentes, autoplay a cada 3s e arrastar
   com o dedo para os dois lados, como um círculo: depois da última
   categoria vem a primeira de novo, sem salto e sem "voltar de uma vez".

   Como o loop funciona (invisível para quem usa):
   - O trilho tem TRÊS conjuntos completos de categorias: [clones][originais]
     [clones]. A posição central vive sempre no conjunto do meio.
   - Ao cruzar a fronteira (autoplay, arrastar ou foco), a posição é
     reposicionada para o item equivalente do conjunto do meio, sem
     animação. Como os conjuntos são idênticos e a pintura de
     transparência/escala é circular (periódica), o reposicionamento é
     imperceptível: o que está na tela antes e depois é exatamente igual.
   - Durante o arrastar, o reposicionamento acontece no meio do gesto,
     então dá para arrastar quantas categorias quiser, para qualquer
     lado, sem nunca chegar a um "fim".
   Sem autoplay com reduced-motion. */
(function () {
  var lista = document.querySelector(".categories__list");
  if (!lista) return;
  var itensOriginais = Array.prototype.slice.call(lista.children);
  var total = itensOriginais.length;
  if (total < 3) return;

  var mqMobile = window.matchMedia("(max-width: 820px)");
  var mqCalmo = window.matchMedia("(prefers-reduced-motion: reduce)");
  /* Um conjunto inteiro de clones de cada lado: a janela visível (centro
     + vizinhos transparentes) está sempre completa, mesmo no instante
     do cruzamento da fronteira. */
  var CLONES = total;
  var indice = CLONES; /* posição no trilho (com clones) do item central */
  var timer = null, timerRetoma = null, timerNormalizar = null;
  var pausadoAte = 0;
  var interagindo = false, arrastando = false, moveu = false;
  var inicioX = 0, inicioY = 0, deltaX = 0, ponteiroId = null;
  var posicaoBase = indice; /* posição contínua (fracionária) ao pegar */
  var posicaoAtual = indice; /* posição contínua durante o arrastar */

  function clonar(li) {
    var c = li.cloneNode(true);
    c.setAttribute("data-clone", "1");
    c.setAttribute("aria-hidden", "true");
    var a = c.querySelector("a");
    if (a) a.setAttribute("tabindex", "-1");
    return c;
  }
  /* Clones na MESMA ordem dos originais dos dois lados. (Inserir um a um
     com insertBefore no primeiro filho inverteria a ordem da esquerda.) */
  var primeiroOriginal = lista.firstChild;
  itensOriginais.forEach(function (li) {
    lista.insertBefore(clonar(li), primeiroOriginal);
  });
  itensOriginais.forEach(function (li) {
    lista.appendChild(clonar(li));
  });
  var itens = Array.prototype.slice.call(lista.children);
  /* Sem pontinhos sob o Por categoria (pedido do Edvaldo): ele ja se
     move sozinho, nao precisa de indicador de arrastar. A bolinha que
     estica continua no hero, galerias, videos etc. */
  lista.setAttribute("aria-roledescription", "carrossel");
  lista.setAttribute("aria-label", "Categorias, arraste para o lado");

  function passo() {
    var gap = parseFloat(getComputedStyle(lista).columnGap ||
      getComputedStyle(lista).gap) || 12;
    /* offsetWidth: largura de layout estavel, sem escala do card
       interno; centro exato no PC e no celular. */
    return itens[0].offsetWidth + gap;
  }
  function centroX() {
    return (lista.clientWidth - itens[0].offsetWidth) / 2;
  }
  function xPara(posicao) {
    return centroX() - posicao * passo();
  }
  /* Traz qualquer posição para o conjunto do meio, somando/subtraindo
     conjuntos inteiros. A categoria central e as vizinhas continuam as
     mesmas, então visualmente nada muda. */
  function paraConjuntoDoMeio(posicao) {
    while (posicao < CLONES) posicao += total;
    while (posicao >= CLONES + total) posicao -= total;
    return posicao;
  }
  function pintar(posicaoContinua) {
    itens.forEach(function (li, i) {
      /* Distância CIRCULAR: cópias da mesma categoria (original e clones)
         recebem sempre a mesma transparência/escala, em qualquer ponto
         do cruzamento. É isso que torna o reposicionamento invisível. */
      var bruta = Math.abs(i - posicaoContinua) % total;
      var dist = Math.min(bruta, total - bruta, 2);
      var cartao = li.querySelector(".category-card");
      li.classList.toggle("is-center", dist < 0.5);
      if (cartao) {
        cartao.style.setProperty("--cat-op", String(1 - dist * 0.38));
        cartao.style.setProperty("--cat-sc", String(1 - dist * 0.07));
      }
    });
  }
  function aplicar(animar) {
    lista.style.transition = animar && !mqCalmo.matches
      ? "transform .55s cubic-bezier(.22,.8,.28,1)" : "none";
    lista.style.transform = "translateX(" + xPara(indice) + "px)";
    pintar(indice);
  }
  function cancelarNormalizacao() {
    if (timerNormalizar) {
      window.clearTimeout(timerNormalizar);
      timerNormalizar = null;
    }
  }
  /* Reposiciona o centro para o conjunto do meio sem animação. Só mexe
     se estiver num conjunto de clones; nesse caso o quadro é idêntico. */
  function normalizar() {
    cancelarNormalizacao();
    var equivalente = paraConjuntoDoMeio(indice);
    if (equivalente !== indice) {
      indice = equivalente;
      aplicar(false);
      /* Força o navegador a registrar a posição nova antes de qualquer
         transição seguinte, para ela não animar a partir da antiga. */
      void lista.offsetWidth;
    }
  }
  function irPara(i, animar) {
    cancelarNormalizacao();
    /* Se um movimento anterior parou num clone (ex.: pegaram no meio da
       animação), primeiro volta ao equivalente do meio, invisível, e
       desloca o destino pelo mesmo tanto: a direção não muda. */
    var deslocamento = paraConjuntoDoMeio(indice) - indice;
    if (deslocamento !== 0) {
      indice += deslocamento;
      i += deslocamento;
      aplicar(false);
      void lista.offsetWidth;
    }
    indice = i;
    aplicar(animar);
    if (animar && !mqCalmo.matches) {
      /* Ao terminar de deslizar para o clone, troca pelo original
         equivalente sem animação. Se algo interromper antes (toque,
         novo movimento), o timer é cancelado e quem assume reposiciona. */
      timerNormalizar = window.setTimeout(normalizar, 580);
    } else {
      normalizar();
    }
  }
  function avancar() { irPara(indice + 1, true); }

  function pararAutoplay() {
    if (timer) { window.clearInterval(timer); timer = null; }
    if (timerRetoma) { window.clearTimeout(timerRetoma); timerRetoma = null; }
  }
  function homeOculta() {
    var secao = lista.closest("section");
    return !!(secao && secao.hidden) ||
      document.body.classList.contains("em-categoria") ||
      document.body.classList.contains("em-favoritos");
  }
  function podeAndarCategorias() {
    return !mqCalmo.matches && !interagindo && !arrastando &&
      !document.hidden && Date.now() >= pausadoAte &&
      !homeOculta() &&
      !document.body.classList.contains("sem-rolagem");
  }
  function iniciarAutoplay() {
    /* Pedido novo do Edvaldo (2026-12-17): Por categoria anda
       sozinho JUNTO com os videos, no mesmo relogio de 4,5s,
       inclusive no PC (antes ficava parado). Registra uma vez;
       pausar e so dele, retoma sincronizado no proximo toque. */
    if (lista.dataset.relogioCategorias) return;
    lista.dataset.relogioCategorias = "1";
    var registrar = window.__lojaRegistrarNoRelogio;
    if (registrar) registrar(lista, avancar, podeAndarCategorias);
  }
  function pausarEretomar() {
    /* Pausa so este carrossel por uns segundos; depois ele volta
       no proximo toque do relogio unico, junto com os outros. */
    pausadoAte = Date.now() + 5000;
  }

  /* Posição contínua atual a partir do transform real (vale também no
     meio de uma animação, quando o trilho ainda está deslizando). */
  function posicaoDoTransform() {
    var transform = getComputedStyle(lista).transform;
    var x = null;
    if (transform && transform !== "none") {
      var partes = transform.match(/matrix\(([^)]+)\)/);
      if (partes) x = parseFloat(partes[1].split(",")[4]);
    }
    if (x === null || isNaN(x)) return indice;
    return (centroX() - x) / passo();
  }

  /* Arrastar com o dedo / mouse, sem fim para os dois lados */
  lista.addEventListener("pointerdown", function (ev) {
    interagindo = true; arrastando = true; moveu = false;
    ponteiroId = ev.pointerId; inicioX = ev.clientX; inicioY = ev.clientY;
    deltaX = 0;
    pararAutoplay();
    cancelarNormalizacao();
    /* Congela onde o trilho está (mesmo no meio do autoplay) e já traz
       para o conjunto do meio: o quadro não muda, só a referência. */
    posicaoAtual = paraConjuntoDoMeio(posicaoDoTransform());
    posicaoBase = posicaoAtual;
    indice = Math.round(posicaoAtual);
    lista.classList.add("is-dragging");
    lista.style.transition = "none";
    lista.style.transform = "translateX(" + xPara(posicaoAtual) + "px)";
    pintar(posicaoAtual);
  });
  lista.addEventListener("pointermove", function (ev) {
    if (!arrastando || ev.pointerId !== ponteiroId) return;
    deltaX = ev.clientX - inicioX;
    if (Math.abs(deltaX) > 8 && Math.abs(deltaX) > Math.abs(ev.clientY - inicioY)) {
      moveu = true;
      if (lista.setPointerCapture) {
        try { lista.setPointerCapture(ponteiroId); } catch (e) {}
      }
    }
    if (!moveu) return;
    posicaoAtual = posicaoBase - deltaX / passo();
    /* Cruzou a fronteira no meio do gesto? Reposiciona a referência um
       conjunto inteiro: o dedo continua do mesmo lugar e a tela não
       percebe, porque as categorias se repetem em círculo. */
    var equivalente = paraConjuntoDoMeio(posicaoAtual);
    if (equivalente !== posicaoAtual) {
      posicaoBase += equivalente - posicaoAtual;
      posicaoAtual = equivalente;
    }
    lista.style.transform = "translateX(" + xPara(posicaoAtual) + "px)";
    pintar(posicaoAtual);
  });
  function soltar(ev) {
    if (!arrastando || (ev && ev.pointerId !== ponteiroId)) return;
    arrastando = false; interagindo = false;
    lista.classList.remove("is-dragging");
    if (moveu) {
      /* Encaixa na categoria mais próxima de onde o dedo soltou, tenha
         arrastado uma ou várias. Se soltou quase no mesmo lugar mas
         houve arrasto, avança/volta uma, como antes. */
      var destino = Math.round(posicaoAtual);
      if (destino === Math.round(posicaoBase)) {
        destino += deltaX < 0 ? 1 : -1;
      }
      indice = Math.round(posicaoAtual);
      irPara(destino, true);
    } else {
      irPara(Math.round(posicaoAtual), true);
    }
    pausarEretomar();
  }
  lista.addEventListener("pointerup", soltar);
  lista.addEventListener("pointercancel", soltar);
  /* Clique depois de arrastar não filtra; clique limpo filtra normalmente,
     inclusive nos clones (eles mantêm o data-category-link original). */
  lista.addEventListener("click", function (ev) {
    if (moveu) { ev.preventDefault(); ev.stopPropagation(); moveu = false; }
  }, true);
  lista.addEventListener("dragstart", function (ev) { ev.preventDefault(); });

  /* Foco por teclado centra o item e pausa o automático. Vai pelo
     caminho mais curto no círculo (nunca atravessa todas de volta). */
  lista.addEventListener("focusin", function (ev) {
    var li = ev.target.closest("li");
    if (li && !li.hasAttribute("data-clone")) {
      interagindo = true; pararAutoplay();
      var destino = itens.indexOf(li);
      while (destino - indice > total / 2) destino -= total;
      while (indice - destino > total / 2) destino += total;
      irPara(destino, true);
    }
  });
  lista.addEventListener("focusout", function () {
    interagindo = false; pausarEretomar();
  });
  /* PC: passar o mouse por cima pausa o loop; tirar retoma. */
  lista.addEventListener("pointerenter", function (ev) {
    if (ev.pointerType === "mouse" && !arrastando) {
      interagindo = true; pararAutoplay();
    }
  });
  lista.addEventListener("pointerleave", function (ev) {
    if (ev.pointerType === "mouse" && !arrastando) {
      interagindo = false; pausarEretomar();
    }
  });

  /* Aba oculta: podeAndarCategorias ja segura; o relogio unico
     continua e todos retomam juntos ao voltar. */
  function aoMudarTela() {
    cancelarNormalizacao();
    normalizar(); aplicar(false); iniciarAutoplay();
  }
  if (mqMobile.addEventListener) mqMobile.addEventListener("change", aoMudarTela);
  if (mqCalmo.addEventListener) mqCalmo.addEventListener("change", aoMudarTela);
  var timerResize = null;
  window.addEventListener("resize", function () {
    window.clearTimeout(timerResize);
    timerResize = window.setTimeout(function () {
      if (!arrastando) { normalizar(); aplicar(false); }
    }, 120);
  }, { passive: true });

  aplicar(false);
  iniciarAutoplay();
})();
