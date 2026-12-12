import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSnackbar } from 'notistack';
import { Link, useSearchParams } from 'react-router-dom';
import { clearErrors, deleteProduct, getAdminProducts } from '../../actions/productAction';
import Rating from '@mui/material/Rating';
import IconButton from '@mui/material/IconButton';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import axios from 'axios';
import { DELETE_PRODUCT_RESET } from '../../constants/productConstants';
import Actions from './Actions';
import MetaData from '../Layouts/MetaData';
import BackdropLoader from '../Layouts/BackdropLoader';
import { categories, subCategoriesByCategory } from '../../utils/constants';

const ProductTable = () => {

    const dispatch = useDispatch();
    const { enqueueSnackbar } = useSnackbar();

    const { products, error, loading: productsLoading, adminProductsCount } = useSelector((state) => state.products);
    const { adminFilteredProductsCount } = useSelector((state) => state.products);
    const { loading, isDeleted, error: deleteError } = useSelector((state) => state.product);

    const pageSizeOptions = useMemo(() => ([100, 500, 1000, 5000]), []);
    const [pageSize, setPageSize] = useState(500);
    const [page, setPage] = useState(0);

    // Read the first filter values from the URL, so dashboard chart taps can prefill them.
    const [searchParams, setSearchParams] = useSearchParams();
    const initialFilters = useMemo(() => ({
        keyword: searchParams.get('keyword') || '',
        category: searchParams.get('category') || '',
        subCategory: searchParams.get('subCategory') || '',
        priceMin: searchParams.get('priceMin') || '',
        priceMax: searchParams.get('priceMax') || '',
        stockMin: searchParams.get('stockMin') || '',
        stockMax: searchParams.get('stockMax') || '',
        stockStatus: ['in', 'out'].includes(searchParams.get('stockStatus')) ? searchParams.get('stockStatus') : '',
    }), []);

    const [keyword, setKeyword] = useState(initialFilters.keyword);
    const [category, setCategory] = useState(initialFilters.category);
    const [subCategory, setSubCategory] = useState(initialFilters.subCategory);
    const [priceMin, setPriceMin] = useState(initialFilters.priceMin);
    const [priceMax, setPriceMax] = useState(initialFilters.priceMax);
    const [stockMin, setStockMin] = useState(initialFilters.stockMin);
    const [stockMax, setStockMax] = useState(initialFilters.stockMax);
    const [stockStatus, setStockStatus] = useState(initialFilters.stockStatus);
    const [advancedOpen, setAdvancedOpen] = useState(Boolean(
        initialFilters.subCategory || initialFilters.priceMin || initialFilters.priceMax
        || initialFilters.stockMin || initialFilters.stockMax
    ));

    // Categories and sub-categories saved from the product form, so the filters list them too.
    const [extraCategories, setExtraCategories] = useState([]);
    const [extraSubCategories, setExtraSubCategories] = useState([]);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            try {
                const [catRes, subRes] = await Promise.all([
                    axios.get('/api/v1/categories'),
                    axios.get('/api/v1/subcategories'),
                ]);
                if (!mounted) return;
                const dbCategories = Array.isArray(catRes?.data?.categories) ? catRes.data.categories : [];
                const dbSubCategories = Array.isArray(subRes?.data?.subCategories) ? subRes.data.subCategories : [];
                const hardcodedSubs = Object.values(subCategoriesByCategory).flat();
                setExtraCategories(dbCategories.filter((c) => !categories.includes(c)));
                setExtraSubCategories(dbSubCategories.filter((s) => !hardcodedSubs.includes(s)));
            } catch (err) {
                console.warn('[ProductTable] Category load failed:', err?.message);
            }
        };

        load();
        return () => { mounted = false; };
    }, []);

    const categoryOptions = useMemo(
        () => Array.from(new Set([...categories, ...extraCategories])),
        [extraCategories]
    );

    // Keep the URL in step with the filters, so a reload or a shared link keeps them.
    useEffect(() => {
        const next = new URLSearchParams();
        const trimmedKeyword = keyword.trim();
        if (trimmedKeyword) next.set('keyword', trimmedKeyword);
        if (category) next.set('category', category);
        if (subCategory) next.set('subCategory', subCategory);
        if (String(priceMin) !== '') next.set('priceMin', String(priceMin));
        if (String(priceMax) !== '') next.set('priceMax', String(priceMax));
        if (String(stockMin) !== '') next.set('stockMin', String(stockMin));
        if (String(stockMax) !== '') next.set('stockMax', String(stockMax));
        if (stockStatus) next.set('stockStatus', stockStatus);
        setSearchParams(next, { replace: true });
    }, [keyword, category, subCategory, priceMin, priceMax, stockMin, stockMax, stockStatus, setSearchParams]);

    useEffect(() => {
        setPage(0);
    }, [keyword, category, subCategory, priceMin, priceMax, stockMin, stockMax, stockStatus]);

    useEffect(() => {
        if (error) {
            enqueueSnackbar(error, { variant: "error" });
            dispatch(clearErrors());
        }
        if (deleteError) {
            enqueueSnackbar(deleteError, { variant: "error" });
            dispatch(clearErrors());
        }
        if (isDeleted) {
            enqueueSnackbar("Product Deleted Successfully", { variant: "success" });
            dispatch({ type: DELETE_PRODUCT_RESET });
        }
        dispatch(
            getAdminProducts(page + 1, pageSize, {
                keyword,
                category,
                subCategory,
                priceMin,
                priceMax,
                stockMin,
                stockMax,
                stockStatus,
            })
        );
    }, [dispatch, error, deleteError, isDeleted, enqueueSnackbar, page, pageSize, keyword, category, subCategory, priceMin, priceMax, stockMin, stockMax, stockStatus]);

    const deleteProductHandler = (id) => {
        dispatch(deleteProduct(id));
    }

    const toggleDealHandler = async (id, dealOfDay) => {
        try {
            await axios.put(`/api/v1/admin/product/${id}/deal`, { dealOfDay: !dealOfDay }, {
                headers: { 'Content-Type': 'application/json' },
            });
            enqueueSnackbar(!dealOfDay ? 'Added to Deals of the Day' : 'Removed from Deals of the Day', { variant: 'success' });
            dispatch(
                getAdminProducts(page + 1, pageSize, {
                    keyword,
                    category,
                    subCategory,
                    priceMin,
                    priceMax,
                    stockMin,
                    stockMax,
                    stockStatus,
                })
            );
        } catch (e) {
            enqueueSnackbar(e?.response?.data?.message || e.message || 'Failed to update deal', { variant: 'error' });
        }
    };

    // Sub category list follows the chosen category, plus the custom ones.
    const subCategoryOptions = useMemo(
        () => Array.from(new Set([
            ...(category ? (subCategoriesByCategory[category] || []) : []),
            ...extraSubCategories,
        ])),
        [category, extraSubCategories]
    );

    const handleCategoryChange = (value) => {
        setCategory(value);
        const allowed = [...(subCategoriesByCategory[value] || []), ...extraSubCategories];
        if (subCategory && !allowed.includes(subCategory)) setSubCategory('');
    };

    const activeFilters = [];
    if (keyword.trim()) activeFilters.push({ key: 'keyword', label: `Search: ${keyword.trim()}` });
    if (category) activeFilters.push({ key: 'category', label: `Category: ${category}` });
    if (subCategory) activeFilters.push({ key: 'subCategory', label: `Sub category: ${subCategory}` });
    if (stockStatus) activeFilters.push({ key: 'stockStatus', label: stockStatus === 'out' ? 'Out of stock' : 'In stock' });
    if (String(priceMin) !== '' || String(priceMax) !== '') {
        activeFilters.push({ key: 'price', label: `Price: ${priceMin || '0'} to ${priceMax || 'any'}` });
    }
    if (String(stockMin) !== '' || String(stockMax) !== '') {
        activeFilters.push({ key: 'stock', label: `Stock qty: ${stockMin || '0'} to ${stockMax || 'any'}` });
    }

    const clearFilter = (key) => {
        if (key === 'keyword') setKeyword('');
        if (key === 'category') { setCategory(''); setSubCategory(''); }
        if (key === 'subCategory') setSubCategory('');
        if (key === 'stockStatus') setStockStatus('');
        if (key === 'price') { setPriceMin(''); setPriceMax(''); }
        if (key === 'stock') { setStockMin(''); setStockMax(''); }
    };

    const clearAllFilters = () => {
        setKeyword('');
        setCategory('');
        setSubCategory('');
        setStockStatus('');
        setPriceMin('');
        setPriceMax('');
        setStockMin('');
        setStockMax('');
    };

    const rows = [];
    products && products.forEach((item) => {
        rows.push({
            id: item._id,
            itemCode: item.itemCode || '',
            name: item.name,
            image: item.images?.[0]?.url,
            category: item.category,
            stock: item.stock,
            price: item.price,
            cprice: item.cuttedPrice,
            rating: item.ratings,
            dealOfDay: item.dealOfDay,
        });
    });

    const totalCount = Number.isFinite(adminProductsCount) ? adminProductsCount : rows.length;
    const filteredCount = Number.isFinite(adminFilteredProductsCount) ? adminFilteredProductsCount : totalCount;
    const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(filteredCount / pageSize)) : 1;
    const safePage = Math.min(Math.max(0, page), Math.max(0, totalPages - 1));
    const from = filteredCount === 0 ? 0 : safePage * pageSize + 1;
    const to = filteredCount === 0 ? 0 : Math.min((safePage + 1) * pageSize, filteredCount);

    return (
        <>
            <MetaData title="Admin Products | Flipkart" />

            {(loading || productsLoading) && <BackdropLoader />}

            <div className="flex justify-between items-center">
                <h1 className="text-lg font-medium uppercase">products</h1>
                <Link to="/admin/new_product" className="py-2 px-4 rounded shadow font-medium text-white bg-primary-blue hover:shadow-lg">New Product</Link>
            </div>

            <div className="flex items-center justify-between mt-4 mb-2">
                <div className="flex items-center gap-2 text-sm text-primary-grey">
                    <span className="font-medium text-primary-darkBlue">Show</span>
                    <select
                        value={pageSize}
                        onChange={(e) => {
                            const next = Number(e.target.value);
                            setPage(0);
                            setPageSize(next);
                        }}
                        className="border border-gray-200 rounded-md px-2 py-1 bg-white/80 text-primary-darkBlue"
                    >
                        {pageSizeOptions.map((n) => (
                            <option key={n} value={n}>{n}</option>
                        ))}
                    </select>
                    <span>products per page</span>
                </div>

                <div className="text-sm text-primary-grey">
                    <span className="font-medium text-primary-darkBlue">{from}-{to}</span>
                    <span> of </span>
                    <span className="font-medium text-primary-darkBlue">{filteredCount}</span>
                    {filteredCount !== totalCount ? (
                        <span className="text-primary-grey"> (filtered from {totalCount})</span>
                    ) : null}
                </div>
            </div>

            <div className="bg-white/70 border border-gray-200 rounded-xl shadow-sm px-4 py-4 mb-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-primary-darkBlue">Filters</span>
                        {activeFilters.length > 0 ? (
                            <span className="text-[11px] rounded-full bg-primary-blue/10 text-primary-blue px-2 py-0.5 border border-primary-blue/20">
                                {activeFilters.length} active
                            </span>
                        ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setAdvancedOpen((open) => !open)}
                            aria-expanded={advancedOpen}
                            className="border border-gray-200 rounded-md px-3 py-1.5 text-xs font-medium text-primary-darkBlue bg-white/80 hover:bg-gray-50"
                        >
                            {advancedOpen ? 'Hide advanced filters' : 'Advanced filters'}
                        </button>
                        <button
                            type="button"
                            onClick={clearAllFilters}
                            disabled={activeFilters.length === 0}
                            className="border border-gray-200 rounded-md px-3 py-1.5 text-xs font-medium text-primary-darkBlue bg-white/80 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                            Clear all
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                    <div className="xl:col-span-2 min-w-0">
                        <label htmlFor="product-search" className="block text-xs font-medium text-primary-grey mb-1">Search</label>
                        <input
                            id="product-search"
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                            placeholder="Product name or exact ID"
                            className="w-full border border-gray-200 rounded-md px-3 py-2 bg-white/80 text-primary-darkBlue"
                        />
                    </div>

                    <div className="min-w-0">
                        <label htmlFor="product-category" className="block text-xs font-medium text-primary-grey mb-1">Category</label>
                        <select
                            id="product-category"
                            value={category}
                            onChange={(e) => handleCategoryChange(e.target.value)}
                            className="w-full border border-gray-200 rounded-md px-3 py-2 bg-white/80 text-primary-darkBlue"
                        >
                            <option value="">All categories</option>
                            {categoryOptions.map((c) => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>

                    <div className="min-w-0">
                        <label htmlFor="product-stock-status" className="block text-xs font-medium text-primary-grey mb-1">Stock Status</label>
                        <select
                            id="product-stock-status"
                            value={stockStatus}
                            onChange={(e) => setStockStatus(e.target.value)}
                            className="w-full border border-gray-200 rounded-md px-3 py-2 bg-white/80 text-primary-darkBlue"
                        >
                            <option value="">All products</option>
                            <option value="in">In Stock</option>
                            <option value="out">Out of Stock</option>
                        </select>
                    </div>
                </div>

                {advancedOpen ? (
                    <div className="mt-4 pt-4 border-t border-gray-200">
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                            <div className="min-w-0">
                                <label htmlFor="product-subcategory" className="block text-xs font-medium text-primary-grey mb-1">Sub Category</label>
                                <select
                                    id="product-subcategory"
                                    value={subCategory}
                                    onChange={(e) => setSubCategory(e.target.value)}
                                    disabled={subCategoryOptions.length === 0}
                                    className="w-full border border-gray-200 rounded-md px-3 py-2 bg-white/80 text-primary-darkBlue disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    <option value="">
                                        {subCategoryOptions.length === 0 ? 'Select a category first' : 'All sub categories'}
                                    </option>
                                    {subCategoryOptions.map((sc) => (
                                        <option key={sc} value={sc}>{sc}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="min-w-0">
                                <label className="block text-xs font-medium text-primary-grey mb-1">Price Range (₹)</label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        min="0"
                                        value={priceMin}
                                        onChange={(e) => setPriceMin(e.target.value)}
                                        placeholder="Min"
                                        aria-label="Minimum price"
                                        className="w-full min-w-0 border border-gray-200 rounded-md px-3 py-2 bg-white/80 text-primary-darkBlue"
                                    />
                                    <input
                                        type="number"
                                        min="0"
                                        value={priceMax}
                                        onChange={(e) => setPriceMax(e.target.value)}
                                        placeholder="Max"
                                        aria-label="Maximum price"
                                        className="w-full min-w-0 border border-gray-200 rounded-md px-3 py-2 bg-white/80 text-primary-darkBlue"
                                    />
                                </div>
                            </div>

                            <div className="min-w-0">
                                <label className="block text-xs font-medium text-primary-grey mb-1">Stock Quantity Range</label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        min="0"
                                        value={stockMin}
                                        onChange={(e) => setStockMin(e.target.value)}
                                        placeholder="Min"
                                        aria-label="Minimum stock"
                                        className="w-full min-w-0 border border-gray-200 rounded-md px-3 py-2 bg-white/80 text-primary-darkBlue"
                                    />
                                    <input
                                        type="number"
                                        min="0"
                                        value={stockMax}
                                        onChange={(e) => setStockMax(e.target.value)}
                                        placeholder="Max"
                                        aria-label="Maximum stock"
                                        className="w-full min-w-0 border border-gray-200 rounded-md px-3 py-2 bg-white/80 text-primary-darkBlue"
                                    />
                                </div>
                            </div>

                            <div className="min-w-0 flex items-end">
                                <p className="text-[11px] text-primary-grey leading-snug">
                                    Sub category needs a category. Stock status checks every variant before it says out of stock.
                                </p>
                            </div>
                        </div>
                    </div>
                ) : null}

                {activeFilters.length > 0 ? (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                        {activeFilters.map((filter) => (
                            <span
                                key={filter.key}
                                className="inline-flex items-center gap-1 rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] text-primary-darkBlue"
                            >
                                {filter.label}
                                <button
                                    type="button"
                                    onClick={() => clearFilter(filter.key)}
                                    aria-label={`Remove ${filter.label}`}
                                    className="text-primary-grey hover:text-primary-blue leading-none"
                                >
                                    ✕
                                </button>
                            </span>
                        ))}
                    </div>
                ) : null}
            </div>

            <div className="bg-white/80 border border-gray-200 rounded-xl shadow-sm w-full flex flex-col">
                <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                        <thead className="sticky top-0 bg-white/90 backdrop-blur border-b border-gray-200">
                            <tr className="text-left text-primary-darkBlue">
                                <th className="px-4 py-3 whitespace-nowrap">Item Code</th>
                                <th className="px-4 py-3 whitespace-nowrap">Name</th>
                                <th className="px-4 py-3 whitespace-nowrap">Category</th>
                                <th className="px-4 py-3 whitespace-nowrap">Stock</th>
                                <th className="px-4 py-3 whitespace-nowrap">Price</th>
                                <th className="px-4 py-3 whitespace-nowrap">Cutted Price</th>
                                <th className="px-4 py-3 whitespace-nowrap">Rating</th>
                                <th className="px-4 py-3 whitespace-nowrap">Deal</th>
                                <th className="px-4 py-3 whitespace-nowrap">Actions</th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-gray-100">
                            {rows.map((row) => {
                                const isDeal = Boolean(row.dealOfDay);
                                return (
                                    <tr key={row.id} className="hover:bg-primary-pink/5">
                                        <td className="px-4 py-3 text-primary-grey whitespace-nowrap">{row.itemCode || '—'}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-2 min-w-[260px]">
                                                <div className="w-10 h-10 rounded-full bg-gray-100 overflow-hidden flex-shrink-0">
                                                    {row.image ? (
                                                        <img draggable="false" src={row.image} alt={row.name} className="w-full h-full object-cover" />
                                                    ) : null}
                                                </div>
                                                <span className="text-primary-darkBlue">{row.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-primary-grey whitespace-nowrap">{row.category}</td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            {row.stock < 10 ? (
                                                <span className="font-medium text-primary-darkBlue rounded-full bg-primary-yellow/20 border border-primary-yellow/40 p-1 w-6 h-6 flex items-center justify-center">{row.stock}</span>
                                            ) : (
                                                <span className="text-primary-grey">{row.stock}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-primary-grey">₹{Number(row.price || 0).toLocaleString()}</td>
                                        <td className="px-4 py-3 whitespace-nowrap text-primary-grey">₹{Number(row.cprice || 0).toLocaleString()}</td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <Rating
                                                readOnly
                                                value={row.rating}
                                                size="small"
                                                precision={0.5}
                                                sx={{
                                                    '& .MuiRating-iconFilled': { color: '#d6b36a' },
                                                    '& .MuiRating-iconHover': { color: '#d6b36a' },
                                                    '& .MuiRating-iconEmpty': { color: 'rgba(36,23,26,0.20)' },
                                                }}
                                            />
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <IconButton
                                                size="small"
                                                onClick={() => toggleDealHandler(row.id, isDeal)}
                                                aria-label={isDeal ? 'Remove from deals of the day' : 'Add to deals of the day'}
                                            >
                                                {isDeal ? (
                                                    <StarIcon sx={{ fontSize: '18px' }} className="text-primary-blue" />
                                                ) : (
                                                    <StarBorderIcon sx={{ fontSize: '18px' }} className="text-primary-grey hover:text-primary-blue" />
                                                )}
                                            </IconButton>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <Actions editRoute={"product"} deleteHandler={deleteProductHandler} id={row.id} />
                                        </td>
                                    </tr>
                                );
                            })}

                            {rows.length === 0 ? (
                                <tr>
                                    <td colSpan={9} className="px-4 py-10 text-center text-primary-grey">
                                        No products found.
                                    </td>
                                </tr>
                            ) : null}
                        </tbody>
                    </table>
                </div>

                <div className="flex items-center justify-end gap-2 px-4 py-2 border-t border-gray-200 bg-white/70">
                    <button
                        type="button"
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                        disabled={page <= 0}
                        className="px-3 py-1.5 rounded border border-gray-200 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Prev
                    </button>
                    <span className="text-sm text-primary-grey">Page <span className="font-medium text-primary-darkBlue">{page + 1}</span> / <span className="font-medium text-primary-darkBlue">{totalPages}</span></span>
                    <button
                        type="button"
                        onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                        disabled={page >= totalPages - 1}
                        className="px-3 py-1.5 rounded border border-gray-200 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        Next
                    </button>
                </div>
            </div>
        </>
    );
};

export default ProductTable;