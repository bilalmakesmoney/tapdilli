import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { filterAndSortProducts, type SortOption } from '../utils/commerce';

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, categories, loading } = useStore();

  const initialCategory = searchParams.get('category') || 'all';
  const initialQuery = searchParams.get('q') || '';
  const initialFilter =
    (searchParams.get('filter') as 'all' | 'bestsellers' | 'new-arrivals' | 'trending') || 'all';

  const [search, setSearch] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [filterTag, setFilterTag] = useState<'all' | 'bestsellers' | 'new-arrivals' | 'trending'>(
    initialFilter,
  );
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  useEffect(() => {
    setCategory(searchParams.get('category') || 'all');
    setSearch(searchParams.get('q') || '');
    const f = searchParams.get('filter');
    if (f === 'bestsellers' || f === 'new-arrivals' || f === 'trending') {
      setFilterTag(f);
    }
  }, [searchParams]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        search,
        category,
        filterTag,
        sortBy,
      }),
    [products, search, category, filterTag, sortBy],
  );

  const clearFilters = () => {
    setSearch('');
    setCategory('all');
    setFilterTag('all');
    setSortBy('featured');
    setSearchParams({});
  };

  const hasActiveFilters = Boolean(search || category !== 'all' || filterTag !== 'all');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Page Header */}
      <div className="border-b border-[#670626]/15 pb-6 sm:pb-8">
        <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
          Catalog · DMRC & NCMC Compatible
        </p>
        <div className="mt-2 flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#670626]">
            Metro Card Skins
          </h1>
          <p className="text-sm text-[#4E0A20] max-w-md">
            Precision die-cut 0.18mm matte vinyl wraps—every ₹99 pack includes 2 skins (1 Front + 1 Back).
          </p>
        </div>
      </div>

      {/* Search, Category & Filter Controls */}
      <div className="py-5 sm:py-6 space-y-4 border-b border-[#670626]/15">
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <div className="relative flex-1 md:max-w-md">
            <Search
              className="w-4 h-4 text-[#7A1F3C] absolute left-4 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search skins by design or series..."
              aria-label="Search metro card skins"
              className="w-full bg-[#FFF5F7] border border-[#670626]/20 rounded-full pl-11 pr-4 py-2.5 text-sm text-[#670626] placeholder:text-[#7A1F3C]/70 focus:outline-none focus:border-[#670626]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-[#7A1F3C] flex-1 sm:flex-initial">
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <label htmlFor="sort-select" className="sr-only">
                Sort products
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="w-full sm:w-auto bg-[#FFF5F7] border border-[#670626]/20 rounded-full px-4 py-2 text-xs font-medium text-[#670626] focus:outline-none focus:border-[#670626]"
              >
                <option value="featured">Sort: Featured</option>
                <option value="popularity">Sort: Popularity</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="newest">Sort: Newest</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full text-xs text-[#670626] bg-[#FFF5F7] border border-[#670626]/25 hover:border-[#670626] cursor-pointer font-medium"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Category & Tag Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 lg:gap-4">
          <div
            className="flex sm:flex-wrap items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Category filter"
          >
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === 'all'
                  ? 'bg-[#670626] text-[#FFF5F7]'
                  : 'bg-[#FFF5F7] border border-[#670626]/20 text-[#670626] hover:border-[#670626]'
              }`}
            >
              All Series
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.slug)}
                className={`px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  category === cat.slug
                    ? 'bg-[#670626] text-[#FFF5F7]'
                    : 'bg-[#FFF5F7] border border-[#670626]/20 text-[#670626] hover:border-[#670626]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div
            className="flex sm:flex-wrap items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Collection filter"
          >
            {[
              { id: 'all', label: 'All Drops' },
              { id: 'bestsellers', label: 'Bestsellers' },
              { id: 'new-arrivals', label: 'New Arrivals' },
              { id: 'trending', label: 'Trending' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setFilterTag(
                    tab.id as 'all' | 'bestsellers' | 'new-arrivals' | 'trending',
                  )
                }
                className={`px-3.5 py-2 sm:py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filterTag === tab.id
                    ? 'bg-[#670626] text-[#FFBDC5]'
                    : 'bg-[#FFDDE2]/60 border border-[#670626]/20 text-[#670626] hover:border-[#670626]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="py-4 text-xs text-[#4E0A20] font-mono-tabular font-medium">
        Showing {filteredProducts.length} {filteredProducts.length === 1 ? 'skin' : 'skins'}
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="aspect-[4/3] rounded-2xl bg-[#FFF5F7]/70 animate-pulse border border-[#670626]/15" />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-12 text-center">
          <p className="font-display text-lg font-semibold text-[#670626]">
            No matching skins found
          </p>
          <p className="text-sm text-[#4E0A20] mt-1">
            Try clearing your search or switching to another series.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-5 px-6 py-2.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
