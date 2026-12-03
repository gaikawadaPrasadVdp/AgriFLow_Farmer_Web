'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/layout';
import { Card, Badge, Input, Select, Button, Alert, CardSkeleton, PaginationBar } from '@/components/ui';
import { publicService } from '@/services';
import { SeedPublic } from '@/types';
import { formatCurrency } from '@/lib/utils';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import { Package, Search, RefreshCw, CheckCircle2, ShoppingCart } from 'lucide-react';

export default function SeedsCatalogPage() {
  const [seeds, setSeeds] = useState<SeedPublic[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const showSkeleton = useDelayedLoading(loading && seeds.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState<string>('');
  const [filterActive, setFilterActive] = useState<string>('all');
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(9);

  const fetchSeeds = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await publicService.getSeeds();
      if (res.data) {
        setSeeds(res.data);
      }
    } catch (err) {
      setError('Unable to fetch seed catalog from backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSeeds();
  }, []);

  const filteredSeeds = useMemo(() => {
    return seeds.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        (s.variety || '').toLowerCase().includes(search.toLowerCase()) ||
        (s.description && s.description.toLowerCase().includes(search.toLowerCase()));
      const matchesStock = filterActive === 'all' ? true : filterActive === 'instock' ? Number(s.stock_kg) > 0 : true;
      return matchesSearch && matchesStock;
    });
  }, [seeds, search, filterActive]);

  const totalPages = Math.max(1, Math.ceil(filteredSeeds.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedSeeds = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredSeeds.slice(start, start + pageSize);
  }, [filteredSeeds, safePage, pageSize]);

  return (
    <div className="flex flex-col min-h-screen">
      <PublicNavbar />

      {/* Hero Header */}
      <section className="bg-forest text-white py-14 border-b border-canopy/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amberwarm/15 border border-amberwarm/30 text-amberwarm text-xs font-semibold">
            <Package className="w-3.5 h-3.5" />
            <span>Sri Siva Sai Seeds Certified Catalog</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
            Certified High-Yield Hybrid Seeds
          </h1>
          <p className="text-meadow/80 text-sm sm:text-base max-w-2xl">
            Genetically pure, laboratory-tested hybrid seeds for cotton, maize, paddy, pulses, and oilseeds with guaranteed germination rates.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 py-10 bg-canvas">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {error && <Alert variant="error">{error}</Alert>}

          {/* Search Toolbar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-botanical-line shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="w-full md:w-80">
              <Input
                placeholder="Search seed name or variety..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                leftIcon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="w-full md:w-auto flex items-center gap-3">
              <div className="w-40">
                <Select
                  value={filterActive}
                  onChange={(e) => { setFilterActive(e.target.value); setPage(1); }}
                >
                  <option value="all">All Seeds</option>
                  <option value="instock">In Stock Only</option>
                </Select>
              </div>

              <Button
                variant="outline"
                size="md"
                onClick={fetchSeeds}
                isLoading={loading}
                leftIcon={<RefreshCw className="w-4 h-4" />}
              >
                Refresh
              </Button>
            </div>
          </div>

          {/* Seed Grid */}
          {showSkeleton ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <CardSkeleton key={i} />
              ))}
            </div>
          ) : filteredSeeds.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-botanical-line space-y-3">
              <Package className="w-12 h-12 text-botanical-faint mx-auto" />
              <h3 className="text-lg font-bold text-forest">No Seeds Found</h3>
              <p className="text-sm text-botanical-muted">
                Try searching for another seed name or clearing your search.
              </p>
              <Button variant="ghost" size="sm" onClick={() => setSearch('')}>
                Reset Search
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {pagedSeeds.map((seed) => {
                const inStock = Number(seed.stock_kg) > 0;
                return (
                  <Card key={seed.id} className="flex flex-col justify-between hover:border-canopy/50 transition-all">
                    <div className="space-y-4">
                      {/* Seed Header Badge */}
                      <div className="flex items-start justify-between">
                        <div className="w-12 h-12 rounded-2xl bg-meadow text-canopy-deep flex items-center justify-center font-bold">
                          <Package className="w-6 h-6" />
                        </div>
                        <Badge variant={inStock ? 'success' : 'neutral'} size="sm">
                          {inStock ? `In Stock: ${seed.stock_kg} kg` : 'Out of Stock'}
                        </Badge>
                      </div>

                      <div>
                        <h3 className="font-display text-xl font-bold text-forest">{seed.name}</h3>
                        <p className="text-xs font-semibold text-canopy uppercase tracking-wide mt-0.5">
                          Variety: {seed.variety}
                        </p>
                      </div>

                      <p className="text-sm text-botanical-muted line-clamp-3 leading-relaxed">
                        {seed.description ||
                          'Scientifically bred and conditioned for maximum germination rate, pest resistance, and abundant crop yield.'}
                      </p>

                      <div className="space-y-1.5 pt-2 text-xs text-botanical-muted">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-canopy shrink-0" />
                          <span>Purity Tested &amp; Germination Certified</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-canopy shrink-0" />
                          <span>Direct Warehouse Pickup or Delivery</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-6 mt-6 border-t border-botanical-line flex items-center justify-between">
                      <div>
                        <span className="text-[11px] uppercase font-bold text-botanical-faint block tracking-wider">
                          Subsidized Price
                        </span>
                        <span className="font-mono text-2xl font-bold tabular-nums text-forest">
                          {formatCurrency(seed.price_per_kg)}
                          <span className="text-xs font-sans font-medium text-botanical-muted">/kg</span>
                        </span>
                      </div>

                      <Link href="/login">
                        <Button variant="primary" size="md" leftIcon={<ShoppingCart className="w-4 h-4" />}>
                          Buy Seeds
                        </Button>
                      </Link>
                    </div>
                  </Card>
                );
              })}
              </div>
              <div className="bg-white rounded-2xl border border-botanical-line overflow-hidden shadow-xs">
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  total={filteredSeeds.length}
                  totalPages={totalPages}
                  onPageChange={setPage}
                  onPageSizeChange={(sz) => { setPageSize(sz); setPage(1); }}
                  pageSizeOptions={[9, 18, 36]}
                />
              </div>
            </div>
          )}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
