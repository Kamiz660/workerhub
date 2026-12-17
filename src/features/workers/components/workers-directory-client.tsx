"use client";

import { useState, useEffect, useMemo } from "react";
import { SearchBar } from "@/components/workers/search-bar";
import { WorkerGrid } from "@/components/workers/worker-grid";
import { getWorkers } from "@/services/workers";
import { getPendingSubmissions } from "@/lib/pending-submissions";
import { EVENTS, matchesLocationFilter } from "@/lib/constants";
import type { Worker } from "@/lib/types";

interface WorkersDirectoryClientProps {
  initialWorkers: Worker[];
  initialSearch?: string;
  initialCategory?: string;
}

export function WorkersDirectoryClient({
  initialWorkers,
  initialSearch = "",
  initialCategory = "all",
}: WorkersDirectoryClientProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [sortBy, setSortBy] = useState("rating");
  const [allWorkers, setAllWorkers] = useState<Worker[]>(initialWorkers);
  const [pendingWorkers, setPendingWorkers] = useState<Worker[]>([]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setPendingWorkers(getPendingSubmissions(new Set(allWorkers.map((w) => w.id))));
    });
    return () => {
      active = false;
    };
  }, [allWorkers]);

  // Listen for WORKER_ADDED to refresh locally
  useEffect(() => {
    const handler = async () => {
      setPendingWorkers(getPendingSubmissions(new Set(allWorkers.map((w) => w.id))));
      try {
        const data = await getWorkers();
        setAllWorkers(data);
      } catch (err) {
        console.error("Failed to refresh workers:", err);
      }
    };
    window.addEventListener(EVENTS.WORKER_ADDED, handler);
    return () => window.removeEventListener(EVENTS.WORKER_ADDED, handler);
  }, [allWorkers]);

  const filteredWorkers = useMemo(() => {
    const approvedIds = new Set(allWorkers.map((w) => w.id));
    const visiblePending = pendingWorkers.filter((w) => !approvedIds.has(w.id));
    let result = [...visiblePending, ...allWorkers];

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (w) =>
          w.name.toLowerCase().includes(query) ||
          w.profession.toLowerCase().includes(query) ||
          matchesLocationFilter(w.location, searchQuery) ||
          w.services.some((s) => s.toLowerCase().includes(query)) ||
          w.category.toLowerCase().includes(query)
      );
    }

    if (selectedCategory && selectedCategory !== "all") {
      result = result.filter((w) => w.category === selectedCategory);
    }

    switch (sortBy) {
      case "rating":
        result.sort((a, b) => b.rating - a.rating);
        break;
      case "experience":
        result.sort((a, b) => (b.experience ?? 0) - (a.experience ?? 0));
        break;
      case "price-low":
        result.sort((a, b) => (a.hourlyRate ?? Infinity) - (b.hourlyRate ?? Infinity));
        break;
      case "price-high":
        result.sort((a, b) => (b.hourlyRate ?? 0) - (a.hourlyRate ?? 0));
        break;
      case "reviews":
        result.sort((a, b) => b.reviewCount - a.reviewCount);
        break;
    }

    return result;
  }, [allWorkers, searchQuery, selectedCategory, sortBy]);

  return (
    <>
      <SearchBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        sortBy={sortBy}
        onSortChange={setSortBy}
        resultCount={filteredWorkers.length}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <WorkerGrid workers={filteredWorkers} />
      </div>
    </>
  );
}
