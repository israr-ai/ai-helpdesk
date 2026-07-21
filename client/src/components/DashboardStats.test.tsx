import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import axios from "axios";
import { renderWithQuery } from "@/test/renderWithQuery";
import { DashboardStats } from "./DashboardStats";

vi.mock("axios");
const mockedAxios = vi.mocked(axios, true);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("DashboardStats", () => {
  it("renders each stat once loaded", async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        totalTickets: 42,
        openTickets: 7,
        resolvedByAiCount: 30,
        resolvedByAiPercentage: 71.4286,
        averageResolutionTimeMs: 5 * 60 * 60 * 1000 + 30 * 60 * 1000,
      },
    });

    renderWithQuery(<DashboardStats />);

    expect(mockedAxios.get).toHaveBeenCalledWith("/api/tickets/stats");
    expect(await screen.findByText("42")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("30")).toBeInTheDocument();
    expect(screen.getByText("71.4%")).toBeInTheDocument();
    expect(screen.getByText("5h 30m")).toBeInTheDocument();
  });

  it("shows a dash when there's no resolution-time data yet", async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        totalTickets: 0,
        openTickets: 0,
        resolvedByAiCount: 0,
        resolvedByAiPercentage: 0,
        averageResolutionTimeMs: null,
      },
    });

    renderWithQuery(<DashboardStats />);

    expect(await screen.findByText("—")).toBeInTheDocument();
  });

  it("shows an error message when the stats request fails", async () => {
    mockedAxios.get.mockRejectedValue(new Error("network error"));

    renderWithQuery(<DashboardStats />);

    expect(await screen.findByText("Failed to load ticket stats.")).toBeInTheDocument();
  });
});
