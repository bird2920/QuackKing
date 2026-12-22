import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getAnonymousHostId,
  getTrafficAttribution,
  trackGameCompleted,
  trackPlayerJoined,
  trackStartPlaying,
} from "../src/helpers/analytics";

describe("analytics", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.gtag = vi.fn();
    window.history.replaceState({}, "", "/?utm_source=reddit&utm_medium=social&utm_campaign=launch#/game");
  });

  it("creates and reuses a stable anonymous host id", () => {
    const first = getAnonymousHostId();
    const second = getAnonymousHostId();

    expect(first).toMatch(/^host_/);
    expect(second).toBe(first);
  });

  it("captures and persists first-touch traffic attribution", () => {
    expect(getTrafficAttribution()).toEqual({
      traffic_source: "reddit",
      traffic_medium: "social",
      traffic_campaign: "launch",
    });

    window.history.replaceState({}, "", "/#/game");
    expect(getTrafficAttribution().traffic_source).toBe("reddit");
  });

  it("emits start_playing with attribution and the anonymous host id", () => {
    trackStartPlaying();

    expect(window.gtag).toHaveBeenCalledWith(
      "event",
      "start_playing",
      expect.objectContaining({
        traffic_source: "reddit",
        traffic_medium: "social",
        traffic_campaign: "launch",
        anonymous_host_id: expect.stringMatching(/^host_/),
      })
    );
  });

  it("attributes player joins to the host that created the game", () => {
    trackPlayerJoined({ gameCode: "abcd", hostId: "host_original" });

    expect(window.gtag).toHaveBeenCalledWith(
      "event",
      "player_joined",
      expect.objectContaining({
        game_session_id: "ABCD",
        anonymous_host_id: "host_original",
      })
    );
  });

  it("emits a completed game with useful funnel totals", () => {
    trackGameCompleted({
      gameCode: "wxyz",
      hostId: "host_original",
      playerCount: 4,
      questionCount: 10,
    });

    expect(window.gtag).toHaveBeenCalledWith(
      "event",
      "game_completed",
      expect.objectContaining({
        game_session_id: "WXYZ",
        anonymous_host_id: "host_original",
        player_count: 4,
        question_count: 10,
      })
    );
  });
});
