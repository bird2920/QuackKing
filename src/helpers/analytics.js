const HOST_ID_STORAGE_KEY = "quackking:analyticsHostId";
const ATTRIBUTION_STORAGE_KEY = "quackking:firstTouchAttribution";

const isBrowser = () => typeof window !== "undefined";

const readLocalStorage = (key) => {
  if (!isBrowser()) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const writeLocalStorage = (key, value) => {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Analytics must never interrupt a game when storage is unavailable.
  }
};

const generateAnonymousHostId = () => {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `host_${globalThis.crypto.randomUUID()}`;
  }

  return `host_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
};

export const getAnonymousHostId = () => {
  const existing = readLocalStorage(HOST_ID_STORAGE_KEY);
  if (existing) return existing;

  const hostId = generateAnonymousHostId();
  writeLocalStorage(HOST_ID_STORAGE_KEY, hostId);
  return hostId;
};

const getCampaignParams = () => {
  if (!isBrowser()) return new URLSearchParams();

  const params = new URLSearchParams(window.location.search || "");
  const hashQueryIndex = window.location.hash?.indexOf("?") ?? -1;
  if (hashQueryIndex >= 0) {
    const hashParams = new URLSearchParams(window.location.hash.slice(hashQueryIndex + 1));
    hashParams.forEach((value, key) => {
      if (!params.has(key)) params.set(key, value);
    });
  }

  return params;
};

const getReferrerHostname = () => {
  if (typeof document === "undefined" || !document.referrer) return "";
  try {
    return new URL(document.referrer).hostname;
  } catch {
    return "";
  }
};

export const getTrafficAttribution = () => {
  const stored = readLocalStorage(ATTRIBUTION_STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      // Replace malformed attribution with a fresh first-touch record.
    }
  }

  const params = getCampaignParams();
  const referrer = getReferrerHostname();
  const attribution = {
    traffic_source: params.get("utm_source") || referrer || "direct",
    traffic_medium: params.get("utm_medium") || (referrer ? "referral" : "(none)"),
    traffic_campaign: params.get("utm_campaign") || "(not set)",
  };

  writeLocalStorage(ATTRIBUTION_STORAGE_KEY, JSON.stringify(attribution));
  return attribution;
};

const cleanParameters = (parameters) =>
  Object.fromEntries(
    Object.entries(parameters).filter(([, value]) => value !== undefined && value !== null && value !== "")
  );

export const trackAnalyticsEvent = (eventName, parameters = {}) => {
  if (!isBrowser() || !eventName || typeof window.gtag !== "function") return false;

  const payload = cleanParameters({
    ...getTrafficAttribution(),
    anonymous_host_id: getAnonymousHostId(),
    event_version: 1,
    ...parameters,
  });

  try {
    window.gtag("set", "user_properties", {
      anonymous_host_id: payload.anonymous_host_id,
    });
    window.gtag("event", eventName, payload);
    return true;
  } catch (error) {
    console.warn(`Analytics event failed: ${eventName}`, error);
    return false;
  }
};

const normalizeGameCode = (gameCode) => gameCode?.trim().toUpperCase() || undefined;

export const trackStartPlaying = () => trackAnalyticsEvent("start_playing");

export const trackGameCreated = ({ gameCode, hostId } = {}) =>
  trackAnalyticsEvent("game_created", {
    game_session_id: normalizeGameCode(gameCode),
    anonymous_host_id: hostId || getAnonymousHostId(),
  });

export const trackPlayerJoined = ({ gameCode, hostId } = {}) =>
  trackAnalyticsEvent("player_joined", {
    game_session_id: normalizeGameCode(gameCode),
    anonymous_host_id: hostId || "unknown",
  });

export const trackGameCompleted = ({ gameCode, hostId, playerCount, questionCount } = {}) =>
  trackAnalyticsEvent("game_completed", {
    game_session_id: normalizeGameCode(gameCode),
    anonymous_host_id: hostId || getAnonymousHostId(),
    player_count: playerCount,
    question_count: questionCount,
  });

