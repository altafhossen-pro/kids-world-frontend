'use client';

import { useState, useEffect } from 'react';
import {
    X,
    Download,
    FileSpreadsheet,
    FileText,
    Braces,
    Table2,
    Check,
    SlidersHorizontal,
    Layers,
    Filter,
    Image as ImageIcon,
    AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getCookie } from 'cookies-next';
import { productAPI } from '@/services/api';

const EXPORT_FORMATS = [
    {
        id: 'csv',
        name: 'CSV',
        ext: '.csv',
        description: 'Excel & Google Sheets',
        icon: Table2,
        accent: 'border-emerald-500 bg-emerald-50/70 text-emerald-700',
        iconBg: 'bg-emerald-100 text-emerald-700',
    },
    {
        id: 'excel',
        name: 'Excel',
        ext: '.xls',
        description: 'Formatted spreadsheet',
        icon: FileSpreadsheet,
        accent: 'border-green-600 bg-green-50/70 text-green-700',
        iconBg: 'bg-green-100 text-green-700',
    },
    {
        id: 'pdf',
        name: 'PDF Catalog',
        ext: '.pdf',
        description: 'Printable with images',
        icon: FileText,
        accent: 'border-rose-500 bg-rose-50/70 text-rose-700',
        iconBg: 'bg-rose-100 text-rose-700',
    },
    {
        id: 'json',
        name: 'JSON',
        ext: '.json',
        description: 'API & developer data',
        icon: Braces,
        accent: 'border-indigo-500 bg-indigo-50/70 text-indigo-700',
        iconBg: 'bg-indigo-100 text-indigo-700',
    },
];

const EXPORT_FIELDS = [
    { key: 'image', label: 'Product Image', defaultOn: true },
    { key: 'title', label: 'Product Name', defaultOn: true },
    { key: 'slug', label: 'Slug / URL', defaultOn: true },
    { key: 'category', label: 'Category', defaultOn: true },
    { key: 'brand', label: 'Brand', defaultOn: false },
    { key: 'status', label: 'Status', defaultOn: true },
    { key: 'sku', label: 'Variant / SKU', defaultOn: true },
    { key: 'originalPrice', label: 'Original Price', defaultOn: true },
    { key: 'currentPrice', label: 'Current Price', defaultOn: true },
    { key: 'stock', label: 'Stock Quantity', defaultOn: true },
    { key: 'shortDescription', label: 'Short Description', defaultOn: false },
    { key: 'createdAt', label: 'Created Date', defaultOn: false },
];

const DEFAULT_FIELDS = EXPORT_FIELDS.filter(f => f.defaultOn).map(f => f.key);

const escapeHtml = (str) =>
    String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

const escapeCsv = (val) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
        return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
};

const resolveImageUrl = (rawUrl) => {
    if (!rawUrl) return '';
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) return rawUrl;
    if (typeof window !== 'undefined' && rawUrl.startsWith('/')) {
        return `${window.location.origin}${rawUrl}`;
    }
    return rawUrl;
};

export default function ProductExportModal({
    isOpen,
    onClose,
    selectedIds = [],
    totalCount = 0,
    activeFilters = {},
}) {
    const [format, setFormat] = useState('csv');
    const [scope, setScope] = useState('all'); // 'all' | 'filtered' | 'selected' | 'custom'
    const [customLimit, setCustomLimit] = useState('50');
    const [statusFilter, setStatusFilter] = useState('all');
    const [variantMode, setVariantMode] = useState('expanded'); // 'expanded' | 'summary'
    const [selectedFields, setSelectedFields] = useState(DEFAULT_FIELDS);
    const [includePdfImages, setIncludePdfImages] = useState(true);
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        if (selectedIds.length > 0) {
            setScope('selected');
        } else if (
            activeFilters.search ||
            (activeFilters.status && activeFilters.status !== 'all') ||
            (activeFilters.type && activeFilters.type !== 'all')
        ) {
            setScope('filtered');
        } else {
            setScope('all');
        }
    }, [isOpen, selectedIds.length, activeFilters.search, activeFilters.status, activeFilters.type]);

    if (!isOpen) return null;

    const toggleField = (key) => {
        setSelectedFields(prev =>
            prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]
        );
    };

    const activeFieldConfigs = EXPORT_FIELDS.filter(f => selectedFields.includes(f.key));

    const buildRows = (products) => {
        const rows = [];

        products.forEach(product => {
            const category = typeof product.category === 'object'
                ? (product.category?.name || '')
                : (product.category || '');
            const imageUrl = resolveImageUrl(
                product.featuredImage || product.gallery?.[0]?.url || ''
            );
            const createdDate = product.createdAt
                ? new Date(product.createdAt).toLocaleDateString('en-GB', {
                    year: 'numeric',
                    month: 'short',
                    day: '2-digit',
                })
                : '';

            const baseValues = {
                image: imageUrl,
                title: product.title || '',
                slug: product.slug || '',
                category,
                brand: product.brand || '',
                status: product.status || '',
                shortDescription: (product.shortDescription || '').replace(/\s+/g, ' ').trim(),
                createdAt: createdDate,
            };

            if (variantMode === 'expanded' && product.variants && product.variants.length > 0) {
                product.variants.forEach(variant => {
                    const variantAttrs = variant.attributes?.map(a => `${a.name}:${a.value}`).join(' | ') || '';
                    rows.push({
                        ...baseValues,
                        sku: variant.sku || variantAttrs || '-',
                        originalPrice: variant.originalPrice ?? '',
                        currentPrice: variant.currentPrice ?? '',
                        stock: variant.stockQuantity ?? 0,
                    });
                });
            } else {
                const firstVariant = product.variants?.[0];
                const variantCount = product.variants?.length || 0;
                const summarySku = variantCount > 0
                    ? `${variantCount} variant${variantCount > 1 ? 's' : ''}`
                    : (product.sku || '-');
                const origPrice = product.originalPrice ?? firstVariant?.originalPrice ?? '';
                const currPrice = product.basePrice ?? product.currentPrice ?? firstVariant?.currentPrice ?? '';
                const stock = product.calculatedTotalStock ?? product.totalStock ?? 0;

                rows.push({
                    ...baseValues,
                    sku: summarySku,
                    originalPrice: origPrice,
                    currentPrice: currPrice,
                    stock,
                });
            }
        });

        return rows;
    };

    const triggerDownload = (content, mimeType, filename) => {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    const openPdfCatalog = (rows) => {
        const printWin = window.open('', '_blank', 'width=1100,height=800');
        if (!printWin) {
            toast.error('Popup blocked! Please allow popups to generate PDF.');
            return false;
        }

        const showImageCol = includePdfImages && selectedFields.includes('image');
        const tableFields = activeFieldConfigs.filter(f => f.key !== 'image');
        const dateLabel = new Date().toLocaleDateString('en-GB', {
            year: 'numeric',
            month: 'short',
            day: '2-digit',
        });

        const headerCells = [
            '<th style="width:36px;text-align:center;">#</th>',
            showImageCol ? '<th style="width:62px;text-align:center;">Image</th>' : '',
            ...tableFields.map(f => `<th>${escapeHtml(f.label)}</th>`),
        ].join('');

        const bodyRows = rows.map((row, index) => {
            const imgCell = showImageCol
                ? `<td style="text-align:center;vertical-align:middle;">${
                    row.image
                        ? `<img src="${escapeHtml(row.image)}" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #e5e7eb;" />`
                        : '<span style="color:#9ca3af;font-size:10px;">N/A</span>'
                }</td>`
                : '';

            const dataCells = tableFields.map(f => {
                let val = row[f.key];
                if ((f.key === 'originalPrice' || f.key === 'currentPrice') && val !== '') {
                    val = `৳${Number(val).toLocaleString()}`;
                }
                if (f.key === 'status') {
                    const color = val === 'active' ? '#15803d' : val === 'draft' ? '#b45309' : '#6b7280';
                    const bg = val === 'active' ? '#dcfce7' : val === 'draft' ? '#fef3c7' : '#f3f4f6';
                    return `<td><span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;text-transform:uppercase;color:${color};background:${bg};">${escapeHtml(val)}</span></td>`;
                }
                return `<td>${escapeHtml(val ?? '')}</td>`;
            }).join('');

            return `<tr>
                <td style="text-align:center;color:#6b7280;font-weight:600;">${index + 1}</td>
                ${imgCell}
                ${dataCells}
            </tr>`;
        }).join('');

        const html = `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <title>Kids World BD - Product Catalog (${dateLabel})</title>
    <style>
        * { box-sizing: border-box; }
        body { font-family: 'Segoe UI', Arial, sans-serif; margin: 20px; color: #111827; font-size: 12px; }
        .header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 16px; }
        .brand { font-size: 20px; font-weight: 800; color: #1d4ed8; margin: 0; }
        .sub { font-size: 11px; color: #6b7280; margin-top: 2px; }
        .meta { text-align: right; font-size: 11px; color: #4b5563; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #f8fafc; color: #374151; font-weight: 700; text-align: left; padding: 8px 10px; border: 1px solid #e5e7eb; font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em; }
        td { padding: 7px 10px; border: 1px solid #e5e7eb; vertical-align: middle; word-break: break-word; }
        tr:nth-child(even) td { background: #fafafa; }
        @media print {
            body { margin: 8mm; }
            tr { page-break-inside: avoid; }
            thead { display: table-header-group; }
        }
    </style>
</head>
<body>
    <div class="header">
        <div>
            <h1 class="brand">Kids World BD — Product Catalog</h1>
            <div class="sub">Exported from Admin Dashboard</div>
        </div>
        <div class="meta">
            <div><strong>Date:</strong> ${escapeHtml(dateLabel)}</div>
            <div><strong>Total Rows:</strong> ${rows.length}</div>
        </div>
    </div>
    <table>
        <thead><tr>${headerCells}</tr></thead>
        <tbody>${bodyRows}</tbody>
    </table>
    <script>
        window.onload = function() {
            setTimeout(function() { window.print(); }, 450);
        };
    </script>
</body>
</html>`;

        printWin.document.open();
        printWin.document.write(html);
        printWin.document.close();
        return true;
    };

    const handleExport = async () => {
        if (selectedFields.length === 0) {
            toast.error('Please select at least 1 field to export');
            return;
        }

        const parsedLimit = parseInt(customLimit, 10);
        if (scope === 'custom' && (!parsedLimit || parsedLimit < 1)) {
            toast.error('Please enter a valid number of products');
            return;
        }

        try {
            setExporting(true);
            const toastId = toast.loading('Fetching products for export...');
            const token = getCookie('token');

            const params = {
                page: 1,
                limit: scope === 'custom' ? parsedLimit : 100000,
            };

            if (scope === 'filtered') {
                if (activeFilters.search?.trim()) params.search = activeFilters.search.trim();
                if (activeFilters.status && activeFilters.status !== 'all') params.status = activeFilters.status;
                if (activeFilters.type && activeFilters.type !== 'all') params.type = activeFilters.type;
            } else if (statusFilter !== 'all') {
                params.status = statusFilter;
            }

            const res = await productAPI.getAdminProducts(params, token);

            if (!res?.success) {
                toast.error(res?.message || 'Failed to fetch products for export', { id: toastId });
                return;
            }

            let products = res.data || [];

            if (scope === 'selected') {
                const selectedSet = new Set(selectedIds);
                products = products.filter(p => selectedSet.has(p._id));
            } else if (scope === 'custom') {
                products = products.slice(0, parsedLimit);
            }

            if (products.length === 0) {
                toast.error('No products matched your export criteria', { id: toastId });
                return;
            }

            const dateStr = new Date().toISOString().split('T')[0];

            if (format === 'json') {
                const jsonPayload = products.map(p => {
                    const rowsForProduct = buildRows([p]);
                    if (variantMode === 'summary') {
                        const obj = {};
                        activeFieldConfigs.forEach(f => {
                            obj[f.key] = rowsForProduct[0]?.[f.key] ?? '';
                        });
                        return obj;
                    }
                    const base = {};
                    activeFieldConfigs.forEach(f => {
                        if (!['sku', 'originalPrice', 'currentPrice', 'stock'].includes(f.key)) {
                            base[f.key] = rowsForProduct[0]?.[f.key] ?? '';
                        }
                    });
                    if (p.variants?.length > 0) {
                        base.variants = rowsForProduct.map(r => {
                            const v = {};
                            if (selectedFields.includes('sku')) v.sku = r.sku;
                            if (selectedFields.includes('originalPrice')) v.originalPrice = r.originalPrice;
                            if (selectedFields.includes('currentPrice')) v.currentPrice = r.currentPrice;
                            if (selectedFields.includes('stock')) v.stock = r.stock;
                            return v;
                        });
                    } else {
                        if (selectedFields.includes('sku')) base.sku = rowsForProduct[0]?.sku ?? '';
                        if (selectedFields.includes('originalPrice')) base.originalPrice = rowsForProduct[0]?.originalPrice ?? '';
                        if (selectedFields.includes('currentPrice')) base.currentPrice = rowsForProduct[0]?.currentPrice ?? '';
                        if (selectedFields.includes('stock')) base.stock = rowsForProduct[0]?.stock ?? 0;
                    }
                    return base;
                });

                triggerDownload(
                    JSON.stringify(jsonPayload, null, 2),
                    'application/json;charset=utf-8;',
                    `products_export_${dateStr}.json`
                );
                toast.success(`Exported ${products.length} products as JSON`, { id: toastId });
                onClose();
                return;
            }

            const rows = buildRows(products);

            if (format === 'csv') {
                const headerLine = activeFieldConfigs.map(f => escapeCsv(f.label)).join(',');
                const dataLines = rows.map(r =>
                    activeFieldConfigs.map(f => escapeCsv(r[f.key])).join(',')
                );
                const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\n');
                triggerDownload(
                    csvContent,
                    'text/csv;charset=utf-8;',
                    `products_export_${dateStr}.csv`
                );
                toast.success(`Exported ${rows.length} rows as CSV`, { id: toastId });
                onClose();
                return;
            }

            if (format === 'excel') {
                const ths = activeFieldConfigs.map(f => `<th>${escapeHtml(f.label)}</th>`).join('');
                const trs = rows.map(r =>
                    `<tr>${activeFieldConfigs.map(f => `<td>${escapeHtml(r[f.key])}</td>`).join('')}</tr>`
                ).join('');
                const xlsHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
<head><meta charset="utf-8" /></head>
<body>
<table border="1">
<thead><tr style="background:#f3f4f6;font-weight:bold;">${ths}</tr></thead>
<tbody>${trs}</tbody>
</table>
</body>
</html>`;
                triggerDownload(
                    '\uFEFF' + xlsHtml,
                    'application/vnd.ms-excel;charset=utf-8;',
                    `products_export_${dateStr}.xls`
                );
                toast.success(`Exported ${rows.length} rows as Excel`, { id: toastId });
                onClose();
                return;
            }

            if (format === 'pdf') {
                const opened = openPdfCatalog(rows);
                if (opened) {
                    toast.success(`PDF Catalog ready (${rows.length} rows)`, { id: toastId });
                    onClose();
                } else {
                    toast.dismiss(toastId);
                }
            }
        } catch (err) {
            console.error('Export error:', err);
            toast.error('An error occurred during export');
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-3 sm:p-4">
            <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/70">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-green-100 text-green-700 flex items-center justify-center">
                            <Download className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-gray-900">Export Products</h2>
                            <p className="text-xs text-gray-500">
                                Choose format, quantity scope, and fields to include
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        disabled={exporting}
                        className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                        aria-label="Close export modal"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto space-y-6">
                    {/* 1. Format Selection */}
                    <div>
                        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            1. Export Format
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                            {EXPORT_FORMATS.map(fmt => {
                                const Icon = fmt.icon;
                                const active = format === fmt.id;
                                return (
                                    <button
                                        key={fmt.id}
                                        type="button"
                                        onClick={() => setFormat(fmt.id)}
                                        className={`relative flex flex-col items-start p-3 rounded-xl border-2 text-left transition-all cursor-pointer ${
                                            active
                                                ? fmt.accent
                                                : 'border-gray-200 hover:border-gray-300 bg-white text-gray-700'
                                        }`}
                                    >
                                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-2 ${fmt.iconBg}`}>
                                            <Icon className="w-4 h-4" />
                                        </div>
                                        <div className="font-bold text-sm leading-tight">
                                            {fmt.name} <span className="text-[11px] font-medium opacity-75">{fmt.ext}</span>
                                        </div>
                                        <div className="text-[11px] opacity-80 mt-0.5">{fmt.description}</div>
                                        {active && (
                                            <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-current/15 flex items-center justify-center">
                                                <Check className="w-3 h-3" />
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        {format === 'pdf' && (
                            <div className="mt-3 flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200/80 text-xs text-rose-800">
                                <span className="flex items-center gap-2 font-medium">
                                    <ImageIcon className="w-4 h-4 text-rose-600 shrink-0" />
                                    Include product thumbnail images in PDF catalog
                                </span>
                                <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                                    <input
                                        type="checkbox"
                                        checked={includePdfImages}
                                        onChange={(e) => setIncludePdfImages(e.target.checked)}
                                        className="rounded border-rose-300 text-rose-600 focus:ring-rose-500"
                                    />
                                    Show Images
                                </label>
                            </div>
                        )}
                    </div>

                    {/* 2. Product Quantity / Scope */}
                    <div>
                        <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                            <Filter className="w-3.5 h-3.5" />
                            2. Product Scope & Quantity
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                                type="button"
                                onClick={() => setScope('all')}
                                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm transition-all cursor-pointer ${
                                    scope === 'all'
                                        ? 'border-blue-500 bg-blue-50/70 text-blue-900 font-semibold'
                                        : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                }`}
                            >
                                <span>All Products</span>
                                <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600">
                                    {totalCount || 'All'}
                                </span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setScope('filtered')}
                                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm transition-all cursor-pointer ${
                                    scope === 'filtered'
                                        ? 'border-blue-500 bg-blue-50/70 text-blue-900 font-semibold'
                                        : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                }`}
                            >
                                <span>Current Search / Filters</span>
                                <span className="text-xs text-gray-500">Active View</span>
                            </button>

                            <button
                                type="button"
                                disabled={selectedIds.length === 0}
                                onClick={() => setScope('selected')}
                                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-sm transition-all ${
                                    selectedIds.length === 0
                                        ? 'border-gray-100 bg-gray-50 text-gray-400 cursor-not-allowed'
                                        : scope === 'selected'
                                            ? 'border-blue-500 bg-blue-50/70 text-blue-900 font-semibold cursor-pointer'
                                            : 'border-gray-200 hover:border-gray-300 text-gray-700 cursor-pointer'
                                }`}
                            >
                                <span>Selected Products Only</span>
                                <span className="text-xs px-2 py-0.5 rounded-full bg-white border border-gray-200">
                                    {selectedIds.length}
                                </span>
                            </button>

                            <div
                                onClick={() => setScope('custom')}
                                className={`flex items-center justify-between px-3.5 py-2 rounded-xl border text-sm transition-all cursor-pointer ${
                                    scope === 'custom'
                                        ? 'border-blue-500 bg-blue-50/70 text-blue-900 font-semibold'
                                        : 'border-gray-200 hover:border-gray-300 text-gray-700'
                                }`}
                            >
                                <span>Custom Limit</span>
                                <input
                                    type="number"
                                    min="1"
                                    max="100000"
                                    value={customLimit}
                                    onFocus={() => setScope('custom')}
                                    onChange={(e) => {
                                        setScope('custom');
                                        setCustomLimit(e.target.value);
                                    }}
                                    placeholder="50"
                                    className="w-20 px-2 py-1 text-right text-xs font-bold bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                                />
                            </div>
                        </div>

                        {/* Status & Variant Mode Row */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                            {scope !== 'filtered' && scope !== 'selected' && (
                                <div>
                                    <label className="block text-xs font-medium text-gray-600 mb-1">
                                        Filter by Status
                                    </label>
                                    <select
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                        className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="all">All Statuses</option>
                                        <option value="active">Active Only</option>
                                        <option value="inactive">Inactive Only</option>
                                        <option value="draft">Draft Only</option>
                                    </select>
                                </div>
                            )}

                            <div className={scope === 'filtered' || scope === 'selected' ? 'sm:col-span-2' : ''}>
                                <label className="block text-xs font-medium text-gray-600 mb-1">
                                    Variant Rows
                                </label>
                                <select
                                    value={variantMode}
                                    onChange={(e) => setVariantMode(e.target.value)}
                                    className="w-full px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="expanded">Expand Variants (1 row per variant)</option>
                                    <option value="summary">Single Row per Product (Summary)</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* 3. Columns / Exclude Data */}
                    <div>
                        <div className="flex items-center justify-between mb-2.5">
                            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-gray-500">
                                <Layers className="w-3.5 h-3.5" />
                                3. Include / Exclude Fields ({selectedFields.length}/{EXPORT_FIELDS.length})
                            </label>
                            <div className="flex items-center gap-2 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setSelectedFields(EXPORT_FIELDS.map(f => f.key))}
                                    className="text-blue-600 hover:underline font-medium cursor-pointer"
                                >
                                    Select All
                                </button>
                                <span className="text-gray-300">|</span>
                                <button
                                    type="button"
                                    onClick={() => setSelectedFields(DEFAULT_FIELDS)}
                                    className="text-gray-600 hover:underline font-medium cursor-pointer"
                                >
                                    Reset Default
                                </button>
                                <span className="text-gray-300">|</span>
                                <button
                                    type="button"
                                    onClick={() => setSelectedFields([])}
                                    className="text-rose-600 hover:underline font-medium cursor-pointer"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {EXPORT_FIELDS.map(field => {
                                const checked = selectedFields.includes(field.key);
                                return (
                                    <button
                                        key={field.key}
                                        type="button"
                                        onClick={() => toggleField(field.key)}
                                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium text-left transition-all cursor-pointer ${
                                            checked
                                                ? 'border-blue-500 bg-blue-50/70 text-blue-900'
                                                : 'border-gray-200 bg-gray-50/60 text-gray-500 hover:border-gray-300'
                                        }`}
                                    >
                                        <span
                                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                                                checked
                                                    ? 'bg-blue-600 border-blue-600 text-white'
                                                    : 'bg-white border-gray-300'
                                            }`}
                                        >
                                            {checked && <Check className="w-3 h-3" />}
                                        </span>
                                        <span className="truncate">{field.label}</span>
                                    </button>
                                );
                            })}
                        </div>

                        {selectedFields.length === 0 && (
                            <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-600 font-medium">
                                <AlertCircle className="w-3.5 h-3.5" />
                                Select at least one field to export.
                            </p>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/70">
                    <div className="text-xs text-gray-500">
                        Format: <strong className="text-gray-800 uppercase">{format}</strong> •{' '}
                        <strong className="text-gray-800">{selectedFields.length}</strong> fields
                    </div>
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={exporting}
                            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleExport}
                            disabled={exporting || selectedFields.length === 0}
                            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-bold text-white bg-green-600 hover:bg-green-700 rounded-xl shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <Download className="w-4 h-4" />
                            {exporting ? 'Exporting...' : `Export ${format.toUpperCase()}`}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
