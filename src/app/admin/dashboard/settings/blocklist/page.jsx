'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ShieldBan,
  ShieldCheck,
  Plus,
  Trash2,
  Search,
  ArrowLeft,
  Globe,
  Phone,
  Fingerprint,
  UserCheck,
  Copy,
  Check,
  X,
  RefreshCw,
  Edit3
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getCookie } from 'cookies-next';
import { blocklistAPI } from '@/services/api';
import { CIDR_PRESETS, cleanIpv4, computeIpv4Cidr } from '@/utils/ipCidr';
import { useAppContext } from '@/context/AppContext';
import PermissionDenied from '@/components/Common/PermissionDenied';
import { formatDateForTable } from '@/utils/formatDate';

const TYPE_META = {
  ip: { label: 'IP Address', badge: 'bg-blue-50 text-blue-700 border-blue-200', icon: Globe },
  phone: { label: 'Phone Number', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: Phone },
  visitorId: { label: 'Visitor ID', badge: 'bg-purple-50 text-purple-700 border-purple-200', icon: UserCheck },
  fingerprint: { label: 'Device Fingerprint', badge: 'bg-amber-50 text-amber-700 border-amber-200', icon: Fingerprint },
};

export default function BlocklistSettingsPage() {
  const { hasPermission, loading: contextLoading } = useAppContext();
  const [blocks, setBlocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeType, setActiveType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(null);

  // Add / Edit Block Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [blockType, setBlockType] = useState('visitorId');
  const [blockValue, setBlockValue] = useState('');
  const [reason, setReason] = useState('');
  const [responseMsg, setResponseMsg] = useState('আপনার অর্ডারটি এই মুহূর্তে নেওয়া যাচ্ছে না, দয়া করে আমাদের সাপোর্টে যোগাযোগ করুন।');
  const [isPermanent, setIsPermanent] = useState(true);
  const [days, setDays] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmRangeBlock, setConfirmRangeBlock] = useState(false);
  const [customPrefix, setCustomPrefix] = useState('24');

  const applyCidrToBlockValue = (prefixVal) => {
    const clean = cleanIpv4(blockValue);
    setCustomPrefix(String(prefixVal));
    if (!clean) {
      toast.error('Enter a valid IPv4 address first (e.g. 103.145.74.55)');
      return;
    }
    if (String(prefixVal) === '32') {
      setBlockValue(clean);
      setConfirmRangeBlock(false);
    } else {
      const cidr = computeIpv4Cidr(clean, prefixVal);
      if (cidr) {
        setBlockValue(cidr);
        setConfirmRangeBlock(false);
      }
    }
  };

  const openAddModal = () => {
    setIsEditing(false);
    setBlockType('visitorId');
    setBlockValue('');
    setReason('');
    setResponseMsg('আপনার অর্ডারটি এই মুহূর্তে নেওয়া যাচ্ছে না, দয়া করে আমাদের সাপোর্টে যোগাযোগ করুন।');
    setIsPermanent(true);
    setDays('');
    setConfirmRangeBlock(false);
    setIsAddOpen(true);
  };

  const openEditModal = (item) => {
    setIsEditing(true);
    setBlockType(item.type || 'ip');
    setBlockValue(item.value || '');
    setReason(item.reason || '');
    setResponseMsg(item.responseMsg || '');
    setConfirmRangeBlock(true);
    if (item.expiresAt) {
      const diffDays = Math.max(1, Math.ceil((new Date(item.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
      setIsPermanent(false);
      setDays(String(diffDays));
    } else {
      setIsPermanent(true);
      setDays('');
    }
    setIsAddOpen(true);
  };

  const fetchBlocks = async () => {
    try {
      setLoading(true);
      const token = getCookie('token');
      const res = await blocklistAPI.getAllBlocks(token);
      if (res?.success) {
        setBlocks(Array.isArray(res.data) ? res.data : []);
      }
    } catch (err) {
      toast.error('Failed to load blacklist');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!contextLoading && hasPermission('order', 'read')) {
      fetchBlocks();
    } else if (!contextLoading) {
      setLoading(false);
    }
  }, [contextLoading, hasPermission]);

  const handleCopy = (val, id) => {
    navigator.clipboard?.writeText(val);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleAddBlock = async (e) => {
    e.preventDefault();
    if (!blockValue.trim()) {
      return toast.error('Please enter a value to block');
    }
    if (blockType === 'ip' && blockValue.includes('/') && !isEditing && !confirmRangeBlock) {
      return toast.error('Please confirm the IP range warning checkbox first.');
    }
    setSubmitting(true);
    try {
      const token = getCookie('token');
      const res = await blocklistAPI.blockEntity({
        type: blockType,
        value: blockValue.trim(),
        reason: reason.trim(),
        responseMsg: responseMsg.trim(),
        days: isPermanent ? null : parseInt(days, 10)
      }, token);

      if (res?.success) {
        toast.success(res.message || 'Blocked successfully');
        setIsAddOpen(false);
        setBlockValue('');
        setReason('');
        setDays('');
        fetchBlocks();
      } else {
        toast.error(res?.message || 'Failed to block');
      }
    } catch (err) {
      toast.error(err?.message || 'Failed to block');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnblock = async (value) => {
    try {
      const token = getCookie('token');
      const res = await blocklistAPI.unblockEntity(encodeURIComponent(value), token);
      if (res?.success) {
        toast.success('Unblocked successfully');
        setBlocks(prev => prev.filter(b => b.value !== value));
      } else {
        toast.error(res?.message || 'Failed to unblock');
      }
    } catch (err) {
      toast.error(err?.message || 'Error unblocking');
    }
  };

  if (!contextLoading && !hasPermission('order', 'read')) {
    return (
      <PermissionDenied
        title="Access Denied"
        message="You don't have permission to manage the blacklist."
        showBackButton={true}
      />
    );
  }

  const filteredBlocks = blocks.filter(b => {
    if (activeType !== 'all' && b.type !== activeType) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        String(b.value || '').toLowerCase().includes(q) ||
        String(b.reason || '').toLowerCase().includes(q) ||
        String(b.type || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/dashboard/settings"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-200">
            <ShieldBan className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Blacklist & Anti-Fraud Control</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Block fake orderers by IP, Phone, Visitor ID, or Device Fingerprint
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchBlocks}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add to Blacklist</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {[
            { key: 'all', label: `All (${blocks.length})` },
            { key: 'visitorId', label: `Visitor ID (${blocks.filter(b => b.type === 'visitorId').length})` },
            { key: 'fingerprint', label: `Fingerprint (${blocks.filter(b => b.type === 'fingerprint').length})` },
            { key: 'ip', label: `IP (${blocks.filter(b => b.type === 'ip').length})` },
            { key: 'phone', label: `Phone (${blocks.filter(b => b.type === 'phone').length})` },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveType(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeType === tab.key
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search value or reason..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-500 text-sm">Loading blacklist...</div>
        ) : filteredBlocks.length === 0 ? (
          <div className="p-12 text-center">
            <ShieldCheck className="w-12 h-12 text-emerald-500 mx-auto mb-3 opacity-80" />
            <h3 className="text-base font-bold text-slate-800">No Blocked Entries Found</h3>
            <p className="text-xs text-slate-500 mt-1">
              Click "Add to Blacklist" or block directly from any Order Details page.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Blocked Value</th>
                  <th className="py-3 px-4">Reason & Custom Message</th>
                  <th className="py-3 px-4">Expires</th>
                  <th className="py-3 px-4">Added</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredBlocks.map((item) => {
                  const meta = TYPE_META[item.type] || TYPE_META.ip;
                  const Icon = meta.icon;
                  return (
                    <tr key={item._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${meta.badge}`}>
                          <Icon className="w-3.5 h-3.5" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-800 bg-slate-100 px-2 py-1 rounded">
                            {item.value}
                          </span>
                          <button
                            onClick={() => handleCopy(item.value, item._id)}
                            className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                            title="Copy"
                          >
                            {copiedId === item._id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <div className="text-xs font-semibold text-slate-700 truncate">
                          {item.reason || <span className="text-slate-400 italic">No reason noted</span>}
                        </div>
                        {item.responseMsg && (
                          <div className="text-[11px] text-slate-500 truncate mt-0.5" title={item.responseMsg}>
                            Msg: {item.responseMsg}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        {item.expiresAt ? (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold">
                            {formatDateForTable(item.expiresAt)}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold">
                            Permanent
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500">
                        {formatDateForTable(item.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(item)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            onClick={() => handleUnblock(item.value)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Unblock</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Block Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-rose-50/60">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldBan className="w-5 h-5 text-rose-600" />
                {isEditing ? 'Edit Blacklist Entry' : 'Add to Blacklist'}
              </h3>
              <button onClick={() => setIsAddOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddBlock} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Block Type</label>
                <select
                  value={blockType}
                  onChange={(e) => setBlockType(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                >
                  <option value="visitorId">Visitor ID (vid_...)</option>
                  <option value="fingerprint">Device Fingerprint (fp_...)</option>
                  <option value="ip">IP Address</option>
                  <option value="phone">Phone Number</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Value</label>
                <input
                  type="text"
                  value={blockValue}
                  onChange={(e) => setBlockValue(e.target.value)}
                  disabled={isEditing}
                  placeholder={
                    blockType === 'visitorId' ? 'vid_1764...' :
                    blockType === 'fingerprint' ? 'fp_8a9b...' :
                    blockType === 'ip' ? '103.xxx.xxx.xxx or 103.xxx.xxx.0/24' : '01XXXXXXXXX'
                  }
                  className={`w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 ${isEditing ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : ''}`}
                  required
                />
                {blockType === 'ip' && (
                  <div className="mt-2 space-y-2">
                    <p className="text-[11px] text-slate-400">
                      Single IP (103.145.74.55) or CIDR subnet range (103.145.74.0/24, /23, etc.)
                    </p>
                    {!isEditing && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => applyCidrToBlockValue('32')}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${!blockValue.includes('/') ? 'bg-slate-900 text-white border-slate-900' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                        >
                          Single IP
                        </button>
                        {CIDR_PRESETS.map(p => (
                          <button
                            key={p.prefix}
                            type="button"
                            onClick={() => applyCidrToBlockValue(p.prefix)}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${blockValue.endsWith(`/${p.prefix}`) ? 'bg-amber-600 text-white border-amber-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                            title={p.desc}
                          >
                            {p.label}
                          </button>
                        ))}
                        <div className="flex items-center gap-1 ml-1">
                          <span className="text-[11px] text-slate-500 font-semibold">/</span>
                          <input
                            type="number"
                            min="1"
                            max="32"
                            value={customPrefix}
                            onChange={(e) => {
                              setCustomPrefix(e.target.value);
                              if (cleanIpv4(blockValue) && Number(e.target.value) >= 1 && Number(e.target.value) <= 32) {
                                applyCidrToBlockValue(e.target.value);
                              }
                            }}
                            className="w-14 px-2 py-1 border border-slate-200 rounded-lg text-[11px] font-mono"
                            title="Custom CIDR prefix (1-32)"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
              {blockType === 'ip' && blockValue.includes('/') && !isEditing && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                  <p className="text-xs font-bold text-amber-900">
                    Are you sure you want to confirm?
                  </p>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    ⚠️ সতর্কতা: এটি মোবাইল ডাটা (GP/Robi/Banglalink) এর IP হলে এই রেঞ্জের (২৫৬টি IP) অন্যান্য সাধারণ কাস্টমারও ব্লক হয়ে সমস্যা হতে পারে। শুধু ব্রডব্যান্ড ISP বা নিশ্চিত স্প্যাম রেঞ্জ হলেই কনফার্ম করুন।
                  </p>
                  <label className="flex items-start gap-2 text-xs font-semibold text-amber-900 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={confirmRangeBlock}
                      onChange={(e) => setConfirmRangeBlock(e.target.checked)}
                      className="mt-0.5 rounded text-rose-600"
                    />
                    <span>Yes, I am sure and want to block this IP range</span>
                  </label>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Reason (Admin Note)</label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Competitor fake orders"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Message Shown to Blocked User</label>
                <input
                  type="text"
                  value={responseMsg}
                  onChange={(e) => setResponseMsg(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5">Duration</label>
                <div className="flex items-center gap-4 mb-2">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="radio" checked={isPermanent} onChange={() => setIsPermanent(true)} />
                    <span>Permanent</span>
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="radio" checked={!isPermanent} onChange={() => setIsPermanent(false)} />
                    <span>Custom Days</span>
                  </label>
                </div>
                {!isPermanent && (
                  <input
                    type="number"
                    min="1"
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                    placeholder="Number of days"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                    required
                  />
                )}
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (isEditing ? 'Saving...' : 'Blocking...') : (isEditing ? 'Save Changes' : 'Confirm Block')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
