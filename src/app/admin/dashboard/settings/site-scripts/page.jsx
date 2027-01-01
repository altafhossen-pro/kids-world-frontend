'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Code2,
  ArrowLeft,
  Save,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getCookie } from 'cookies-next';
import { settingsAPI } from '@/services/api';
import { useAppContext } from '@/context/AppContext';
import PermissionDenied from '@/components/Common/PermissionDenied';

export default function SiteScriptsSettingsPage() {
  const { hasPermission, loading: contextLoading } = useAppContext();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    isEnabled: true,
    excludeAdmin: true,
    headScript: '',
    bodyScript: '',
  });

  const fetchScripts = async () => {
    try {
      setLoading(true);
      const res = await settingsAPI.getSiteScripts();
      if (res?.success && res.data) {
        setFormData({
          isEnabled: res.data.isEnabled !== undefined ? Boolean(res.data.isEnabled) : true,
          excludeAdmin: res.data.excludeAdmin !== undefined ? Boolean(res.data.excludeAdmin) : true,
          headScript: res.data.headScript || '',
          bodyScript: res.data.bodyScript || '',
        });
      }
    } catch (error) {
      toast.error('Failed to load site scripts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!contextLoading && hasPermission('settings', 'read')) {
      fetchScripts();
    } else if (!contextLoading) {
      setLoading(false);
    }
  }, [contextLoading, hasPermission]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const token = getCookie('token');
      const res = await settingsAPI.updateSiteScripts(formData, token);
      if (res?.success) {
        toast.success('Site scripts saved successfully!');
      } else {
        toast.error(res?.message || 'Failed to save site scripts');
      }
    } catch (error) {
      toast.error(error?.message || 'Error saving site scripts');
    } finally {
      setSaving(false);
    }
  };

  if (!contextLoading && !hasPermission('settings', 'read')) {
    return (
      <PermissionDenied
        title="Access Denied"
        message="You don't have permission to manage site scripts."
        showBackButton={true}
      />
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/dashboard/settings"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
            <Code2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Site Scripts (Head & Body)</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Inject Google Tag Manager, Analytics, Clarity, Verification Meta Tags & Custom Scripts
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchScripts}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Reload</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
          Loading site scripts...
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Toggles Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
              <div>
                <div className="text-sm font-bold text-slate-900">Enable Custom Scripts</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  Turn all head & body custom scripts on or off globally
                </div>
              </div>
              <input
                type="checkbox"
                checked={formData.isEnabled}
                onChange={(e) => setFormData(prev => ({ ...prev, isEnabled: e.target.checked }))}
                className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 cursor-pointer">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-slate-900">Exclude Admin Panel (/admin/*)</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Recommended: prevents tracking/chat widgets from loading inside Admin
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={formData.excludeAdmin}
                onChange={(e) => setFormData(prev => ({ ...prev, excludeAdmin: e.target.checked }))}
                className="w-5 h-5 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
            </label>
          </div>

          {/* Warning Banner */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 leading-relaxed">
              <strong>Note:</strong> Paste complete tags including <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">&lt;script&gt;...&lt;/script&gt;</code>, <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">&lt;meta ... /&gt;</code>, or <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono">&lt;noscript&gt;...&lt;/noscript&gt;</code>. Changes reflect on the storefront within ~30 seconds.
            </div>
          </div>

          {/* Head Script Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 font-mono text-xs">&lt;head&gt;</span>
                  <span>Header Scripts</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Injected inside <code className="font-mono">&lt;head&gt;</code> (e.g., Google Tag Manager, Google Analytics, Microsoft Clarity, Search Console Meta)
                </p>
              </div>
              {formData.headScript && (
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, headScript: '' }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear
                </button>
              )}
            </div>
            <div className="p-5">
              <textarea
                rows={9}
                value={formData.headScript}
                onChange={(e) => setFormData(prev => ({ ...prev, headScript: e.target.value }))}
                placeholder={`<!-- Example: Google Analytics / GTM / Clarity -->\n<script>\n  // Paste your <head> script here\n</script>`}
                spellCheck={false}
                className="w-full p-4 rounded-xl bg-slate-950 text-emerald-300 font-mono text-xs sm:text-sm leading-relaxed border border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Body Script Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 font-mono text-xs">&lt;body&gt;</span>
                  <span>Body Scripts</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Injected inside <code className="font-mono">&lt;body&gt;</code> (e.g., GTM noscript, live chat widgets, custom footer scripts)
                </p>
              </div>
              {formData.bodyScript && (
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, bodyScript: '' }))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear
                </button>
              )}
            </div>
            <div className="p-5">
              <textarea
                rows={9}
                value={formData.bodyScript}
                onChange={(e) => setFormData(prev => ({ ...prev, bodyScript: e.target.value }))}
                placeholder={`<!-- Example: GTM noscript / Live Chat Widget -->\n<script>\n  // Paste your <body> script here\n</script>`}
                spellCheck={false}
                className="w-full p-4 rounded-xl bg-slate-950 text-sky-300 font-mono text-xs sm:text-sm leading-relaxed border border-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Save Footer */}
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/20 disabled:opacity-50 cursor-pointer transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Site Scripts'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
