// mazecode · landing da agência (JS puro, sem dependências)
(() => {
  const CONFIG = {
    whatsapp: "5543996494154",
    // O PC de apresentação tem as animações do Windows desligadas; true mantém o movimento mesmo assim.
    movimentoSempre: true,
  };

  const raiz = document.documentElement;
  if (CONFIG.movimentoSempre) raiz.classList.add("movimento");
  const reduzir = !CONFIG.movimentoSempre && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Idiomas: ?lang=, depois a escolha salva, depois o idioma do aparelho */
  const I = window.MZ_IDIOMAS;
  const LINGUAS = ["pt", "en", "es"];
  const ICONE = '<i class="ic-whats" aria-hidden="true"></i>';
  const lerSalvo = () => { try { return localStorage.getItem("mz-idioma"); } catch { return null; } };
  const pedidoUrl = new URLSearchParams(location.search).get("lang");
  let idioma = [pedidoUrl, lerSalvo(), (navigator.language || "pt").slice(0, 2)].find((l) => LINGUAS.includes(l)) || "pt";

  const normalizar = (h) => h.replace(ICONE, "").replace(/\s+/g, " ").trim();
  const textos = [];
  document.querySelectorAll("header *, main *, footer *, .barra-fixa").forEach((el) => {
    if (el.closest(".velho")) return;
    const chave = normalizar(el.innerHTML);
    if (I.textos[chave]) textos.push({ el, chave, icone: el.innerHTML.includes("ic-whats") });
  });
  const atributos = [];
  document.querySelectorAll("[placeholder], [aria-label], img[alt]").forEach((el) => {
    ["placeholder", "aria-label", "alt"].forEach((at) => {
      const v = el.getAttribute(at);
      if (v && I.atributos[v]) atributos.push({ el, at, v });
    });
  });

  /* WhatsApp com mensagem pronta, no idioma da página */
  const linkWhats = (texto) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`;
  const atualizarWhats = () => {
    const m = I.whats[idioma];
    document.querySelectorAll(".js-whats").forEach((a) => {
      a.href = linkWhats(a.dataset.msg === "previa" ? m.previa : m.padrao);
      a.target = "_blank";
      a.rel = "noopener";
    });
  };

  const form = document.getElementById("form-previa");
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const valor = form.arroba.value.trim();
    if (!valor) {
      form.classList.add("erro");
      form.arroba.focus();
      return;
    }
    form.classList.remove("erro");
    const m = I.whats[idioma];
    window.open(linkWhats(`${m.previa} ${m.negocio} ${valor}`), "_blank", "noopener");
  });
  form?.arroba.addEventListener("input", () => form.classList.remove("erro"));

  /* Frases que acendem palavra por palavra (refeitas a cada troca de idioma) */
  const frases = [...document.querySelectorAll("[data-palavras]")];
  const dividirFrases = () => frases.forEach((f) => {
    f.innerHTML = f.textContent.trim().split(/\s+/).map((p) => `<span class="p">${p}</span>`).join(" ");
  });

  const aplicarIdioma = (novo, salvar) => {
    idioma = novo;
    const k = idioma === "en" ? 0 : 1;
    textos.forEach(({ el, chave, icone }) => {
      const t = idioma === "pt" ? chave : I.textos[chave][k];
      el.innerHTML = icone ? `${t} ${ICONE}` : t;
    });
    atributos.forEach(({ el, at, v }) => el.setAttribute(at, idioma === "pt" ? v : I.atributos[v][k]));
    const meta = I.meta[idioma];
    raiz.lang = meta.lang;
    document.title = meta.titulo;
    document.querySelector('meta[name="description"]')?.setAttribute("content", meta.descricao);
    const ano = document.getElementById("ano");
    if (ano) ano.textContent = new Date().getFullYear();
    dividirFrases();
    atualizarWhats();
    document.querySelectorAll(".idiomas button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.l === idioma));
    if (salvar) {
      try { localStorage.setItem("mz-idioma", idioma); } catch {}
      const url = new URL(location.href);
      if (idioma === "pt") url.searchParams.delete("lang"); else url.searchParams.set("lang", idioma);
      history.replaceState(null, "", url);
    }
  };
  document.querySelectorAll(".idiomas button").forEach((b) => b.addEventListener("click", () => {
    aplicarIdioma(b.dataset.l, true);
    pedir();
  }));
  aplicarIdioma(idioma, false);

  /* Revelar na rolagem */
  const revelar = new IntersectionObserver((itens) => {
    itens.forEach((it) => {
      if (!it.isIntersecting) return;
      it.target.classList.add("visto");
      revelar.unobserve(it.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".revela").forEach((el, i) => {
    // pequeno atraso em cascata para irmãos
    const irmaos = [...el.parentElement.children].filter((c) => c.classList.contains("revela"));
    el.style.transitionDelay = `${Math.min(irmaos.indexOf(el), 5) * 70}ms`;
    if (reduzir) el.classList.add("visto"); else revelar.observe(el);
  });

  /* Vídeos
     - a capa (poster) só baixa quando o vídeo está chegando perto da tela;
     - o vídeo só baixa e toca quando aparece, e no máximo N tocam ao mesmo tempo (os mais visíveis);
     - em aparelho fraco, rede lenta ou economia de dados: mosaico fica só com as capas e toca 1 vídeo por vez. */
  const con = navigator.connection || {};
  const fraco = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4
    || con.saveData === true || /(^|-)2g|3g/.test(con.effectiveType || "");
  const maxTocando = fraco ? 1 : 4;
  const todosVideos = [...document.querySelectorAll("video[data-src]")];

  const capas = new IntersectionObserver((itens) => {
    itens.forEach(({ target: v, isIntersecting }) => {
      if (!isIntersecting) return;
      if (v.dataset.poster && !v.poster) v.poster = v.dataset.poster;
      capas.unobserve(v);
    });
  }, { rootMargin: "800px 0px" });
  todosVideos.forEach((v) => capas.observe(v));

  const visibilidade = new Map();
  const escolher = () => {
    const candidatos = [...visibilidade.entries()]
      .filter(([v, r]) => r > 0.15 && !(fraco && v.closest(".mosaico")))
      .sort((a, b) => b[1] - a[1])
      .slice(0, reduzir ? 0 : maxTocando)
      .map(([v]) => v);
    todosVideos.forEach((v) => {
      if (candidatos.includes(v)) {
        if (v.dataset.src && !v.src) v.src = v.dataset.src;
        if (v.paused) v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    });
  };
  const videos = new IntersectionObserver((itens) => {
    itens.forEach(({ target: v, intersectionRatio, isIntersecting }) => {
      if (isIntersecting) visibilidade.set(v, intersectionRatio); else visibilidade.delete(v);
    });
    escolher();
  }, { threshold: [0, .15, .4, .7, 1] });
  todosVideos.forEach((v) => videos.observe(v));
  /* Contador do dado */
  const conta = document.querySelector("[data-conta]");
  if (conta) {
    const alvo = +conta.dataset.conta;
    new IntersectionObserver((itens, obs) => {
      if (!itens[0].isIntersecting) return;
      obs.disconnect();
      if (reduzir) { conta.textContent = alvo; return; }
      const t0 = performance.now();
      const passo = (t) => {
        const k = Math.min((t - t0) / 1600, 1);
        conta.textContent = Math.round(alvo * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    }, { threshold: .5 }).observe(conta);
  }

  /* Serviços: abre um por vez e troca a prévia */
  const servicos = [...document.querySelectorAll(".servico")];
  const videoServ = document.querySelector(".servicos-video");
  let trocaTimer;
  servicos.forEach((s) => {
    s.querySelector("button").addEventListener("click", () => {
      if (s.classList.contains("aberto")) return;
      servicos.forEach((o) => {
        o.classList.toggle("aberto", o === s);
        o.querySelector("button").setAttribute("aria-expanded", o === s);
      });
      const clip = s.dataset.clip;
      if (!videoServ || !clip) return;
      videoServ.classList.add("trocando");
      clearTimeout(trocaTimer);
      trocaTimer = setTimeout(() => {
        videoServ.poster = `midia/${clip}.webp`;
        videoServ.dataset.src = `midia/${clip}.mp4`;
        videoServ.src = `midia/${clip}.mp4`;
        videoServ.play().catch(() => {});
        videoServ.classList.remove("trocando");
      }, 300);
    });
  });

  /* Avisos do vendedor 24h */
  const avisos = [...document.querySelectorAll(".avisos .aviso")];
  if (avisos.length) {
    let i = 0;
    const girar = () => {
      avisos.forEach((a, k) => {
        const pos = (k - i + avisos.length) % avisos.length;
        a.className = "aviso" + (pos < 3 ? ` n${pos}` : "");
      });
      i = (i - 1 + avisos.length) % avisos.length;
    };
    girar();
    if (!reduzir) setInterval(girar, 2600);
  }

  /* Filtro de projetos */
  const filtros = document.querySelectorAll(".filtro");
  const casos = document.querySelectorAll(".caso");
  filtros.forEach((f) => f.addEventListener("click", () => {
    filtros.forEach((o) => o.classList.toggle("ativo", o === f));
    const seg = f.dataset.filtro;
    casos.forEach((c) => {
      const mostra = seg === "todos" || c.dataset.seg === seg;
      c.classList.toggle("some", !mostra);
      if (mostra) c.classList.add("visto");
    });
  }));

  /* Etapas do processo */
  const etapas = [...document.querySelectorAll(".etapa")];
  const ativar = (e) => etapas.forEach((o) => o.classList.toggle("ativa", o === e));
  etapas.forEach((e) => {
    e.addEventListener("mouseenter", () => matchMedia("(hover: hover)").matches && ativar(e));
    e.addEventListener("click", () => ativar(e));
    e.addEventListener("focus", () => ativar(e));
  });

  /* Antes e depois */
  const comparar = document.querySelector(".comparar");
  comparar?.querySelector(".comparar-faixa").addEventListener("input", (e) => {
    comparar.style.setProperty("--corte", `${e.target.value}%`);
  });

  /* Rolagem: topo, barra fixa, mosaico e frases */
  const topo = document.getElementById("topo");
  const barra = document.querySelector(".barra-fixa");
  const contato = document.querySelector(".contato");
  const colunas = [...document.querySelectorAll(".mosaico-col")];
  const mosaico = document.querySelector(".mosaico");
  const escuros = [...document.querySelectorAll("section.escuro, footer.escuro")];
  const celular = matchMedia("(max-width: 680px)");

  let pedido = false;
  const quadro = () => {
    pedido = false;
    const y = scrollY;
    const alt = innerHeight;
    topo.classList.toggle("rolou", y > 20);

    // topo fica claro sobre seções escuras
    const meio = 36;
    const sobreEscuro = escuros.some((s) => {
      const r = s.getBoundingClientRect();
      return r.top <= meio && r.bottom >= meio;
    });
    topo.classList.toggle("no-escuro", sobreEscuro);

    // barra fixa aparece depois da abertura e some no contato final
    const fim = contato ? contato.getBoundingClientRect().top < alt * .8 : false;
    barra.classList.toggle("mostra", y > alt * .7 && !fim);

    if (reduzir) return;

    // colunas do mosaico em velocidades diferentes
    if (mosaico) {
      const r = mosaico.getBoundingClientRect();
      if (r.top < alt && r.bottom > 0) {
        const prog = (alt - r.top);
        colunas.forEach((c) => {
          const vel = +c.dataset.vel * (celular.matches ? .6 : 1);
          c.style.transform = `translate3d(0, ${prog * vel}px, 0)`;
        });
      }
    }

    // palavras acendem conforme a frase sobe na tela
    frases.forEach((f) => {
      const r = f.getBoundingClientRect();
      const ps = f.querySelectorAll(".p");
      const prog = Math.min(Math.max((alt * .85 - r.top) / (r.height + alt * .35), 0), 1);
      const n = Math.round(prog * ps.length);
      ps.forEach((p, k) => p.classList.toggle("on", k < n));
    });
  };
  const pedir = () => { if (!pedido) { pedido = true; requestAnimationFrame(quadro); } };
  addEventListener("scroll", pedir, { passive: true });
  addEventListener("resize", pedir);
  if (reduzir) frases.forEach((f) => f.querySelectorAll(".p").forEach((p) => p.classList.add("on")));
  quadro();
})();
