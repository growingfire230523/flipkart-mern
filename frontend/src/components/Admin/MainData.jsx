import { useCallback, useEffect, useState } from 'react';
import 'chart.js/auto';
import { Doughnut, Line, Pie, Bar } from 'react-chartjs-2';
import { categories } from '../../utils/constants';
import MetaData from '../Layouts/MetaData';
import axios from 'axios';
import { useSnackbar } from 'notistack';
import { useNavigate } from 'react-router-dom';

const CT_COLORS = {
    burgundy: '#6b1f2c',
    rose: '#b76e79',
    gold: '#d6b36a',
    green: '#2a5f44',
    cocoa: '#24171a',
};

const MainData = () => {
    const { enqueueSnackbar } = useSnackbar();
    const navigate = useNavigate();

    const [dashboardStats, setDashboardStats] = useState(null);
    const [dateFilter, setDateFilter] = useState({ from: '', to: '', bucket: 'auto' });
    const [rangeLoading, setRangeLoading] = useState(false);
    const [dealEndsAt, setDealEndsAt] = useState(null);
    const [dealOfDayEndsAt, setDealOfDayEndsAt] = useState(null);
    const [mailListCount, setMailListCount] = useState(0);
    const [dealTimer, setDealTimer] = useState('');
    const [dealOfDayTimer, setDealOfDayTimer] = useState('');

    const loadDashboardStats = useCallback(async (range = null) => {
        const params = range && range.from && range.to
            ? {
                from: range.from,
                to: range.to,
                ...(range.bucket && range.bucket !== 'auto' ? { bucket: range.bucket } : {}),
            }
            : undefined;

        setRangeLoading(true);
        try {
            const { data } = await axios.get('/api/v1/admin/dashboard/stats', { params });
            setDashboardStats(data || null);
        } catch (e) {
            enqueueSnackbar(e?.response?.data?.message || e.message || 'Failed to load dashboard stats', { variant: 'error' });
        } finally {
            setRangeLoading(false);
        }
    }, [enqueueSnackbar]);

    useEffect(() => {
        loadDashboardStats();
    }, [loadDashboardStats]);

    useEffect(() => {
        let mounted = true;

        const loadExtras = async () => {
            try {
                const [{ data: dealData }, { data: mailData }] = await Promise.all([
                    axios.get('/api/v1/deals/config'),
                    axios.get('/api/v1/admin/mailing-list'),
                ]);

                if (!mounted) return;
                setDealEndsAt(dealData?.endsAt ? new Date(dealData.endsAt) : null);
                setDealOfDayEndsAt(dealData?.dealOfDayEndsAt ? new Date(dealData.dealOfDayEndsAt) : null);
                setMailListCount(Array.isArray(mailData?.entries) ? mailData.entries.length : 0);
            } catch {
                if (!mounted) return;
            }
        };

        loadExtras();
        return () => { mounted = false; };
    }, []);

    useEffect(() => {
        const formatCountdown = (target) => {
            if (!target || Number.isNaN(target.getTime())) return 'Not set';
            const diff = target.getTime() - Date.now();
            if (diff <= 0) return 'Ended';
            const totalSeconds = Math.floor(diff / 1000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;
            const pad = (v) => String(v).padStart(2, '0');
            return `${hours}h ${pad(minutes)}m ${pad(seconds)}s`;
        };

        const tick = () => {
            setDealTimer(formatCountdown(dealEndsAt));
            setDealOfDayTimer(formatCountdown(dealOfDayEndsAt));
        };

        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [dealEndsAt, dealOfDayEndsAt]);

    const toIsoDate = (value) => {
        const d = new Date(value);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    const applyDateFilter = (next) => {
        if (!next.from || !next.to) {
            enqueueSnackbar('Select both a start date and an end date.', { variant: 'error' });
            return;
        }
        if (next.from > next.to) {
            enqueueSnackbar('The start date must be before the end date.', { variant: 'error' });
            return;
        }
        setDateFilter(next);
        loadDashboardStats(next);
    };

    const clearDateFilter = () => {
        setDateFilter({ from: '', to: '', bucket: 'auto' });
        loadDashboardStats(null);
    };

    const applyPreset = (preset) => {
        const today = new Date();
        let from = new Date();
        let bucket = 'auto';

        if (preset === 'week') {
            from.setDate(from.getDate() - 55); // last 8 ISO weeks
            bucket = 'week';
        } else if (preset === 'month') {
            from = new Date(today.getFullYear(), today.getMonth() - 11, 1); // last 12 months
            bucket = 'month';
        } else if (preset === 'year') {
            from = new Date(today.getFullYear(), 0, 1);
            bucket = 'month';
        } else {
            from.setDate(from.getDate() - 6); // last 7 days
            bucket = 'day';
        }

        applyDateFilter({ from: toIsoDate(from), to: toIsoDate(today), bucket });
    };

    const summary = dashboardStats?.summary || {};
    const charts = dashboardStats?.charts || {};
    const range = charts?.range || null;
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const currentYear = new Date().getFullYear();
    const yearlySales = Array.isArray(charts?.yearlySales) ? charts.yearlySales : [];

    const bucketLabel = range?.bucket === 'day' ? 'Daily' : range?.bucket === 'week' ? 'Weekly' : 'Monthly';

    const yearlyLineState = {
        labels: months,
        datasets: [
            {
                label: `Sales in ${currentYear - 2}`,
                borderColor: CT_COLORS.burgundy,
                backgroundColor: CT_COLORS.burgundy,
                data: yearlySales.find((entry) => entry.year === currentYear - 2)?.monthly || Array(12).fill(0),
            },
            {
                label: `Sales in ${currentYear - 1}`,
                borderColor: CT_COLORS.gold,
                backgroundColor: CT_COLORS.gold,
                data: yearlySales.find((entry) => entry.year === currentYear - 1)?.monthly || Array(12).fill(0),
            },
            {
                label: `Sales in ${currentYear}`,
                borderColor: CT_COLORS.green,
                backgroundColor: CT_COLORS.green,
                data: yearlySales.find((entry) => entry.year === currentYear)?.monthly || Array(12).fill(0),
            },
        ],
    };

    const lineState = range
        ? {
            labels: range.labels || [],
            datasets: [
                {
                    label: `${bucketLabel} sales (₹)`,
                    borderColor: CT_COLORS.green,
                    backgroundColor: CT_COLORS.green,
                    data: range.sales || [],
                    tension: 0.25,
                },
            ],
        }
        : yearlyLineState;

    const statuses = ['Processing', 'Shipped', 'Delivered'];
    const statusSource = range ? (range.orderStatus || {}) : (charts?.orderStatus || {});
    const pieState = {
        labels: statuses,
        datasets: [
            {
                backgroundColor: [CT_COLORS.rose, CT_COLORS.gold, CT_COLORS.green],
                hoverBackgroundColor: [CT_COLORS.rose, CT_COLORS.gold, CT_COLORS.green],
                data: statuses.map((status) => Number(statusSource?.[status] || 0)),
            },
        ],
    };

    // Tap a category bar to open the products page with that category filter.
    const openCategoryProducts = (category) => {
        if (!category) return;
        navigate(`/admin/products?category=${encodeURIComponent(category)}`);
    };

    // Tap the stock doughnut to open the products page filtered by stock.
    const openStockProducts = (statusIndex) => {
        if (statusIndex === 0) {
            navigate('/admin/products?stockStatus=out');
        } else if (statusIndex === 1) {
            navigate('/admin/products?stockStatus=in');
        }
    };

    const mergeOptions = (extra = {}) => ({
        ...extra,
        onHover: (event, elements) => {
            if (event?.native?.target) {
                event.native.target.style.cursor = elements?.length ? 'pointer' : 'default';
            }
        },
    });

    const barOptions = mergeOptions({
        onClick: (event, elements) => {
            const index = elements?.[0]?.index;
            if (index === undefined) return;
            openCategoryProducts(categories[index]);
        },
    });

    const doughnutOptions = mergeOptions({
        onClick: (event, elements) => {
            const index = elements?.[0]?.index;
            if (index === undefined) return;
            openStockProducts(index);
        },
    });

    const doughnutState = {
        labels: ['Out of Stock', 'In Stock'],
        datasets: [
            {
                backgroundColor: [CT_COLORS.rose, CT_COLORS.green],
                hoverBackgroundColor: [CT_COLORS.rose, CT_COLORS.green],
                data: [
                    Number(charts?.stockBreakdown?.outOfStock || 0),
                    Number(charts?.stockBreakdown?.inStock || 0),
                ],
            },
        ],
    };

    const barState = {
        labels: categories,
        datasets: [
            {
                label: 'Products',
                borderColor: CT_COLORS.burgundy,
                backgroundColor: CT_COLORS.burgundy,
                hoverBackgroundColor: CT_COLORS.burgundy,
                data: categories.map((cat) => Number(charts?.productsByCategory?.[cat] || 0)),
            },
        ],
    };

    return (
        <>
            <MetaData title="Admin Dashboard | Flipkart" />

            <div className="mb-4 sm:mb-6">
                <h1 className="font-brandSerif text-2xl sm:text-3xl font-normal text-primary-darkBlue tracking-wide">
                    Admin Dashboard
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-primary-grey">
                    Quick view of your store performance, deals and subscribers.
                </p>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 text-sm">
                <div className="flex flex-wrap items-end gap-3">
                    <div className="flex flex-col gap-1">
                        <label htmlFor="stats-from" className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">From</label>
                        <input
                            id="stats-from"
                            type="date"
                            value={dateFilter.from}
                            max={dateFilter.to || undefined}
                            onChange={(e) => setDateFilter((prev) => ({ ...prev, from: e.target.value }))}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-primary-darkBlue"
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label htmlFor="stats-to" className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">To</label>
                        <input
                            id="stats-to"
                            type="date"
                            value={dateFilter.to}
                            min={dateFilter.from || undefined}
                            onChange={(e) => setDateFilter((prev) => ({ ...prev, to: e.target.value }))}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-primary-darkBlue"
                        />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label htmlFor="stats-bucket" className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Group by</label>
                        <select
                            id="stats-bucket"
                            value={dateFilter.bucket}
                            onChange={(e) => setDateFilter((prev) => ({ ...prev, bucket: e.target.value }))}
                            className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-primary-darkBlue"
                        >
                            <option value="auto">Auto</option>
                            <option value="day">Day</option>
                            <option value="week">Week</option>
                            <option value="month">Month</option>
                        </select>
                    </div>
                    <button
                        type="button"
                        onClick={() => applyDateFilter(dateFilter)}
                        disabled={rangeLoading}
                        className="bg-primary-darkBlue hover:opacity-90 disabled:opacity-50 text-white rounded-lg px-4 py-2 text-sm"
                    >
                        {rangeLoading ? 'Loading…' : 'Apply'}
                    </button>
                    <button
                        type="button"
                        onClick={clearDateFilter}
                        disabled={rangeLoading}
                        className="border border-gray-300 hover:bg-gray-50 disabled:opacity-50 rounded-lg px-4 py-2 text-sm text-primary-darkBlue"
                    >
                        Reset
                    </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                    {[
                        { key: 'day', label: 'Last 7 days' },
                        { key: 'week', label: 'Last 8 weeks' },
                        { key: 'month', label: 'Last 12 months' },
                        { key: 'year', label: 'This year' },
                    ].map((preset) => (
                        <button
                            key={preset.key}
                            type="button"
                            onClick={() => applyPreset(preset.key)}
                            disabled={rangeLoading}
                            className="border border-gray-300 hover:bg-gray-50 disabled:opacity-50 rounded-full px-3 py-1 text-xs text-primary-darkBlue"
                        >
                            {preset.label}
                        </button>
                    ))}
                </div>

                <p className="mt-3 text-xs text-primary-grey">
                    {range
                        ? `Showing ${bucketLabel.toLowerCase()} sales from ${toIsoDate(range.from)} to ${toIsoDate(range.to)} · ₹${Number(range.totalSales || 0).toLocaleString()} · ${Number(range.totalOrders || 0).toLocaleString()} orders`
                        : 'No date filter. The sales chart compares the last three years month by month.'}
                </p>
            </div>

            <div className="flex flex-col sm:flex-row justify-between gap-3 sm:gap-8 min-w-full text-sm">
                <div className="bg-white border border-gray-200 rounded-xl h-auto w-full shadow-sm p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-1 mb-3 pb-2 border-b border-gray-100">
                        <span className="text-xs sm:text-sm font-brandSerif uppercase tracking-wide text-primary-darkBlue">
                            {range ? `${bucketLabel} Sales` : 'Yearly Sales'}
                        </span>
                        {range && (
                            <span className="text-[11px] text-primary-grey">
                                {toIsoDate(range.from)} → {toIsoDate(range.to)}
                            </span>
                        )}
                    </div>
                    <Line data={lineState} />
                </div>

                <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 text-center">
                    <span className="text-xs sm:text-sm font-brandSerif uppercase tracking-wide text-primary-darkBlue">
                        Order Status{range ? ' (selected range)' : ''}
                    </span>
                    <Pie data={pieState} />
                </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-between gap-3 sm:gap-8 min-w-full mb-6 text-sm">
                <div className="bg-white border border-gray-200 rounded-xl h-auto w-full shadow-sm p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-1 mb-3 pb-2 border-b border-gray-100">
                        <span className="text-xs sm:text-sm font-brandSerif uppercase tracking-wide text-primary-darkBlue">
                            Products By Category
                        </span>
                        <span className="text-[11px] text-primary-grey">Tap a bar to list products in that category</span>
                    </div>
                    <Bar data={barState} options={barOptions} />
                </div>

                <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-4 text-center">
                    <span className="text-xs sm:text-sm font-brandSerif uppercase tracking-wide text-primary-darkBlue">Stock Status</span>
                    <Doughnut data={doughnutState} options={doughnutOptions} />
                    <p className="mt-2 text-[11px] text-primary-grey">Tap In Stock or Out of Stock to list those products</p>
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-6 text-sm">
                <div className="flex flex-col bg-white border border-gray-200 border-t-4 border-t-primary-blue gap-2 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Total Sales Amount</h4>
                    <h2 className="font-sans text-2xl font-semibold text-primary-darkBlue">₹{Number(summary?.totalSalesAmount || 0).toLocaleString()}</h2>
                </div>
                <div className="flex flex-col bg-white border border-gray-200 border-t-4 border-t-primary-orange gap-2 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Total Orders</h4>
                    <h2 className="font-sans text-2xl font-semibold text-primary-darkBlue">{Number(summary?.totalOrders || 0).toLocaleString()}</h2>
                </div>
                <div className="flex flex-col bg-white border border-gray-200 border-t-4 border-t-primary-yellow gap-2 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Total Products</h4>
                    <h2 className="font-sans text-2xl font-semibold text-primary-darkBlue">{Number(summary?.totalProducts || 0).toLocaleString()}</h2>
                </div>
                <div className="flex flex-col bg-white border border-gray-200 border-t-4 border-t-primary-green gap-2 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Total Users</h4>
                    <h2 className="font-sans text-2xl font-semibold text-primary-darkBlue">{Number(summary?.totalUsers || 0).toLocaleString()}</h2>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-6 text-sm">
                {/* AOV */}
                <div className="flex flex-col bg-white border border-gray-200 border-t-4 border-t-[#b76e79] gap-2 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Avg. Order Value (AOV)</h4>
                    <h2 className="font-sans text-2xl font-semibold text-primary-darkBlue">
                        ₹{Number(summary?.aov || 0).toLocaleString()}
                    </h2>
                    <p className="text-[10px] text-primary-grey">Revenue ÷ Orders</p>
                </div>
                {/* Conversion Rate */}
                <div className="flex flex-col bg-white border border-gray-200 border-t-4 border-t-[#d6b36a] gap-2 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Conversion Rate</h4>
                    <h2 className="font-sans text-2xl font-semibold text-primary-darkBlue">
                        {Number(summary?.conversionRate || 0).toFixed(1)}%
                    </h2>
                    <p className="text-[10px] text-primary-grey">Registered users who placed ≥ 1 order</p>
                </div>
                {/* RTO — Shiprocket placeholder */}
                <div className="flex flex-col bg-white border border-gray-200 border-t-4 border-t-gray-300 gap-2 rounded-xl shadow-sm p-5 opacity-60">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">RTO Rate (Shiprocket)</h4>
                    <h2 className="font-sans text-2xl font-semibold text-gray-400">— %</h2>
                    <p className="text-[10px] text-primary-grey">Coming soon · Shiprocket integration</p>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-6 text-sm mb-6">
                <div className="flex flex-col bg-white border border-gray-200 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Flash Deal Ends In</h4>
                    <p className="mt-2 font-sans text-base sm:text-lg font-semibold text-primary-darkBlue">{dealTimer || 'Not set'}</p>
                </div>
                <div className="flex flex-col bg-white border border-gray-200 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Deal Of The Day Ends In</h4>
                    <p className="mt-2 font-sans text-base sm:text-lg font-semibold text-primary-darkBlue">{dealOfDayTimer || 'Not set'}</p>
                </div>
                <div className="flex flex-col bg-white border border-gray-200 rounded-xl shadow-sm p-5">
                    <h4 className="text-primary-grey font-brandSerif uppercase tracking-wide text-[11px]">Mail List Subscribers</h4>
                    <p className="mt-2 font-sans text-base sm:text-lg font-semibold text-primary-darkBlue">{Number(mailListCount || 0).toLocaleString()}</p>
                </div>
            </div>
        </>
    );
};

export default MainData;
