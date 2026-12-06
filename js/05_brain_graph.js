/**
 * NEURAL ARCHIVE v6.2.0 — Module 05: Obsidian Brain Graph Engine, Graph-RAG,
 * Interactive Canvas Visualizer & Pure-JS Obsidian Vault (.md + .zip) Exporter
 */
(function (root) {
  "use strict";

  const NeuralApp = (root.NeuralApp = root.NeuralApp || {});

  const MODULE_COLORS = {
    M01: "#3dd598",
    M02: "#4ea1ff",
    M03: "#ff6b6b",
    M04: "#f5b942",
    M05: "#a78bfa",
    M06: "#38bdf8",
    M07: "#34d399",
    M08: "#f472b6",
    M09: "#fb923c",
    M10: "#e879f9",
    M11: "#ef4444",
    M12: "#facc15",
    M13: "#2dd4bf"
  };

  const KIND_META = {
    module: { label: "모듈 허브", color: "#58a6ff", tag: "모듈허브" },
    concept: { label: "개념 [[허브]]", color: "#a78bfa", tag: "개념허브" },
    causal: { label: "인과·기원", color: "#38bdf8", tag: "인과기원" },
    rule: { label: "If-Then 규칙", color: "#f5b942", tag: "IfThen" },
    trauma: { label: "트라우마·신체", color: "#ff7b72", tag: "트라우마" },
    mask: { label: "가면·변조규칙", color: "#c084fc", tag: "가면규칙" },
    phantom: { label: "익명 인물", color: "#e879f9", tag: "익명인물" },
    contra: { label: "자기모순", color: "#f43f5e", tag: "자기모순" },
    avoid: { label: "회피 신호", color: "#fbbf24", tag: "회피신호" },
    fact: { label: "핵심 팩트", color: "#3fb950", tag: "팩트" },
    ling: { label: "언어 지문", color: "#8b949e", tag: "언어지문" }
  };

  const STOPWORDS = new Set([
    "때문", "정도", "경우", "상태", "상황", "관련", "부분", "현재", "최근", "지금",
    "매우", "정말", "거의", "항상", "계속", "모든", "특정", "대한", "통해", "위해",
    "일반", "유지", "발생", "작동", "느낌", "생각", "행동", "사람", "타인", "본인",
    "자신", "사실", "내용", "직전", "발화", "진술", "관찰", "모습", "형태", "방식",
    "영향", "반응", "결과", "이후", "이전", "사이", "동안", "하나", "전체", "대해",
    "있다", "없다", "한다", "된다", "이다", "아니다", "하며", "하고", "있는", "없는",
    "같은", "따라", "의해", "위한", "에서", "으로", "까지", "부터", "미입력", "없음",
    "구체적", "의식적", "습관적", "자동적", "확인", "미분석", "원문", "모듈", "대조",
    "기타", "중심", "기반", "이상", "이하", "정도만", "수준", "여부", "내부", "외부",
    "않고", "않아", "않는", "않음", "즉시", "실제", "직접", "바로", "해당", "반복", "자체",
    // Internal schema formatting words & enums (never show as Concept Hubs)
    "현상", "기원", "state", "then", "if", "사건", "영구", "핸들", "시기", "단서",
    "흔적", "카테고리", "대상", "규칙", "언어", "음성", "지문", "모순", "회피",
    "mask_switch", "bio_modulator", "micro_tell", "anti_knowledge",
    "execution_rule", "invariant_core", "power_rule", "persuasion"
  ]);

  // =========================================================================
  // 1. KOREAN CONCEPT & [[WIKILINK]] TOKENIZER (0-TOKEN LOCAL NLP)
  // =========================================================================
  function stripKoreanParticle(tok) {
    const t = String(tok || "").trim();
    if (!t || t.length < 3) return t;
    const stripped = t.replace(/(에서는|으로는|에게는|이라고|라는|이라|에서|에게|으로|부터|까지|처럼|보다|라고|하고|이나|이며|은|는|이|가|을|를|의|에|로|와|도|만)$/, "");
    return stripped.length >= 2 ? stripped : t;
  }

  function extractExplicitLinks(text) {
    const out = [];
    const s = String(text || "");
    const reWiki = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g;
    let m;
    while ((m = reWiki.exec(s)) !== null) {
      const k = m[1].trim();
      if (k.length >= 2) out.push(k);
    }
    const rePhantom = /\b(PHANTOM_[A-Za-z0-9_]+)\b/gi;
    while ((m = rePhantom.exec(s)) !== null) {
      out.push(m[1].toUpperCase());
    }
    return out;
  }

  function extractConceptTokens(text) {
    const clean = String(text || "")
      .replace(/\[\[|\]\]/g, " ")
      .replace(/https?:\/\/\S+/g, " ");
    const matches = clean.match(/[가-힣]{2,12}|[A-Za-z][A-Za-z0-9_-]{2,16}|\d+(?:\.\d+)?(?:cm|kg|시간|분|세|개월|년|일|만|원)/gi) || [];
    const result = [];
    const seen = new Set();
    for (const raw of matches) {
      let tok = /[가-힣]/.test(raw) ? stripKoreanParticle(raw) : raw;
      tok = tok.trim();
      const lower = tok.toLowerCase();
      if (tok.length < 2 || STOPWORDS.has(lower) || /^\d+$/.test(tok)) continue;
      if (!seen.has(lower)) {
        seen.add(lower);
        result.push(tok);
      }
    }
    return result;
  }

  function shortTitle(text, maxLen) {
    const s = String(text || "").replace(/\s+/g, " ").trim();
    const limit = maxLen || 28;
    return s.length > limit ? s.slice(0, limit) + "…" : s;
  }

  function sanitizeFileName(name, fallback) {
    const cleaned = String(name || "")
      .replace(/[\\/:*?"<>|#^\[\]]+/g, "_")
      .replace(/\s+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "");
    return (cleaned || fallback || "node").slice(0, 64);
  }

  // =========================================================================
  // 2. BRAIN GRAPH BUILDER (NODES, CONCEPT HUBS & CROSS-MODULE EDGES)
  // =========================================================================
  function buildBrainGraph(stateMap, options) {
    const opts = options || {};
    const moduleFilter = opts.moduleFilter || "ALL";
    const includeLing = Boolean(opts.includeLing);
    const includeConcepts = opts.includeConcepts !== false;
    const maxConceptHubs = opts.maxConceptHubs || 28;
    const modulesDef = NeuralApp.MODULES || [];

    const nodes = [];
    const atomicNodes = [];
    const edges = [];
    const edgeSet = new Set();
    const adj = Object.create(null);

    function addNode(n) {
      nodes.push(n);
      adj[n.id] = adj[n.id] || new Set();
      return n;
    }

    function addEdge(a, b, type, weight) {
      if (!a || !b || a === b) return;
      const key = a < b ? `${a}~${b}` : `${b}~${a}`;
      if (edgeSet.has(key)) return;
      edgeSet.add(key);
      edges.push({ source: a, target: b, type: type || "semantic", weight: weight || 1 });
      if (!adj[a]) adj[a] = new Set();
      if (!adj[b]) adj[b] = new Set();
      adj[a].add(b);
      adj[b].add(a);
    }

    // Step 1: Module Hubs & Atomic Data Nodes
    for (const mod of modulesDef) {
      if (moduleFilter !== "ALL" && mod.id !== moduleFilter) continue;
      const st = stateMap ? stateMap[mod.id] : null;
      const hasAny = st && NeuralApp.Schema ? NeuralApp.Schema.countModuleNodes(st) > 0 : false;

      const modNodeId = `MOD:${mod.id}`;
      addNode({
        id: modNodeId,
        kind: "module",
        moduleId: mod.id,
        moduleTitle: mod.title,
        label: `${mod.id} ${mod.title.split("·")[0]}`,
        fullTitle: `${mod.id}. ${mod.title}`,
        body: mod.desc,
        color: MODULE_COLORS[mod.id] || "#58a6ff",
        radius: hasAny ? 16 : 9,
        empty: !hasAny,
        tokens: extractConceptTokens(mod.title),
        explicitLinks: []
      });

      if (!st) continue;

      const pushAtomic = (kind, idx, titleText, fullBody, rawSemanticText, extraExplicit) => {
        const nodeId = `${mod.id}:${kind}:${idx}`;
        const explicit = extractExplicitLinks(`${rawSemanticText || fullBody}`);
        if (extraExplicit && !explicit.includes(extraExplicit)) explicit.push(extraExplicit);
        const tokens = extractConceptTokens(rawSemanticText || fullBody);
        const meta = KIND_META[kind] || KIND_META.fact;
        const n = addNode({
          id: nodeId,
          kind,
          moduleId: mod.id,
          moduleTitle: mod.title,
          field:
            kind === "fact"
              ? "raw_facts"
              : kind === "causal"
              ? "causal_chains"
              : kind === "rule"
              ? "if_then_rules"
              : kind === "trauma"
              ? "trauma_somatic"
              : kind === "phantom"
              ? "phantom_entities"
              : kind === "mask"
              ? "epistemic_masks"
              : kind === "contra"
              ? "contradictions"
              : kind === "avoid"
              ? "avoidance_signals"
              : "linguistic_markers",
          index: idx,
          label: shortTitle(titleText, 24),
          fullTitle: titleText,
          body: fullBody,
          color: meta.color,
          radius: kind === "contra" || kind === "trauma" ? 7.5 : kind === "rule" || kind === "causal" || kind === "mask" ? 7 : 5.5,
          tokens,
          explicitLinks: explicit,
          concepts: []
        });
        atomicNodes.push(n);
        addEdge(modNodeId, nodeId, "module", 1.2);
      };

      (st.causal_chains || []).forEach((c, i) => {
        if (!c) return;
        pushAtomic("causal", i, c.phenomenon || "인과", `[현상] ${c.phenomenon || ""}\n[기원] ${c.origin || ""}`, `${c.phenomenon || ""} ${c.origin || ""}`);
      });
      (st.if_then_rules || []).forEach((r, i) => {
        if (!r) return;
        pushAtomic("rule", i, `IF ${r.condition || ""}`, `[IF] ${r.condition || ""}\n[STATE] ${r.state || "일반"}\n[THEN] ${r.action || ""}`, `${r.condition || ""} ${r.state || ""} ${r.action || ""}`);
      });
      (st.trauma_somatic || []).forEach((t, i) => {
        if (!t) return;
        pushAtomic("trauma", i, t.event || "신체/트라우마", `[사건] ${t.event || ""}\n[반응] ${t.somatic_or_emotion || ""}\n[영향] ${t.lasting_effect || ""}`, `${t.event || ""} ${t.somatic_or_emotion || ""} ${t.lasting_effect || ""}`);
      });
      (st.phantom_entities || []).forEach((p, i) => {
        if (!p) return;
        pushAtomic("phantom", i, p.handle || "PHANTOM", `[핸들] ${p.handle || ""}\n[시기] ${p.era || ""}\n[단서] ${p.clues || ""}\n[흔적] ${p.imprint || ""}`, `${p.handle || ""} ${p.era || ""} ${p.clues || ""} ${p.imprint || ""}`, p.handle);
      });
      (st.epistemic_masks || []).forEach((e, i) => {
        if (!e) return;
        pushAtomic("mask", i, `[${e.category || "RULE"}] ${e.target || ""}`, `[카테고리] ${e.category || ""}\n[대상] ${e.target || ""}\n[규칙] ${e.rule || ""}`, `${e.target || ""} ${e.rule || ""}`);
      });
      (st.contradictions || []).forEach((c, i) => {
        if (!c) return;
        pushAtomic("contra", i, `모순: ${c}`, String(c), String(c));
      });
      (st.avoidance_signals || []).forEach((a, i) => {
        if (!a) return;
        pushAtomic("avoid", i, `회피: ${a}`, String(a), String(a));
      });
      (st.raw_facts || []).forEach((f, i) => {
        if (!f) return;
        pushAtomic("fact", i, String(f), String(f), String(f));
      });
      if (includeLing) {
        (st.linguistic_markers || []).forEach((l, i) => {
          if (!l) return;
          pushAtomic("ling", i, String(l), `[언어/음성 지문] ${l}`, String(l));
        });
      }
    }

    // Step 2: Concept Hub Frequency Counting & Linking (Zettelkasten Core!)
    const tokenDocs = new Map();
    const explicitSet = new Set();
    for (const an of atomicNodes) {
      const uniqueTok = new Set(an.tokens);
      for (const tok of uniqueTok) {
        const key = tok.toLowerCase();
        if (!tokenDocs.has(key)) tokenDocs.set(key, { display: tok, nodeIds: [] });
        tokenDocs.get(key).nodeIds.push(an.id);
      }
      for (const ex of an.explicitLinks) {
        const key = ex.toLowerCase();
        explicitSet.add(key);
        if (!tokenDocs.has(key)) tokenDocs.set(key, { display: ex, nodeIds: [] });
        if (!tokenDocs.get(key).nodeIds.includes(an.id)) {
          tokenDocs.get(key).nodeIds.push(an.id);
        }
      }
    }

    const conceptCandidates = [];
    for (const [key, info] of tokenDocs.entries()) {
      const isExplicit = explicitSet.has(key);
      // Concept becomes a visible hub if shared by >= 2 nodes (and not > 45% of all nodes) or explicitly wikilinked
      const ratio = atomicNodes.length > 0 ? info.nodeIds.length / atomicNodes.length : 0;
      if ((info.nodeIds.length >= 2 && ratio <= 0.5) || (isExplicit && info.nodeIds.length >= 1)) {
        const score = info.nodeIds.length * (isExplicit ? 2 : 1) + (info.display.length >= 3 ? 1 : 0);
        conceptCandidates.push({ key, display: info.display, nodeIds: info.nodeIds, isExplicit, score });
      }
    }
    conceptCandidates.sort((a, b) => b.score - a.score);
    const chosenConcepts = conceptCandidates.slice(0, maxConceptHubs);

    const conceptNodes = [];
    for (const c of chosenConcepts) {
      if (includeConcepts) {
        const cId = `CONCEPT:${c.key}`;
        const cn = addNode({
          id: cId,
          kind: "concept",
          moduleId: "HUB",
          moduleTitle: "개념 허브",
          label: `[[${c.display}]]`,
          fullTitle: `개념 허브: [[${c.display}]]`,
          body: `${c.nodeIds.length}개의 기억·규칙·인과 노드가 연결된 핵심 뇌구조 개념 허브입니다.`,
          color: KIND_META.concept.color,
          radius: Math.min(13, 7 + Math.sqrt(c.nodeIds.length) * 1.4),
          conceptKey: c.key,
          conceptDisplay: c.display,
          connectedCount: c.nodeIds.length
        });
        conceptNodes.push(cn);
        for (const nid of c.nodeIds) {
          addEdge(cId, nid, "concept", 1.1);
          const targetNode = nodes.find((x) => x.id === nid);
          if (targetNode && !targetNode.concepts.includes(c.display)) {
            targetNode.concepts.push(c.display);
          }
        }
      } else {
        for (const nid of c.nodeIds) {
          const targetNode = nodes.find((x) => x.id === nid);
          if (targetNode && !targetNode.concepts.includes(c.display)) {
            targetNode.concepts.push(c.display);
          }
        }
      }
    }

    // Step 3: Direct Cross-Layer Semantic Links (top strongest bridges among atomic nodes)
    // Prioritizes L3 rules/causals/traumas/masks/contradictions linking together cleanly
    const nonLingAtomics = atomicNodes.filter((n) => n.kind !== "ling");
    const rareWeights = new Map();
    for (const [k, info] of tokenDocs.entries()) {
      rareWeights.set(k, 1 / Math.log2(info.nodeIds.length + 1.5));
    }

    for (let i = 0; i < nonLingAtomics.length; i++) {
      const a = nonLingAtomics[i];
      if (!a.tokens.length) continue;
      const aSet = new Set(a.tokens.map((x) => x.toLowerCase()));
      const candidates = [];

      for (let j = i + 1; j < nonLingAtomics.length; j++) {
        const b = nonLingAtomics[j];
        let sharedCount = 0;
        let simScore = 0;
        for (const tb of b.tokens) {
          const lk = tb.toLowerCase();
          if (aSet.has(lk)) {
            sharedCount++;
            simScore += rareWeights.get(lk) || 0.5;
          }
        }
        if (sharedCount >= 2 || (sharedCount === 1 && simScore >= 0.72 && a.kind !== b.kind)) {
          // Cross-kind or cross-module bonus (links Fact <-> Causal <-> Rule <-> Contradiction)
          if (a.kind !== b.kind) simScore += 0.35;
          if (a.moduleId !== b.moduleId) simScore += 0.45;
          candidates.push({ id: b.id, score: simScore });
        }
      }

      candidates.sort((x, y) => y.score - x.score);
      for (const hit of candidates.slice(0, 2)) {
        addEdge(a.id, hit.id, "semantic", 0.9);
      }
    }

    const nodeById = Object.create(null);
    for (const n of nodes) {
      n.degree = adj[n.id] ? adj[n.id].size : 0;
      nodeById[n.id] = n;
    }

    return {
      nodes,
      atomicNodes,
      conceptNodes,
      edges,
      nodeById,
      adj
    };
  }

  // =========================================================================
  // 3. GRAPH-RAG TOKEN-OPTIMIZED SUBGRAPH RETRIEVER (FOR LLM CALLS)
  // =========================================================================
  function buildGraphRagContext(mod, st, stateMap, queryText, includeCross) {
    const graph = buildBrainGraph(stateMap, {
      moduleFilter: "ALL",
      includeLing: false,
      includeConcepts: true,
      maxConceptHubs: 24
    });

    const seedQuery = [
      queryText || "",
      ...(st.blind_spots || []).slice(0, 4),
      ...(st.session_summaries || []).slice(-1)
    ].join(" ");
    const qTokens = new Set(extractConceptTokens(seedQuery).map((t) => t.toLowerCase()));

    const modNodes = graph.atomicNodes.filter((n) => n.moduleId === mod.id);
    if (!modNodes.length) return "";

    const KIND_WEIGHT = {
      contra: 3.8,
      rule: 3.4,
      causal: 3.2,
      trauma: 3.2,
      mask: 3.0,
      phantom: 2.5,
      avoid: 2.2,
      fact: 1.4
    };

    const scored = modNodes.map((n) => {
      let score = KIND_WEIGHT[n.kind] || 1;
      let lexicalHits = 0;
      for (const tok of n.tokens) {
        if (qTokens.has(tok.toLowerCase())) {
          score += 7.5;
          lexicalHits++;
        }
      }
      // Recency bonus on newest array items
      if (st[n.field] && n.index >= st[n.field].length - 2) {
        score += 2.6;
      }
      // Connectivity centrality bonus
      score += Math.min(2.5, n.degree * 0.35);
      return { node: n, score, lexicalHits };
    });

    scored.sort((a, b) => b.score - a.score);

    const selected = [];
    const selectedIds = new Set();
    const pushSel = (n) => {
      if (!n || selectedIds.has(n.id)) return;
      selectedIds.add(n.id);
      selected.push(n);
    };

    // Always include top 10 scored nodes in current module
    for (const item of scored.slice(0, 10)) pushSel(item.node);

    // 1-hop graph expansion from the top 4 lexical hits (pulls linked rules/causals/contradictions/cross-module!)
    const crossHits = [];
    for (const item of scored.slice(0, 5)) {
      const neighbors = graph.adj[item.node.id] ? Array.from(graph.adj[item.node.id]) : [];
      for (const nbId of neighbors) {
        const nb = graph.nodeById[nbId];
        if (!nb) continue;
        if (nb.kind === "concept") {
          // Expand 1 hop through concept hub to atomic nodes
          const cNbs = graph.adj[nb.id] ? Array.from(graph.adj[nb.id]) : [];
          for (const cid of cNbs.slice(0, 4)) {
            const cn = graph.nodeById[cid];
            if (!cn || cn.kind === "module" || cn.kind === "concept") continue;
            if (cn.moduleId === mod.id && selected.length < 16) pushSel(cn);
            else if (includeCross && cn.moduleId !== mod.id && crossHits.length < 4 && !crossHits.some((x) => x.id === cn.id)) {
              crossHits.push(cn);
            }
          }
        } else if (nb.kind !== "module") {
          if (nb.moduleId === mod.id && selected.length < 16) pushSel(nb);
          else if (includeCross && nb.moduleId !== mod.id && crossHits.length < 4 && !crossHits.some((x) => x.id === nb.id)) {
            crossHits.push(nb);
          }
        }
      }
    }

    const lines = [];
    lines.push(`[GRAPH-RAG SUBGRAPH (${selected.length}/${modNodes.length} 활성노드 · 연결허브 ${graph.conceptNodes.length}개)]`);
    for (const n of selected) {
      const prefix = KIND_META[n.kind]?.tag || n.kind;
      const bodyOneLine = n.body.replace(/\s*\n\s*/g, " | ").slice(0, 180);
      lines.push(`- [${prefix}] ${bodyOneLine}`);
    }
    if (st.blind_spots && st.blind_spots.length) {
      lines.push(`BLIND: ${st.blind_spots.join(" ; ")}`);
    } else {
      lines.push(`BLIND: (0 · 기초선달성 · 무한확장중)`);
    }
    if (includeCross) {
      if (crossHits.length) {
        lines.push(`XGRAPH(이웃연결):`);
        for (const ch of crossHits) {
          lines.push(`- [${ch.moduleId}/${KIND_META[ch.kind]?.tag || ch.kind}] ${ch.body.replace(/\s*\n\s*/g, " | ").slice(0, 140)}`);
        }
      } else if (NeuralApp.Prompts && typeof NeuralApp.Prompts.buildCrossModuleDigest === "function") {
        const digest = NeuralApp.Prompts.buildCrossModuleDigest(mod.id, stateMap, 3, queryText);
        if (digest !== "(none)") lines.push(`XMOD(top3):\n${digest}`);
      }
    }
    return lines.join("\n");
  }

  // =========================================================================
  // 4. OBSIDIAN VAULT MARKDOWN GENERATOR & PURE-JS ZIP ARCHIVER
  // =========================================================================
  function getObsidianGuideMarkdown() {
    return `# 📖 옵시디언(Obsidian) 무료 연동 & 뇌구조 그래프 보기 가이드

> **핵심 안내: 옵시디언은 회원가입이나 로그인 없이도 100% 무료로 로컬 폴더(Vault)를 열 수 있습니다!**
> - 계정은 유료 공식 클라우드 동기화(Obsidian Sync)나 퍼블리시 기능을 쓸 때만 필요합니다.
> - 지금 내보낸 \`NEURAL_ARCHIVE_Obsidian_Vault\` 폴더만 열면 **계정 없이 즉시 컬러 뇌구조 그래프(Graph View)**가 뜹니다!

---

## 1단계. 옵시디언 설치 (계정 가입 불필요)
1. 공식 홈페이지([https://obsidian.md](https://obsidian.md))에서 PC용 옵시디언을 무료로 내려받아 설치합니다.
2. 첫 실행 시 로그인 화면이 아니라 **"Open folder as vault (보관함으로 폴더 열기)"** 창이 뜹니다. *(만약 로그인 창이 보이면 건너뛰기/로컬 보관함 열기를 누르면 됩니다.)*

## 2단계. 내 뇌구조 Vault 열기
1. 아래 두 방법 중 하나로 폴더를 준비합니다:
   - **방법 A**: NEURAL ARCHIVE 앱 상단 \`[🧠 브레인 그래프]\` 또는 \`[📦 데이터]\` → **\`📦 Obsidian Vault (.zip) 내보내기\`** 클릭 후 압축 해제
   - **방법 B**: 구글 드라이브 \`페르소나/\` 폴더에 미리 준비된 **\`NEURAL_ARCHIVE_Obsidian_Vault_v6.2.0.zip\`** 다운로드 후 압축 해제
2. 옵시디언에서 **Open folder as vault → Open** 클릭 후, 압축을 푼 최상위 폴더(\`.obsidian\` 폴더가 들어 있는 폴더)를 선택합니다.

## 3단계. 뇌구조 그래프(Graph View) 시각화 보기
1. 왼쪽 아이콘 바에서 **그래프 모양 아이콘(Open graph view)** 을 클릭하거나 단축키 **\`Ctrl + G\`**(Mac: \`Cmd + G\`)를 누릅니다.
2. 이미 \`.obsidian/graph.json\` 색상 프리셋이 내장되어 있어 다음과 같이 자동 색칠된 성운이 나타납니다:
   - 🟣 **보라색 큰 점**: 공통 개념 허브 (\`03_개념_허브/\`) — 여러 기억을 묶어주는 핵심 키워드
   - 🔵 **파란색**: 모듈 허브 (\`M01\`~\`M13\`)
   - 🟡 **노란색**: 상황별 행동 알고리즘 (\`If-Then\`)
   - 🩵 **청록색**: 인과관계·기원 (\`Causal\`)
   - 🔴 **빨간색/분홍색**: 신체 각인·트라우마·자기모순
3. 시작 노트로 **\`00_브레인_허브_MOC.md\`** 를 열어 탐색을 시작해 보세요!

## 4단계. (선택) 나중에 기숙사 노트북 ↔ 집 데스크톱 옵시디언도 동기화하고 싶다면?
- **방법 1 (무료 · 추천)**: 압축 해제한 Vault 폴더를 PC의 **Google Drive 동기화 폴더(내 드라이브)** 안에 두고, 양쪽 PC 옵시디언에서 그 폴더를 Vault로 열면 계정 없이도 자동 동기화됩니다.
- **방법 2 (공식 계정)**: 옵시디언 회원가입 후 유료 Obsidian Sync를 켜거나, GitHub 무료 비공개 저장소(Git 플러그인)를 연결하면 됩니다.
`;
  }

  function buildObsidianVaultFiles(stateMap, options) {
    const opts = options || {};
    const modulesDef = NeuralApp.MODULES || [];
    const graph = buildBrainGraph(stateMap, {
      moduleFilter: "ALL",
      includeLing: false,
      includeConcepts: true,
      maxConceptHubs: 36
    });
    const today = new Date().toISOString().slice(0, 10);
    const files = [];

    // 1) Obsidian Config (.obsidian/app.json & graph.json)
    files.push({
      path: ".obsidian/app.json",
      content: JSON.stringify(
        {
          useMarkdownLinks: false,
          newFileLocation: "folder",
          newFileFolderPath: "02_신경노드",
          readableLineLength: true,
          showUnsupportedFiles: false
        },
        null,
        2
      )
    });

    files.push({
      path: ".obsidian/graph.json",
      content: JSON.stringify(
        {
          "collapse-filter": false,
          search: "",
          showTags: true,
          showAttachments: false,
          hideUnresolved: false,
          showOrphans: true,
          "collapse-color-groups": false,
          colorGroups: [
            { query: "path:03_개념_허브", color: { a: 1, rgb: 10979322 } },
            { query: "path:01_모듈_허브", color: { a: 1, rgb: 5810175 } },
            { query: "tag:#자기모순", color: { a: 1, rgb: 16007006 } },
            { query: "tag:#트라우마", color: { a: 1, rgb: 16743282 } },
            { query: "tag:#IfThen", color: { a: 1, rgb: 16103746 } },
            { query: "tag:#인과기원", color: { a: 1, rgb: 3718648 } },
            { query: "tag:#가면규칙", color: { a: 1, rgb: 12616956 } },
            { query: "tag:#팩트", color: { a: 1, rgb: 4176208 } }
          ],
          "collapse-display": false,
          showArrow: true,
          textFadeMultiplier: -0.2,
          nodeSizeMultiplier: 1.15,
          lineSizeMultiplier: 1.0,
          "collapse-forces": false,
          centerStrength: 0.45,
          repelStrength: 12,
          linkStrength: 0.85,
          linkDistance: 175,
          scale: 0.9,
          close: false
        },
        null,
        2
      )
    });

    // Helper to resolve safe note filenames for atomic nodes
    const modNoteNames = {};
    for (const m of modulesDef) {
      modNoteNames[m.id] = `${m.id}_${sanitizeFileName(m.title, m.id)}`;
    }
    const conceptNoteNames = {};
    const usedConceptPaths = new Set();
    for (const cn of graph.conceptNodes) {
      let baseName = `개념_${sanitizeFileName(cn.conceptDisplay, "hub")}`;
      let uniq = baseName;
      let suffix = 2;
      while (usedConceptPaths.has(uniq.toLowerCase())) {
        uniq = `${baseName}_${suffix++}`;
      }
      usedConceptPaths.add(uniq.toLowerCase());
      conceptNoteNames[cn.id] = uniq;
    }

    const atomicNoteMap = {};
    const modAtomicBuckets = {};
    for (const m of modulesDef) modAtomicBuckets[m.id] = [];

    for (const an of graph.atomicNodes) {
      const code = `${an.moduleId}_${an.kind.toUpperCase()}_${String(an.index + 1).padStart(3, "0")}`;
      const baseTitle = sanitizeFileName(an.fullTitle, code);
      const fileName = `${code}_${baseTitle}`;
      const relPath = `02_신경노드/${an.moduleId}/${fileName}.md`;
      atomicNoteMap[an.id] = { fileName, relPath, node: an };
      modAtomicBuckets[an.moduleId].push({ fileName, relPath, node: an });
    }

    // 2) Concept Hub Notes (03_개념_허브/)
    for (const cn of graph.conceptNodes) {
      const cName = conceptNoteNames[cn.id];
      const nbs = Array.from(graph.adj[cn.id] || [])
        .map((id) => atomicNoteMap[id])
        .filter(Boolean);

      const lines = [
        "---",
        `id: ${cn.id}`,
        "type: concept-hub",
        `created: ${today}`,
        "tags: [개념허브, NEURAL_ARCHIVE]",
        "---",
        "",
        `# [[${cName}|${cn.conceptDisplay}]] (개념 허브)`,
        "",
        `> 총 **${nbs.length}개**의 기억·인과·규칙·모순 노드가 이 개념을 중심으로 연결되어 있습니다.`,
        "",
        "## 연결된 신경 노드",
        ...nbs.map((item) => {
          const meta = KIND_META[item.node.kind] || KIND_META.fact;
          return `- \`[${item.node.moduleId} · ${meta.label}]\` [[${item.fileName}|${item.node.fullTitle}]]`;
        }),
        "",
        "← 상위: [[00_브레인_허브_MOC]]"
      ];
      files.push({ path: `03_개념_허브/${cName}.md`, content: lines.join("\n") });
    }

    // 3) Atomic Neural Notes (02_신경노드/Mxx/)
    let totalLinks = 0;
    for (const an of graph.atomicNodes) {
      const entry = atomicNoteMap[an.id];
      const modNote = modNoteNames[an.moduleId];
      const meta = KIND_META[an.kind] || KIND_META.fact;
      const conceptLinks = (an.concepts || [])
        .map((disp) => {
          const cKey = `CONCEPT:${disp.toLowerCase()}`;
          return conceptNoteNames[cKey] ? `[[${conceptNoteNames[cKey]}|${disp}]]` : null;
        })
        .filter(Boolean);

      const directNeighbors = Array.from(graph.adj[an.id] || [])
        .map((nid) => atomicNoteMap[nid])
        .filter(Boolean)
        .slice(0, 8);

      totalLinks += 1 + conceptLinks.length + directNeighbors.length;

      const lines = [
        "---",
        `id: ${an.id}`,
        `module: ${an.moduleId}`,
        `type: ${an.kind}`,
        `created: ${today}`,
        `tags: [${an.moduleId}, ${meta.tag}${an.concepts.length ? ", " + an.concepts.slice(0, 4).map((x) => sanitizeFileName(x, "tag")).join(", ") : ""}]`,
        "---",
        "",
        `# ${an.fullTitle}`,
        "",
        `- **소속 모듈**: [[${modNote}]]`,
        `- **노드 유형**: #${meta.tag}`,
        conceptLinks.length ? `- **연결 개념 허브**: ${conceptLinks.join(" · ")}` : "",
        "",
        "## 기록 원문",
        an.body,
        "",
        directNeighbors.length
          ? "## 직접 연결된 연관 기억\n" +
            directNeighbors.map((nb) => `- [[${nb.fileName}|[${nb.node.moduleId}/${KIND_META[nb.node.kind]?.label || nb.node.kind}] ${nb.node.fullTitle}]]`).join("\n")
          : "",
        "",
        `← [[${modNote}]] | [[00_브레인_허브_MOC]]`
      ].filter((x) => x !== "");

      files.push({ path: entry.relPath, content: lines.join("\n") });
    }

    // 4) 13 Module Hub MOC Notes (01_모듈_허브/) & Chat Logs (90_대화기록/)
    let grandNodes = 0;
    for (const mod of modulesDef) {
      const st = stateMap ? stateMap[mod.id] : null;
      const suff = st && NeuralApp.Schema ? NeuralApp.Schema.evaluateModuleSufficiency(st) : { totalNodes: 0, l3Count: 0, growthLabel: "기초 탐색", ready: false };
      grandNodes += suff.totalNodes;
      const modNote = modNoteNames[mod.id];
      const bucket = modAtomicBuckets[mod.id] || [];
      const hasChat = st && Array.isArray(st.ui_messages) && st.ui_messages.length > 1;
      const chatNoteName = `${mod.id}_대화기록`;

      if (hasChat) {
        const chatLines = [
          "---",
          `module: ${mod.id}`,
          "type: transcript",
          `tags: [${mod.id}, 대화기록]`,
          "---",
          "",
          `# ${mod.id}. ${mod.title} — 원본 대화 기록`,
          `← [[${modNote}]]`,
          ""
        ];
        st.ui_messages.forEach((m) => {
          if (m.role === "divider") chatLines.push(`\n---\n*${m.text}*\n---\n`);
          else if (m.role === "user") chatLines.push(`### 🧑 나 (${m.ts || ""})\n${m.text || ""}\n`);
          else chatLines.push(`### 🤖 AI 심문관 (${m.ts || ""})\n${m.observation ? `> *관찰: ${m.observation}*\n\n` : ""}${m.text || ""}\n`);
        });
        files.push({ path: `90_대화기록/${chatNoteName}.md`, content: chatLines.join("\n") });
      }

      const byKind = {};
      for (const b of bucket) {
        if (!byKind[b.node.kind]) byKind[b.node.kind] = [];
        byKind[b.node.kind].push(b);
      }

      const modLines = [
        "---",
        `id: MOD_${mod.id}`,
        `module: ${mod.id}`,
        "type: module-moc",
        `nodes: ${suff.totalNodes}`,
        `rank: ${suff.growthLabel}`,
        `tags: [모듈허브, ${mod.id}]`,
        "---",
        "",
        `# ${mod.id}. ${mod.title}`,
        "",
        `> **설명**: ${mod.desc}`,
        `> **성장 상태**: ${suff.growthLabel} · **총 ${suff.totalNodes}개 노드** (기초선 ${suff.ready ? "달성 ✓" : "진행 중"})`,
        hasChat ? `> **원본 대화 로그**: [[${chatNoteName}]]` : "",
        "",
        "## 세부 영역",
        ...mod.subtopics.map((s) => `- ${s}`),
        ""
      ];

      const kindOrder = ["causal", "rule", "trauma", "phantom", "mask", "contra", "avoid", "fact"];
      for (const k of kindOrder) {
        const arr = byKind[k];
        if (!arr || !arr.length) continue;
        modLines.push(`## ${KIND_META[k].label} (${arr.length})`);
        arr.forEach((b) => modLines.push(`- [[${b.fileName}|${b.node.fullTitle}]]`));
        modLines.push("");
      }

      if (st && st.linguistic_markers && st.linguistic_markers.length) {
        modLines.push(`## 언어·음성 지문 (${st.linguistic_markers.length})`);
        st.linguistic_markers.forEach((l) => modLines.push(`- ${l}`));
        modLines.push("");
      }

      modLines.push("← [[00_브레인_허브_MOC]]");
      files.push({ path: `01_모듈_허브/${modNote}.md`, content: modLines.filter((x) => x !== null).join("\n") });
    }

    // 5) Root Master Brain Hub MOC & Guide
    const hubLines = [
      "---",
      "type: brain-hub",
      `updated: ${today}`,
      `total_nodes: ${grandNodes}`,
      "tags: [브레인허브, MOC, NEURAL_ARCHIVE]",
      "---",
      "",
      `# 🧠 NEURAL ARCHIVE ${opts.version || NeuralApp.APP_VERSION || "6.2.0"} — 마스터 브레인 허브`,
      "",
      `> **누적 신경 노드**: **${grandNodes}개** | **개념 [[허브]]**: **${graph.conceptNodes.length}개** | **그래프 연결선**: **${graph.edges.length}개** | **갱신일**: ${today}`,
      "> 처음 옵시디언을 열었다면 **\`Ctrl + G\` (Mac: \`Cmd + G\`)** 를 눌러 뇌구조 그래프 뷰를 확인하세요!",
      "> 사용 설명이 필요하면 [[00_옵시디언_연동_가이드]] 를 열어보세요.",
      "",
      "## 1. 13개 인지 모듈 맵",
      ...modulesDef.map((m) => {
        const st = stateMap ? stateMap[m.id] : null;
        const suff = st && NeuralApp.Schema ? NeuralApp.Schema.evaluateModuleSufficiency(st) : { totalNodes: 0, growthLabel: "기초 탐색", ready: false };
        return `- [[${modNoteNames[m.id]}]] — **${suff.totalNodes}개 노드** (${suff.growthLabel}${suff.ready ? " ✓" : ""})`;
      }),
      "",
      "## 2. 핵심 개념 허브 TOP (가장 많은 기억이 교차하는 주제)",
      ...(graph.conceptNodes.length
        ? graph.conceptNodes.slice(0, 20).map((cn) => `- [[${conceptNoteNames[cn.id]}|${cn.conceptDisplay}]] (${cn.connectedCount}개 연결)`)
        : ["- (대화가 쌓이면 공통 개념 허브가 자동으로 생성됩니다)"]),
      ""
    ];
    files.push({ path: "00_브레인_허브_MOC.md", content: hubLines.join("\n") });
    files.push({ path: "00_옵시디언_연동_가이드.md", content: getObsidianGuideMarkdown() });

    return {
      files,
      stats: {
        fileCount: files.length,
        totalNodes: grandNodes,
        totalConcepts: graph.conceptNodes.length,
        totalEdges: graph.edges.length,
        totalLinks
      }
    };
  }

  // Pure-JS PKZIP Builder (UTF-8 filenames, CRC32 + browser deflate-raw / store fallback)
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  async function deflateRawIfSupported(bytes) {
    if (typeof CompressionStream !== "undefined" && typeof Blob !== "undefined") {
      try {
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
        const buf = await new Response(stream).arrayBuffer();
        return { method: 8, data: new Uint8Array(buf) };
      } catch {
        // Fallback to store
      }
    }
    return { method: 0, data: bytes };
  }

  async function createZipUint8Array(fileEntries) {
    const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
    const encodeStr = (s) => (encoder ? encoder.encode(s) : Buffer.from(s, "utf-8"));

    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    for (const f of fileEntries) {
      const nameBytes = encodeStr(f.path);
      const rawBytes = typeof f.content === "string" ? encodeStr(f.content) : f.content;
      const crc = crc32(rawBytes);
      const comp = rawBytes.length > 64 ? await deflateRawIfSupported(rawBytes) : { method: 0, data: rawBytes };
      const compBytes = comp.data;

      // Local File Header (30 bytes + name)
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, comp.method, true);
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, compBytes.length, true);
      lv.setUint32(22, rawBytes.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localChunks.push(lh, compBytes);

      // Central Directory Header (46 bytes + name)
      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, comp.method, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, compBytes.length, true);
      cv.setUint32(24, rawBytes.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralChunks.push(ch);
      offset += lh.length + compBytes.length;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (const c of centralChunks) centralSize += c.length;

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, fileEntries.length, true);
    ev.setUint16(10, fileEntries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, centralOffset, true);
    ev.setUint16(20, 0, true);

    const totalLen = centralOffset + centralSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const chunk of localChunks) { out.set(chunk, pos); pos += chunk.length; }
    for (const chunk of centralChunks) { out.set(chunk, pos); pos += chunk.length; }
    out.set(eocd, pos);
    return out;
  }

  async function exportObsidianVaultZip(stateMap) {
    const built = buildObsidianVaultFiles(stateMap);
    const zipBytes = await createZipUint8Array(built.files);
    const blob = new Blob([zipBytes], { type: "application/zip" });
    const a = root.document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `NEURAL_ARCHIVE_Obsidian_Vault_v${NeuralApp.APP_VERSION || "6.2.0"}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    return built.stats;
  }

  // =========================================================================
  // 5. INTERACTIVE CANVAS FORCE-DIRECTED GRAPH VIEWER (OBSIDIAN CLONE)
  // =========================================================================
  const GraphUI = {
    graph: null,
    selectedId: null,
    hoveredId: null,
    draggingId: null,
    panning: false,
    lastMouse: { x: 0, y: 0 },
    dragMoved: false,
    cam: { x: 0, y: 0, scale: 1 },
    alpha: 1,
    rafId: null,
    initialized: false,

    getColors() {
      const isLight = root.document && root.document.documentElement.getAttribute("data-theme") === "light";
      return {
        bg: isLight ? "#f4f6f9" : "#0b0e14",
        grid: isLight ? "rgba(15,23,42,0.04)" : "rgba(255,255,255,0.03)",
        edge: isLight ? "rgba(100,116,139,0.22)" : "rgba(139,148,158,0.20)",
        edgeConcept: isLight ? "rgba(139,92,246,0.28)" : "rgba(167,139,250,0.25)",
        edgeHighlight: isLight ? "#2563eb" : "#58a6ff",
        text: isLight ? "#181c24" : "#e6edf3",
        mutedText: isLight ? "#5c667a" : "#8b949e",
        pillBg: isLight ? "rgba(255,255,255,0.92)" : "rgba(17,22,29,0.92)"
      };
    },

    initOnce() {
      if (this.initialized || typeof root.document === "undefined") return;
      this.initialized = true;
      const $ = (id) => root.document.getElementById(id);
      const canvas = $("brainGraphCanvas");
      if (!canvas) return;

      const rebuild = () => this.rebuildAndRender(true);
      if ($("graphModFilter")) $("graphModFilter").onchange = rebuild;
      if ($("graphTypeFilter")) $("graphTypeFilter").onchange = rebuild;
      if ($("graphShowConcepts")) $("graphShowConcepts").onchange = rebuild;
      if ($("graphShowLing")) $("graphShowLing").onchange = rebuild;
      if ($("graphSearchInput")) $("graphSearchInput").oninput = () => this.draw();
      if ($("btnGraphResetLayout")) $("btnGraphResetLayout").onclick = () => this.rebuildAndRender(true);
      if ($("btnGraphFit")) $("btnGraphFit").onclick = () => this.fitToView();
      if ($("btnGraphExportObsidian")) {
        $("btnGraphExportObsidian").onclick = async () => {
          const stats = await exportObsidianVaultZip(NeuralApp.State.stateMap);
          if (NeuralApp.UI && NeuralApp.UI.showToast) {
            NeuralApp.UI.showToast(`📦 Obsidian Vault(.zip) 다운로드 완료! (노드 ${stats.totalNodes}개 · 허브 ${stats.totalConcepts}개 · 연결 ${stats.totalEdges}선)`);
          }
        };
      }
      if ($("btnGraphObsidianGuide")) {
        $("btnGraphObsidianGuide").onclick = () => this.openObsidianGuideModal();
      }

      const toWorld = (sx, sy) => {
        const rect = canvas.getBoundingClientRect();
        const cx = sx - rect.left - rect.width / 2;
        const cy = sy - rect.top - rect.height / 2;
        return {
          x: (cx - this.cam.x) / this.cam.scale,
          y: (cy - this.cam.y) / this.cam.scale
        };
      };

      const findHitNode = (wx, wy) => {
        if (!this.graph) return null;
        for (let i = this.graph.nodes.length - 1; i >= 0; i--) {
          const n = this.graph.nodes[i];
          const hitR = (n.radius || 6) + 5 / Math.max(0.5, this.cam.scale);
          const dx = n.x - wx;
          const dy = n.y - wy;
          if (dx * dx + dy * dy <= hitR * hitR) return n;
        }
        return null;
      };

      canvas.onmousedown = (e) => {
        const w = toWorld(e.clientX, e.clientY);
        const hit = findHitNode(w.x, w.y);
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.dragMoved = false;
        if (hit) {
          this.draggingId = hit.id;
          this.alpha = Math.max(this.alpha, 0.28);
          this.startLoop();
        } else {
          this.panning = true;
        }
      };

      root.window.addEventListener("mousemove", (e) => {
        if (NeuralApp.State?.activeView !== "graph") return;
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.dragMoved = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };

        if (this.draggingId && this.graph?.nodeById[this.draggingId]) {
          const n = this.graph.nodeById[this.draggingId];
          const w = toWorld(e.clientX, e.clientY);
          n.x = w.x;
          n.y = w.y;
          n.vx = 0;
          n.vy = 0;
          this.alpha = Math.max(this.alpha, 0.25);
          this.draw();
        } else if (this.panning) {
          this.cam.x += dx;
          this.cam.y += dy;
          this.draw();
        } else if (e.target === canvas) {
          const w = toWorld(e.clientX, e.clientY);
          const hit = findHitNode(w.x, w.y);
          const prev = this.hoveredId;
          this.hoveredId = hit ? hit.id : null;
          canvas.style.cursor = hit ? "pointer" : "grab";
          if (prev !== this.hoveredId) this.draw();
        }
      });

      root.window.addEventListener("mouseup", () => {
        if (this.draggingId && !this.dragMoved) {
          this.selectNode(this.draggingId);
        } else if (this.panning && !this.dragMoved) {
          this.selectNode(null);
        }
        this.draggingId = null;
        this.panning = false;
      });

      canvas.onwheel = (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        const nextScale = Math.max(0.2, Math.min(4.2, this.cam.scale * factor));
        const rect = canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left - rect.width / 2;
        const my = e.clientY - rect.top - rect.height / 2;
        this.cam.x = mx - (mx - this.cam.x) * (nextScale / this.cam.scale);
        this.cam.y = my - (my - this.cam.y) * (nextScale / this.cam.scale);
        this.cam.scale = nextScale;
        this.draw();
      };
    },

    rebuildAndRender(resetPositions) {
      this.initOnce();
      const $ = (id) => root.document.getElementById(id);
      const stateMap = NeuralApp.State?.stateMap || {};

      // Hydrate module dropdown once
      const modSel = $("graphModFilter");
      if (modSel && modSel.options.length <= 1 && NeuralApp.MODULES) {
        modSel.innerHTML =
          `<option value="ALL">전체 13개 모듈 성운</option>` +
          NeuralApp.MODULES.map((m) => `<option value="${m.id}">${m.id}. ${m.title}</option>`).join("");
      }

      const modFilter = modSel ? modSel.value : "ALL";
      const typeFilter = $("graphTypeFilter") ? $("graphTypeFilter").value : "ALL";
      const includeConcepts = $("graphShowConcepts") ? $("graphShowConcepts").checked : true;
      const includeLing = $("graphShowLing") ? $("graphShowLing").checked : false;

      const prevCoords = {};
      if (!resetPositions && this.graph) {
        for (const n of this.graph.nodes) prevCoords[n.id] = { x: n.x, y: n.y };
      }

      const built = buildBrainGraph(stateMap, {
        moduleFilter: modFilter,
        includeLing,
        includeConcepts,
        maxConceptHubs: 28
      });

      // Apply kind filter while keeping connected modules/concepts tidy
      if (typeFilter !== "ALL") {
        const keepKinds =
          typeFilter === "CORE"
            ? new Set(["module", "concept", "causal", "rule", "trauma", "mask", "phantom", "contra"])
            : typeFilter === "CONTRA"
            ? new Set(["module", "concept", "contra", "avoid", "mask"])
            : typeFilter === "RULES"
            ? new Set(["module", "concept", "rule", "causal", "mask"])
            : new Set(["module", "concept", "fact"]);
        const keepIds = new Set(built.nodes.filter((n) => keepKinds.has(n.kind)).map((n) => n.id));
        built.nodes = built.nodes.filter((n) => keepIds.has(n.id));
        built.edges = built.edges.filter((e) => keepIds.has(e.source) && keepIds.has(e.target));
        built.nodeById = Object.create(null);
        built.adj = Object.create(null);
        for (const n of built.nodes) { built.nodeById[n.id] = n; built.adj[n.id] = new Set(); }
        for (const e of built.edges) { built.adj[e.source].add(e.target); built.adj[e.target].add(e.source); }
        for (const n of built.nodes) n.degree = built.adj[n.id].size;
      }

      // Deterministic golden-angle / clustered initial coordinates
      const modIndexMap = {};
      (NeuralApp.MODULES || []).forEach((m, i) => { modIndexMap[m.id] = i; });
      const total = Math.max(1, built.nodes.length);

      built.nodes.forEach((n, idx) => {
        if (prevCoords[n.id]) {
          n.x = prevCoords[n.id].x;
          n.y = prevCoords[n.id].y;
        } else if (n.kind === "module") {
          const mi = modIndexMap[n.moduleId] || 0;
          const ang = (mi / 13) * Math.PI * 2 - Math.PI / 2;
          const dist = n.empty ? 280 : 170;
          n.x = Math.cos(ang) * dist;
          n.y = Math.sin(ang) * dist;
        } else if (n.kind === "concept") {
          const ang = idx * 2.39996;
          const r = 45 + Math.sqrt(idx + 1) * 28;
          n.x = Math.cos(ang) * r;
          n.y = Math.sin(ang) * r;
        } else {
          const hub = built.nodeById[`MOD:${n.moduleId}`];
          const bx = hub ? hub.x : 0;
          const by = hub ? hub.y : 0;
          const ang = idx * 2.39996;
          const spread = 35 + Math.sqrt((idx % 60) + 1) * 16;
          n.x = bx + Math.cos(ang) * spread;
          n.y = by + Math.sin(ang) * spread;
        }
        n.vx = 0;
        n.vy = 0;
      });

      this.graph = built;
      if (resetPositions || total < 30) {
        this.cam = { x: 0, y: 0, scale: total > 200 ? 0.68 : total > 50 ? 0.88 : 1.05 };
      }

      if ($("graphStatsPill")) {
        $("graphStatsPill").textContent = `노드 ${built.nodes.length}개 · 연결선 ${built.edges.length}개 · 개념허브 ${built.conceptNodes.length}개`;
      }

      this.alpha = 1;
      this.startLoop();
      this.selectNode(this.selectedId && built.nodeById[this.selectedId] ? this.selectedId : null);
    },

    fitToView() {
      if (!this.graph || !this.graph.nodes.length) return;
      const canvas = root.document.getElementById("brainGraphCanvas");
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const n of this.graph.nodes) {
        if (n.x < minX) minX = n.x;
        if (n.x > maxX) maxX = n.x;
        if (n.y < minY) minY = n.y;
        if (n.y > maxY) maxY = n.y;
      }
      const spanX = Math.max(120, maxX - minX + 80);
      const spanY = Math.max(120, maxY - minY + 80);
      const scale = Math.max(0.25, Math.min(2.2, Math.min(rect.width / spanX, rect.height / spanY) * 0.9));
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      this.cam = { x: -cx * scale, y: -cy * scale, scale };
      this.draw();
    },

    startLoop() {
      if (this.rafId) return;
      const step = () => {
        if (!this.graph || (root.NeuralApp.State && root.NeuralApp.State.activeView !== "graph")) {
          this.rafId = null;
          return;
        }
        if (this.alpha > 0.008) {
          this.stepPhysics();
          this.draw();
          this.alpha *= 0.978;
          this.rafId = root.requestAnimationFrame(step);
        } else {
          this.draw();
          this.rafId = null;
        }
      };
      this.rafId = root.requestAnimationFrame(step);
    },

    stepPhysics() {
      const nodes = this.graph.nodes;
      const edges = this.graph.edges;
      const byId = this.graph.nodeById;
      const N = nodes.length;
      if (!N) return;

      const k = Math.min(1, this.alpha * 1.4);
      const repulsion = N > 250 ? 950 : 1450;

      // Pairwise repulsion (capped max distance for speed)
      for (let i = 0; i < N; i++) {
        const a = nodes[i];
        // Center gravity
        const grav = a.kind === "concept" ? 0.018 : a.kind === "module" ? 0.012 : 0.004;
        a.vx -= a.x * grav * k;
        a.vy -= a.y * grav * k;

        for (let j = i + 1; j < N; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy + 24;
          if (d2 > 220000) continue;
          const force = (repulsion * k) / d2;
          const fx = dx * force;
          const fy = dy * force;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }
      }

      // Spring attraction along edges
      for (const e of edges) {
        const a = byId[e.source];
        const b = byId[e.target];
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const targetLen = e.type === "module" ? 72 : e.type === "concept" ? 92 : 58;
        const pull = ((dist - targetLen) / dist) * 0.065 * (e.weight || 1) * k;
        a.vx += dx * pull;
        a.vy += dy * pull;
        b.vx -= dx * pull;
        b.vy -= dy * pull;
      }

      // Integrate + damp
      for (const n of nodes) {
        if (n.id === this.draggingId) continue;
        n.vx *= 0.82;
        n.vy *= 0.82;
        n.x += Math.max(-18, Math.min(18, n.vx));
        n.y += Math.max(-18, Math.min(18, n.vy));
      }
    },

    draw() {
      const canvas = root.document.getElementById("brainGraphCanvas");
      if (!canvas || !this.graph) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const dpr = Math.min(2, root.window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
      }

      const ctx = canvas.getContext("2d");
      const C = this.getColors();
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, rect.width, rect.height);

      const searchEl = root.document.getElementById("graphSearchInput");
      const query = searchEl ? searchEl.value.trim().toLowerCase() : "";
      const focusId = this.hoveredId || this.selectedId;
      const focusSet = focusId && this.graph.adj[focusId] ? new Set([focusId, ...this.graph.adj[focusId]]) : null;

      ctx.translate(rect.width / 2 + this.cam.x, rect.height / 2 + this.cam.y);
      ctx.scale(this.cam.scale, this.cam.scale);

      // Draw edges
      for (const e of this.graph.edges) {
        const a = this.graph.nodeById[e.source];
        const b = this.graph.nodeById[e.target];
        if (!a || !b) continue;
        const isHot = focusId && (e.source === focusId || e.target === focusId);
        if (focusSet && !isHot) {
          ctx.globalAlpha = 0.08;
          ctx.strokeStyle = C.edge;
          ctx.lineWidth = 0.7;
        } else if (isHot) {
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = C.edgeHighlight;
          ctx.lineWidth = 1.6;
        } else {
          ctx.globalAlpha = e.type === "concept" ? 0.45 : 0.35;
          ctx.strokeStyle = e.type === "concept" ? C.edgeConcept : C.edge;
          ctx.lineWidth = e.type === "semantic" ? 1.1 : 0.85;
        }
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Draw nodes
      const showAllLabels = this.cam.scale > 1.35 || this.graph.nodes.length <= 45;
      for (const n of this.graph.nodes) {
        const matchSearch = query && (n.label.toLowerCase().includes(query) || n.body.toLowerCase().includes(query));
        const inFocus = !focusSet || focusSet.has(n.id) || matchSearch;
        ctx.globalAlpha = inFocus ? (n.empty ? 0.45 : 0.96) : 0.14;

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius || 5, 0, Math.PI * 2);
        ctx.fillStyle = matchSearch ? "#ffffff" : n.color;
        ctx.fill();

        if (n.id === this.selectedId || n.id === this.hoveredId || matchSearch) {
          ctx.lineWidth = 2.4 / Math.max(0.6, this.cam.scale);
          ctx.strokeStyle = C.edgeHighlight;
          ctx.stroke();
        }

        const shouldDrawLabel =
          n.kind === "module" ||
          n.kind === "concept" ||
          n.id === this.selectedId ||
          n.id === this.hoveredId ||
          matchSearch ||
          (focusSet && focusSet.has(n.id) && focusSet.size <= 24) ||
          showAllLabels;

        if (shouldDrawLabel) {
          const fs = n.kind === "module" ? 12 : n.kind === "concept" ? 11 : 10;
          ctx.font = `${n.kind === "module" || n.kind === "concept" ? "700" : "500"} ${fs}px system-ui, -apple-system, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "top";
          ctx.fillStyle = inFocus ? C.text : C.mutedText;
          ctx.fillText(n.label, n.x, n.y + (n.radius || 5) + 4);
        }
      }

      ctx.restore();
    },

    selectNode(nodeId) {
      this.selectedId = nodeId;
      this.draw();
      const box = root.document.getElementById("graphInspectorBody");
      if (!box) return;

      if (!nodeId || !this.graph?.nodeById[nodeId]) {
        box.innerHTML = `
          <div class="empty-note" style="padding:18px 10px;">
            그래프의 점(노드)을 클릭하면 상세 기억 내용과 <strong>[[연결된 백링크]]</strong> 목록을 볼 수 있습니다.<br/><br/>
            • 마우스 휠: 확대/축소<br/>
            • 빈 배경 드래그: 화면 이동<br/>
            • 점 드래그: 노드 물리 배치 조절
          </div>`;
        return;
      }

      const n = this.graph.nodeById[nodeId];
      const meta = KIND_META[n.kind] || KIND_META.fact;
      const escape = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      const neighbors = Array.from(this.graph.adj[n.id] || [])
        .map((id) => this.graph.nodeById[id])
        .filter(Boolean);

      const modTarget = n.kind === "concept"
        ? (neighbors.find((x) => x.moduleId && x.moduleId.startsWith("M"))?.moduleId || "M01")
        : n.moduleId;

      box.innerHTML = `
        <div class="graph-insp-head">
          <span class="badge" style="border-color:${meta.color};color:${meta.color};">${escape(meta.label)}</span>
          <span class="badge">${escape(n.moduleId)}</span>
          <span class="badge">연결 ${neighbors.length}개</span>
        </div>
        <h4 style="margin:8px 0 6px;font-size:14.5px;line-height:1.4;">${escape(n.fullTitle)}</h4>
        <div class="pre-wrap-text" style="font-size:13px;background:var(--bg);padding:10px 12px;border-radius:8px;border:1px solid var(--border);margin-bottom:10px;">${escape(n.body)}</div>
        ${n.concepts && n.concepts.length ? `<div class="tag-row" style="margin-bottom:10px;">${n.concepts.map((c) => `<span class="q-tag">[[${escape(c)}]]</span>`).join("")}</div>` : ""}
        <div class="btn-row" style="margin-bottom:12px;">
          <button id="btnGraphFocusTalk" class="primary" style="width:100%;">💬 이 노드 주제로 AI 심층 대화하기</button>
        </div>
        <div style="font-size:12px;font-weight:700;color:var(--muted);margin-bottom:6px;">🔗 백링크 · 연결된 기억 (${neighbors.length})</div>
        <div class="graph-backlinks">
          ${neighbors
            .slice(0, 30)
            .map((nb) => {
              const nm = KIND_META[nb.kind] || KIND_META.fact;
              return `<button class="backlink-chip" data-jump-node="${escape(nb.id)}">
                <span style="color:${nm.color};font-weight:700;">[${escape(nb.kind === "concept" ? "개념" : nb.moduleId)}]</span> ${escape(nb.label)}
              </button>`;
            })
            .join("")}
        </div>
      `;

      box.querySelectorAll("[data-jump-node]").forEach((btn) => {
        btn.onclick = () => {
          const targetId = btn.dataset.jumpNode;
          const tNode = this.graph.nodeById[targetId];
          if (tNode) {
            this.cam.x = -tNode.x * this.cam.scale;
            this.cam.y = -tNode.y * this.cam.scale;
            this.selectNode(targetId);
          }
        };
      });

      const talkBtn = root.document.getElementById("btnGraphFocusTalk");
      if (talkBtn) {
        talkBtn.onclick = () => {
          if (modTarget && modTarget.startsWith("M")) {
            NeuralApp.State.activeModuleId = modTarget;
          }
          if (NeuralApp.UI && typeof NeuralApp.UI.switchView === "function") {
            NeuralApp.UI.switchView("interview");
            NeuralApp.UI.renderAll();
          }
          const chatIn = root.document.getElementById("answerInput");
          if (chatIn) {
            chatIn.value = `[노드 심층 탐색: ${n.fullTitle}] 이 노드와 연결된 기억/모순에 대해 더 깊게 탐색하자.`;
            chatIn.focus();
          }
        };
      }
    },

    openObsidianGuideModal() {
      const box = root.document.getElementById("genericModalBody");
      const title = root.document.getElementById("genericModalTitle");
      const foot = root.document.getElementById("genericModalFoot");
      const modalBg = root.document.getElementById("genericModalBg");
      if (!box || !title || !foot || !modalBg) return;

      title.textContent = "📖 옵시디언(Obsidian) 무료 연동 & 뇌구조 시각화 가이드";
      box.innerHTML = `
        <div class="help-text" style="font-size:13.5px;line-height:1.68;color:var(--text);">
          <div style="padding:10px 12px;border-radius:8px;background:var(--green-soft);border:1px solid var(--green-border);margin-bottom:12px;">
            <strong>💡 회원가입 없이도 지금 바로 볼 수 있습니다!</strong><br/>
            옵시디언은 <strong>계정·로그인 자체가 필요 없는 무료 로컬 프로그램</strong>입니다. (계정은 유료 Obsidian Sync를 쓸 때만 필요합니다.)
          </div>
          <p><strong>1단계 · 무료 설치:</strong> <a href="https://obsidian.md" target="_blank" rel="noopener noreferrer" style="color:var(--accent);">obsidian.md</a>에서 PC용 옵시디언을 설치합니다.</p>
          <p><strong>2단계 · Vault 압축파일 받기:</strong> 아래 <strong>[📦 Obsidian Vault(.zip) 지금 내보내기]</strong> 버튼을 누르거나, 구글 드라이브 <code>페르소나/01_개발소스_및_옵시디언/NEURAL_ARCHIVE_Obsidian_Vault_v6.2.0.zip</code>을 받아 압축을 풉니다.</p>
          <p><strong>3단계 · 보관함 열기 (로그인 불필요):</strong> 옵시디언 첫 화면에서 <strong>Open folder as vault(보관함으로 폴더 열기)</strong>를 누르고 압축 푼 폴더를 선택합니다.</p>
          <p><strong>4단계 · 뇌구조 그래프 확인:</strong> 좌측 그래프 아이콘 또는 <code>Ctrl + G</code>(Mac: <code>Cmd + G</code>)를 누르면 <code>.obsidian/graph.json</code> 색상 프리셋이 적용된 컬러 뇌구조 성운이 즉시 나타납니다! (시작 파일: <code>00_브레인_허브_MOC.md</code>)</p>
          <p style="margin-bottom:0;"><strong>5단계 · (선택) 추후 계정·동기화 연동:</strong> 나중에 옵시디언 계정을 만들어 유료 Obsidian Sync를 쓰거나, 무료로 폴더를 <strong>PC Google Drive 동기화 폴더</strong> 안에 넣으면 기숙사·집 어디서나 같은 그래프를 볼 수 있습니다.</p>
        </div>`;

      foot.innerHTML = "";
      const expBtn = root.document.createElement("button");
      expBtn.className = "primary";
      expBtn.textContent = "📦 Obsidian Vault(.zip) 지금 내보내기";
      expBtn.onclick = async () => {
        const stats = await exportObsidianVaultZip(NeuralApp.State.stateMap);
        if (NeuralApp.UI?.showToast) {
          NeuralApp.UI.showToast(`📦 Vault 내보내기 완료! (${stats.fileCount}개 마크다운 파일)`);
        }
      };
      const closeBtn = root.document.createElement("button");
      closeBtn.textContent = "닫기";
      closeBtn.onclick = () => modalBg.classList.remove("show");
      foot.append(expBtn, closeBtn);
      modalBg.classList.add("show");
    }
  };

  NeuralApp.BrainGraph = {
    MODULE_COLORS,
    KIND_META,
    extractExplicitLinks,
    extractConceptTokens,
    buildBrainGraph,
    buildGraphRagContext,
    getObsidianGuideMarkdown,
    buildObsidianVaultFiles,
    createZipUint8Array,
    exportObsidianVaultZip
  };
  NeuralApp.GraphUI = GraphUI;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = NeuralApp.BrainGraph;
  }
})(typeof window !== "undefined" ? window : global);
