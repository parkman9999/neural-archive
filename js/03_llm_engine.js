/**
 * NEURAL ARCHIVE v6.2.2 — Module 03: Frontier Dual-Model Router (Hydrogen + Auto-Neon),
 * Thinking Depth + 400 Fallback, Multimodal Audio/Image Support & Sliding Context Compression
 */
(function (root) {
  "use strict";

  const NeuralApp = (root.NeuralApp = root.NeuralApp || {});
  const DEEP_PSYCH_MODULES = new Set(["M03", "M08", "M10", "M11"]);

  let lastCallMeta = {
    model: "",
    escalated: false,
    escalateReason: "",
    thinkingMode: "high"
  };

  // =========================================================================
  // 1. EFFECTIVE MODEL RESOLUTION, AUTO-NEON ROUTER & VERSION RANKING
  // =========================================================================
  function getEffectiveModel(cfg, role) {
    const r = role || "primary";
    if (r === "fast") {
      const manualF = (cfg.fastModelManual || "").trim();
      if (manualF) return manualF;
      if ((cfg.fastModel || "").trim()) return cfg.fastModel.trim();
    }
    const manualP = (cfg.primaryModelManual || "").trim();
    if (manualP) return manualP;
    if ((cfg.primaryModel || "").trim()) return cfg.primaryModel.trim();
    if (Array.isArray(cfg.discoveredModels) && cfg.discoveredModels.length > 0) {
      return cfg.discoveredModels[0].id;
    }
    return r === "fast" ? "gemini-3.5-flash-lite" : "gemini-4-hydrogen";
  }

  function findNeonModelInAccount(cfg) {
    if (!cfg || cfg.provider !== "gemini") return null;
    const list = Array.isArray(cfg.discoveredModels) ? cfg.discoveredModels : [];
    const hit = list.find((m) => /gemini-4-neon/i.test(m.id));
    return hit ? hit.id : null;
  }

  /**
   * v6.2.2 Token & Cost-Optimized Dual/Tri-Tier Router:
   * - costMode "eco" (default): ordinary interview & text ingest -> Fast (flash-lite), deep/audio/sim -> Primary, no Neon surge
   * - costMode "balanced": text ingest/compress -> Fast, interview -> Primary, Neon only on simulator/anomaly
   * - costMode "deep": full Primary + Auto-Neon
   * - Adaptive thinkingBudget ("auto"): 0 for ping/compress/text-ingest, 512 for normal turns, 2048 for deep/simulator
   */
  function resolveThinkingBudget(mode, isDeep, isFastTask) {
    if (isFastTask || mode === "off") return 0;
    if (mode === "low") return 512;
    if (mode === "medium") return 1536;
    if (mode === "high") return 6144;
    // "auto" (adaptive default)
    return isDeep ? 2048 : 512;
  }

  function resolveMaxOutputTokens(taskType) {
    if (taskType === "ping") return 48;
    if (taskType === "compress") return 600;
    if (taskType === "interview") return 1200;
    if (taskType === "ingest_text") return 1600;
    if (taskType === "ingest_audio" || taskType === "simulator") return 1800;
    return 1500;
  }

  function resolveRoutedModel(cfg, role, routeContext) {
    const ctx = routeContext || {};
    const taskType = ctx.taskType || (role === "fast" ? "compress" : "interview");
    const costMode = (cfg && cfg.costMode) || "eco";
    const thinkingMode = (cfg && cfg.thinkingMode) || "auto";

    const primaryModel = getEffectiveModel(cfg, "primary");
    const fastModel = getEffectiveModel(cfg, "fast");
    const isDeepTask =
      taskType === "simulator" ||
      taskType === "ingest_audio" ||
      Boolean(ctx.prevAnomaly) ||
      Boolean(ctx.moduleId && DEEP_PSYCH_MODULES.has(ctx.moduleId));
    const isFastTask = role === "fast" || taskType === "ping" || taskType === "compress";

    let model = role === "fast" ? fastModel : primaryModel;
    let routedTier = role === "fast" ? "fast" : "primary";
    let escalated = false;
    let escalateReason = "";

    if (taskType === "ping") {
      model = fastModel || primaryModel;
      routedTier = "fast";
    } else if (role !== "fast") {
      if (costMode === "eco") {
        if (!isDeepTask && fastModel) {
          model = fastModel;
          routedTier = "eco-fast";
        } else {
          model = primaryModel;
          routedTier = "primary";
        }
      } else if (costMode === "balanced") {
        if (taskType === "ingest_text" && fastModel) {
          model = fastModel;
          routedTier = "eco-fast";
        }
      }

      // Auto-Neon escalation (blocked in eco mode to prevent 4x~13x cost spikes)
      if (costMode !== "eco" && cfg.autoEscalateNeon) {
        const neonId = findNeonModelInAccount(cfg);
        if (neonId) {
          if (taskType === "simulator") {
            escalated = true;
            escalateReason = "제2의 나 시뮬레이터 통합 추론";
          } else if (ctx.prevAnomaly) {
            escalated = true;
            escalateReason = "직전 턴 교차 모순/회피 심층 돌파";
          } else if (costMode === "deep" && ctx.moduleId && DEEP_PSYCH_MODULES.has(ctx.moduleId)) {
            escalated = true;
            escalateReason = `심층 심리 모듈(${ctx.moduleId})`;
          }
          if (escalated) {
            model = neonId;
            routedTier = "neon";
            NeuralApp.Logger.log("INFO", "ROUTER", `[Auto-Neon 승격] ${primaryModel} → ${neonId} | 사유: ${escalateReason}`);
          }
        }
      }
    }

    const thinkingBudget = escalated
      ? Math.max(2048, resolveThinkingBudget(thinkingMode, true, false))
      : resolveThinkingBudget(thinkingMode, isDeepTask, isFastTask || taskType === "ingest_text");
    const maxOutputTokens = resolveMaxOutputTokens(taskType);

    return { model, thinkingMode, thinkingBudget, maxOutputTokens, escalated, escalateReason, routedTier };
  }

  function rankGeminiModel(id) {
    const s = String(id || "").toLowerCase();
    const verMatch = s.match(/gemini-(\d+(?:\.\d+)?)/);
    const ver = verMatch ? parseFloat(verMatch[1]) : 0;
    let tier = 0;
    if (s.includes("neon") || s.includes("ultra") || s.includes("deep-think")) tier += 60;
    else if (s.includes("hydrogen")) tier += 55;
    else if (s.includes("pro")) tier += 42;
    else if (s.includes("thinking") || s.includes("exp")) tier += 32;
    else if (s.includes("flash") && !s.includes("lite") && !s.includes("8b")) tier += 22;
    else if (s.includes("lite")) tier += 12;

    if (s.includes("latest") || s.includes("preview")) tier += 4;
    if (s.includes("deprecated") || s.includes("vision") || s.includes("001")) tier -= 15;
    return ver * 100 + tier;
  }

  function rankOpenAICompatModel(id) {
    const s = String(id || "").toLowerCase();
    let score = 0;
    if (/gemini-4|claude-.*4\.5|claude-.*5|gpt-5|gpt-6|o4|grok-4/.test(s)) score += 200;
    else if (/gemini-3|claude-.*4|o3|gpt-4\.5|deepseek-r2/.test(s)) score += 140;
    else if (/claude-3\.7|claude-3\.5|gpt-4o|o1|deepseek-r1/.test(s)) score += 90;

    if (/neon|hydrogen|ultra|opus|pro|thinking|reasoning/.test(s)) score += 25;
    else if (/sonnet|flash|mini|haiku/.test(s)) score += 12;
    if (/preview|latest/.test(s)) score += 3;
    return score;
  }

  async function discoverLatestModels({ provider, apiKey, baseUrl }) {
    const key = (apiKey || "").trim();
    if (!key) throw new Error("먼저 API 키를 입력하세요.");

    let models = [];
    if (provider === "gemini") {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=100`;
      const res = await fetch(url);
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`Gemini 모델 목록 조회 실패 (${res.status}): ${txt.slice(0, 180)}`);
      }
      const data = await res.json();
      const rawList = data.models || [];
      models = rawList
        .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
        .map((m) => {
          const cleanId = (m.name || "").replace(/^models\//, "");
          return {
            id: cleanId,
            label: `${cleanId}${m.displayName ? " — " + m.displayName : ""}`
          };
        })
        .filter((m) => !/(embedding|aqa|imagen|veo|lyria|tts|audio-only|robotics)/i.test(m.id))
        .sort((a, b) => rankGeminiModel(b.id) - rankGeminiModel(a.id));
    } else {
      const cleanBase = (baseUrl || "").trim().replace(/\/+$/, "");
      if (!cleanBase) throw new Error("OpenAI 호환 API Base URL을 입력하세요.");
      const res = await fetch(`${cleanBase}/models`, {
        headers: { Authorization: `Bearer ${key}` }
      });
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(`모델 목록 조회 실패 (${res.status}): ${txt.slice(0, 180)}`);
      }
      const data = await res.json();
      const rawList = data.data || [];
      models = rawList
        .map((m) => ({ id: m.id, label: m.name ? `${m.id} — ${m.name}` : m.id }))
        .filter((m) => !/(embed|whisper|tts|dall-e|moderation|audio)/i.test(m.id))
        .sort((a, b) => rankOpenAICompatModel(b.id) - rankOpenAICompatModel(a.id))
        .slice(0, 150);
    }

    if (!models.length) {
      throw new Error("사용 가능한 텍스트 생성 모델이 반환되지 않았습니다.");
    }

    // Default Primary prefers gemini-4-hydrogen (Neon reserved for auto-escalation)
    const primaryPick =
      models.find((m) => /gemini-4-hydrogen/i.test(m.id)) || models[0];
    const fastPick =
      models.find((m) => /gemini-3\.5-flash-lite/i.test(m.id)) ||
      models.find((m) => /flash-lite|flash|mini|haiku/i.test(m.id)) ||
      null;
    const hasNeon = models.some((m) => /gemini-4-neon/i.test(m.id));

    NeuralApp.Logger.log(
      "INFO",
      "API",
      `모델 자동 조회 완료 (${provider}): ${models.length}개 · Primary=${primaryPick.id} · Fast=${fastPick ? fastPick.id : "(Primary 공유)"} · Neon=${hasNeon ? "감지됨" : "없음"}`
    );

    return {
      models,
      recommendedPrimary: primaryPick.id,
      recommendedFast: fastPick ? fastPick.id : "",
      hasNeon
    };
  }

  // =========================================================================
  // 2. SAFE JSON EXTRACTION & TOKEN ESTIMATION
  // =========================================================================
  function extractJsonSafely(rawText) {
    const cleaned = String(rawText || "")
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      if (start !== -1 && end > start) {
        return JSON.parse(cleaned.slice(start, end + 1));
      }
      throw new Error("모델 응답에서 유효한 JSON 객체를 파싱하지 못했습니다.");
    }
  }

  function estimateCharTokens(systemText, contents) {
    let chars = String(systemText || "").length;
    if (Array.isArray(contents)) {
      for (const turn of contents) {
        for (const p of turn.parts || []) {
          if (p.text) chars += p.text.length;
          if (p.inlineData) {
            chars += String(p.inlineData.mimeType || "").startsWith("audio/") ? 1800 : 600;
          }
        }
      }
    }
    return Math.round(chars * 0.75);
  }

  // =========================================================================
  // 3. UNIFIED FRONTIER LLM CALLER (ECO ROUTER + THINKING CAP + CACHE TRACKING)
  // =========================================================================
  async function callFrontierLLM({ cfg, role = "primary", systemText, contents, expectJson = true, routeContext = null, signal = null }) {
    const apiKey = (cfg.apiKey || "").trim();
    if (!apiKey) throw new Error("API 키가 설정되지 않았습니다.");

    const routed = resolveRoutedModel(cfg, role, routeContext);
    const model = routed.model;
    const thinkingBudget = routed.thinkingBudget;
    const taskType = (routeContext && routeContext.taskType) || (role === "fast" ? "compress" : "interview");
    const fallbackInTokens = estimateCharTokens(systemText, contents);
    let maxOutputTokens = routed.maxOutputTokens;
    if (taskType === "interview") {
      const baseOut = Math.min(4096, Math.max(maxOutputTokens, 2048 + Math.floor(fallbackInTokens * 0.5)));
      maxOutputTokens = thinkingBudget + baseOut;
    }
    lastCallMeta = { ...routed, maxOutputTokens };

    if (!model) {
      throw new Error("사용할 모델이 선택되지 않았습니다. [설정]에서 '최신 모델 자동 조회'를 실행하거나 모델 ID를 입력하세요.");
    }

    // A. OpenAI-Compatible / OpenRouter Provider
    if (cfg.provider === "openai_compat") {
      const baseUrl = (cfg.baseUrl || "https://openrouter.ai/api/v1").trim().replace(/\/+$/, "");
      const messages = [{ role: "system", content: systemText }];

      for (const turn of contents) {
        const mRole = turn.role === "model" ? "assistant" : "user";
        const parts = turn.parts || [];
        const hasMedia = parts.some((p) => p.inlineData);
        if (!hasMedia) {
          messages.push({ role: mRole, content: parts.map((p) => p.text || "").join("\n") });
        } else {
          const contentArr = [];
          for (const p of parts) {
            if (p.text) contentArr.push({ type: "text", text: p.text });
            if (p.inlineData) {
              if (String(p.inlineData.mimeType || "").startsWith("audio/")) {
                throw new Error("음성 파일 멀티모달 직접 청취는 Google Gemini API 공급자에서만 지원됩니다.");
              }
              contentArr.push({
                type: "image_url",
                image_url: { url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` }
              });
            }
          }
          messages.push({ role: mRole, content: contentArr });
        }
      }

      const doCompatCall = async (useJsonFmt, useReasoning) => {
        const payload = { model, messages, temperature: 0.55, max_tokens: maxOutputTokens };
        if (useJsonFmt) payload.response_format = { type: "json_object" };
        if (useReasoning && thinkingBudget > 0) {
          payload.reasoning_effort = thinkingBudget >= 4096 ? "high" : thinkingBudget >= 1500 ? "medium" : "low";
        }
        return fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            "X-Title": "NEURAL ARCHIVE v" + (NeuralApp.APP_VERSION || "6.2.2")
          },
          body: JSON.stringify(payload),
          ...(signal ? { signal } : {})
        });
      };

      let res = await doCompatCall(expectJson, true);
      if (!res.ok && res.status === 400) {
        NeuralApp.Logger.log("WARN", "API", `${model} 400 응답 → reasoning_effort 제거 후 자동 폴백 재시도`);
        res = await doCompatCall(expectJson, false);
        if (!res.ok && res.status === 400 && expectJson) {
          res = await doCompatCall(false, false);
        }
      }
      if (!res.ok) {
        const errText = (await res.text()).slice(0, 260);
        NeuralApp.Logger.log("ERROR", "API", `OpenAI 호환 오류 (${res.status}): ${errText}`);
        throw new Error(`API 오류 (${res.status}): ${errText}`);
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || "";
      if (!text) throw new Error("API가 빈 응답을 반환했습니다.");

      const inTok = data?.usage?.prompt_tokens || fallbackInTokens;
      const outTok = data?.usage?.completion_tokens || Math.round(text.length * 0.75);
      const cachedTok = data?.usage?.prompt_tokens_details?.cached_tokens || 0;
      NeuralApp.Usage.record(model, inTok, outTok, cachedTok, 0);
      NeuralApp.Logger.log("INFO", "API", `${model} (${routed.routedTier}) 성공 · in=${inTok}(cache=${cachedTok}), out=${outTok}`);

      return expectJson ? extractJsonSafely(text) : text;
    }

    // B. Native Google Gemini API (Text + Image + Audio inlineData + Implicit Caching + Thinking Cap)
    const hasAudioInput = (contents || []).some((turn) =>
      (turn.parts || []).some((p) => p.inlineData && String(p.inlineData.mimeType || "").startsWith("audio/"))
    );
    let activeModel = model;
    const makeUrl = (m) =>
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const buildBody = (withThinking, withJsonMime) => {
      const genCfg = {
        temperature: 0.55,
        maxOutputTokens,
        ...(withJsonMime ? { responseMimeType: "application/json" } : {})
      };
      if (withThinking) {
        genCfg.thinkingConfig = { thinkingBudget };
      }
      return {
        systemInstruction: { parts: [{ text: systemText }] },
        contents,
        generationConfig: genCfg
      };
    };
    const postGemini = (m, bodyObj) =>
      fetch(makeUrl(m), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyObj),
        ...(signal ? { signal } : {})
      });

    let res = await postGemini(activeModel, buildBody(true, expectJson));

    if (!res.ok && res.status === 400) {
      NeuralApp.Logger.log("WARN", "API", `${activeModel} 400 응답 → thinkingConfig 제거 후 자동 폴백 재시도`);
      res = await postGemini(activeModel, buildBody(false, expectJson));
      if (!res.ok && res.status === 400 && hasAudioInput && routed.routedTier === "eco-fast") {
        const primaryFallback = getEffectiveModel(cfg, "primary");
        if (primaryFallback && primaryFallback !== activeModel) {
          NeuralApp.Logger.log("WARN", "API", `${activeModel} 오디오 입력 미지원 → Primary(${primaryFallback})로 자동 폴백`);
          activeModel = primaryFallback;
          lastCallMeta.model = activeModel;
          res = await postGemini(activeModel, buildBody(true, expectJson));
          if (!res.ok && res.status === 400) {
            res = await postGemini(activeModel, buildBody(false, expectJson));
          }
        }
      }
      if (!res.ok && res.status === 400 && expectJson) {
        res = await postGemini(activeModel, buildBody(false, false));
      }
    }

    if (!res.ok) {
      const errText = (await res.text()).slice(0, 260);
      NeuralApp.Logger.log("ERROR", "API", `Gemini API 오류 (${res.status}): ${errText}`);
      throw new Error(`Gemini API 오류 (${res.status}): ${errText}`);
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text =
      parts.filter((p) => !p.thought).map((p) => p.text || "").join("") ||
      parts.map((p) => p.text || "").join("");
    if (!text) {
      const finishReason = data?.candidates?.[0]?.finishReason || "UNKNOWN";
      const blockReason = data?.promptFeedback?.blockReason || "NONE";
      throw new Error(`API가 빈 응답을 반환했습니다. (finishReason=${finishReason}, blockReason=${blockReason})`);
    }

    const usageMeta = data?.usageMetadata || {};
    const inTok = usageMeta.promptTokenCount || fallbackInTokens;
    const cachedTok = usageMeta.cachedContentTokenCount || 0;
    const outTok = usageMeta.candidatesTokenCount || Math.round(text.length * 0.75);
    const thoughtTok = usageMeta.thoughtsTokenCount || 0;
    NeuralApp.Usage.record(activeModel, inTok, outTok, cachedTok, thoughtTok);
    NeuralApp.Logger.log(
      "INFO",
      "API",
      `${routed.escalated ? "[Auto-Neon] " : ""}${activeModel} (${routed.routedTier}, think≤${thinkingBudget}) · in=${inTok}(cache=${cachedTok}), out=${outTok}+th=${thoughtTok}`
    );

    return expectJson ? extractJsonSafely(text) : text;
  }

  // =========================================================================
  // 4. SLIDING CONTEXT COMPRESSION (0-TOKEN LOCAL IN ECO/BALANCED, FAST LLM ON MANUAL)
  // =========================================================================
  function buildZeroTokenLocalDigest(olderChunk, sessionNum) {
    const snippets = [];
    for (const turn of olderChunk) {
      const txt = (turn.parts || [])
        .map((p) => (p.text || "").replace(/\[STATE\][\s\S]*?\[\/STATE\]/g, "").trim())
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (!txt) continue;
      const prefix = turn.role === "user" ? "U:" : "Q:";
      snippets.push(prefix + (txt.length > 70 ? txt.slice(0, 70) + "…" : txt));
    }
    return `[0토큰 로컬압축 #${sessionNum}] ${snippets.slice(-6).join(" | ")}`;
  }

  async function compressOldContextInBackground(mod, st, manualFull) {
    const cfg = NeuralApp.Storage.loadSettings();
    const hasApi = Boolean(cfg.apiKey.trim() && getEffectiveModel(cfg, "primary"));
    if (!Array.isArray(st.active_history) || st.active_history.length === 0) return false;

    const keepTailCount = manualFull ? 0 : Math.min(4, Math.floor(st.active_history.length / 2));
    const cutCount = st.active_history.length - keepTailCount;
    if (cutCount <= 0) return false;

    const olderChunk = st.active_history.slice(0, cutCount);
    const recentTail = st.active_history.slice(cutCount);

    // Auto sliding compression uses 0-token local extractive digest in eco/balanced mode (saves 1 full API call every 3 turns!)
    const useLlmCompress = hasApi && (manualFull || cfg.costMode === "deep");
    let summaryText = buildZeroTokenLocalDigest(olderChunk, st.sessionNumber);

    if (useLlmCompress) {
      try {
        const compRes = await callFrontierLLM({
          cfg,
          role: "fast",
          systemText: NeuralApp.Prompts.buildSessionCompressionPrompt(),
          contents: olderChunk,
          expectJson: true,
          routeContext: { taskType: "compress" }
        });
        if (compRes && compRes.summary) {
          summaryText = `[AI압축 #${st.sessionNumber}] ${compRes.summary}`;
        }
        if (compRes && Array.isArray(compRes.next_blind_spots) && compRes.next_blind_spots.length && st.blind_spots.length > 0) {
          st.blind_spots = compRes.next_blind_spots.slice(0, 8);
        }
      } catch (e) {
        NeuralApp.Logger.log("WARN", "COMPRESS", `Fast 모델 압축 폴백 → 0토큰 로컬 요약 사용: ${e.message}`);
      }
    }

    st.session_summaries.push(summaryText);
    st.active_history = recentTail;
    st.sessionNumber += 1;
    st.ui_messages.push({
      role: "divider",
      text: useLlmCompress
        ? `🗜️ AI 맥락 압축 완료 (앞부분 ${cutCount}개 발화 요약 이관 · 대화 중단 없음)`
        : `🗜️ 0토큰 로컬 자동 압축 완료 (API 호출 0회 · 앞부분 ${cutCount}개 발화 이관 · 화면 채팅은 100% 보존)`
    });

    await NeuralApp.Storage.saveModule(st);
    NeuralApp.Logger.log("INFO", "COMPRESS", `${mod.id} 앞부분 ${cutCount}개 발화 ${useLlmCompress ? "AI" : "0토큰 로컬"} 압축 완료`);
    return true;
  }

  // =========================================================================
  // 5. GEMINI NATIVE TTS (SPEECH GENERATION + SAFE PCM-TO-WAV DECODER)
  // =========================================================================
  function cleanTextForSpeech(raw) {
    return String(raw || "")
      .replace(/\[\[([^\]]+)\]\]/g, "$1")
      .replace(/[*_`#>~]+/g, " ")
      .replace(/\[[^\]]+\]\([^)]+\)/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 1500);
  }

  function base64ToUint8Array(b64) {
    const bin = root.atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function isRiffWav(bytes) {
    return (
      bytes &&
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x41 &&
      bytes[10] === 0x56 &&
      bytes[11] === 0x45
    );
  }

  function pcm16ToWavBlob(pcmBytes, sampleRate) {
    const rate = sampleRate || 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const blockAlign = (numChannels * bitsPerSample) >> 3;
    const byteRate = rate * blockAlign;
    const dataSize = pcmBytes.byteLength;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeStr = (off, s) => {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, rate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    writeStr(36, "data");
    view.setUint32(40, dataSize, true);
    new Uint8Array(buffer, 44).set(pcmBytes);
    return new Blob([buffer], { type: "audio/wav" });
  }

  async function synthesizeGeminiSpeech({ cfg, text, signal }) {
    const apiKey = (cfg && cfg.apiKey ? cfg.apiKey : "").trim();
    if (!apiKey || cfg.provider !== "gemini") {
      throw new Error("Gemini API 키가 필요합니다.");
    }
    const spoken = cleanTextForSpeech(text);
    if (!spoken) throw new Error("읽을 텍스트가 비어 있습니다.");

    const voiceName = (cfg && cfg.voiceName) || "Kore";
    const preferred = (cfg && cfg.voiceTtsModel) || "gemini-2.5-flash-preview-tts";
    const candidates = Array.from(
      new Set([preferred, "gemini-2.5-flash-preview-tts", "gemini-3.1-flash-tts-preview"].filter((m) => m && m !== "browser"))
    );

    let lastErr = null;
    for (const ttsModel of candidates) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(ttsModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const body = {
        contents: [{ parts: [{ text: spoken }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName }
            }
          }
        }
      };

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal
      });

      if (!res.ok) {
        const errText = (await res.text()).slice(0, 220);
        lastErr = new Error(`Gemini TTS 오류 (${res.status}): ${errText}`);
        if (res.status === 404 || res.status === 400) {
          NeuralApp.Logger.log("WARN", "TTS", `${ttsModel} 실패 (${res.status}) → 폴백 TTS 모델 시도`);
          continue;
        }
        throw lastErr;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const audioPart = parts.find((p) => p.inlineData && p.inlineData.data);
      if (!audioPart) {
        const finishReason = data?.candidates?.[0]?.finishReason || "UNKNOWN";
        lastErr = new Error(`TTS 오디오 데이터가 비어 있습니다. (${finishReason})`);
        continue;
      }

      const rawMime = String(audioPart.inlineData.mimeType || "audio/L16;codec=pcm;rate=24000");
      const bytes = base64ToUint8Array(audioPart.inlineData.data);
      let blob;
      if (isRiffWav(bytes)) {
        blob = new Blob([bytes], { type: "audio/wav" });
      } else if (/audio\/(l16|pcm)/i.test(rawMime)) {
        const rateMatch = rawMime.match(/rate=(\d+)/i);
        const rate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
        blob = pcm16ToWavBlob(bytes, rate);
      } else {
        blob = new Blob([bytes], { type: rawMime || "audio/wav" });
      }

      const usageMeta = data?.usageMetadata || {};
      const inTok = usageMeta.promptTokenCount || Math.max(10, Math.round(spoken.length * 0.8));
      const outTok = usageMeta.candidatesTokenCount || Math.max(32, Math.round((bytes.byteLength / 48000) * 32));
      NeuralApp.Usage.record(ttsModel, inTok, outTok, 0, 0);
      NeuralApp.Logger.log("INFO", "TTS", `${ttsModel} (${voiceName}) 합성 완료 · ${Math.round(bytes.byteLength / 1024)}KB`);

      return { blob, mimeType: blob.type, model: ttsModel };
    }

    throw lastErr || new Error("Gemini TTS 합성에 실패했습니다.");
  }

  // Export to global namespace
  NeuralApp.LLM = {
    DEEP_PSYCH_MODULES,
    getLastCallMeta: () => ({ ...lastCallMeta }),
    getEffectiveModel,
    findNeonModelInAccount,
    resolveRoutedModel,
    rankGeminiModel,
    discoverLatestModels,
    extractJsonSafely,
    callFrontierLLM,
    compressOldContextInBackground,
    cleanTextForSpeech,
    synthesizeGeminiSpeech
  };
})(window);
