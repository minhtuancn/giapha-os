"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/utils/api/client";
import { FamilyEvent, Branch } from "@/types";
import FamilyEventsClient from "./FamilyEventsClient";

export default function FamilyEventsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<FamilyEvent[]>([]);
  const [branches, setBranches] = useState<Pick<Branch, "id" | "name">[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [eventsRes, branchesRes] = await Promise.all([
          apiClient.get("/api/v1/events?limit=1000&order_by=event_date&order_direction=desc"),
          apiClient.get("/api/v1/branches?limit=1000&order_by=name"),
        ]);

        if (eventsRes.error) {
          throw new Error(eventsRes.error.message || "Failed to fetch events");
        }
        if (branchesRes.error) {
          throw new Error(branchesRes.error.message || "Failed to fetch branches");
        }

        const eventsList = (eventsRes.data as any)?.events || [];
        const branchesList = (branchesRes.data as any)?.branches || [];

        setEvents(eventsList);
        setBranches(branchesList);
        
        // Fetch user role to determine admin status
        const settingsRes = await apiClient.get("/api/v1/settings");
        if (!settingsRes.error && settingsRes.data) {
          setIsAdmin((settingsRes.data as any)?.role === "admin");
        }
      } catch (err) {
        console.error("Error fetching family events:", err);
        setError((err as Error).message || "Failed to load family events");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="title">Sự kiện họ tộc</h1>
          <p className="text-stone-500 mt-1 text-sm">
            Lễ giỗ họ, đám cưới, họp họ và các sự kiện quan trọng của gia tộc
          </p>
        </div>
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
          <p className="text-sm text-stone-500 mt-3">Đang tải sự kiện...</p>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="title">Sự kiện họ tộc</h1>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-700">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-3 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
          >
            Thử lại
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-8">
        <h1 className="title">Sự kiện họ tộc</h1>
        <p className="text-stone-500 mt-1 text-sm">
          Lễ giỗ họ, đám cưới, họp họ và các sự kiện quan trọng của gia tộc
        </p>
      </div>
      <FamilyEventsClient
        initialEvents={events}
        branches={branches}
        isAdmin={isAdmin}
      />
    </main>
  );
}
