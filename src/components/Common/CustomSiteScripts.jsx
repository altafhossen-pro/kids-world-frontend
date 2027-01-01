'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Injects admin-configured custom HTML/script snippets into document.head and document.body.
 * Uses createContextualFragment so <script> tags (inline and external src) execute reliably.
 */
export default function CustomSiteScripts({ siteScripts }) {
  const pathname = usePathname();
  const injectedRef = useRef([]);

  const isEnabled = Boolean(siteScripts?.isEnabled);
  const excludeAdmin = siteScripts?.excludeAdmin !== false;
  const headScript = siteScripts?.headScript || '';
  const bodyScript = siteScripts?.bodyScript || '';

  useEffect(() => {
    // Cleanup any previously injected nodes first
    injectedRef.current.forEach((node) => {
      try {
        if (node && node.parentNode) {
          node.parentNode.removeChild(node);
        }
      } catch (e) {}
    });
    injectedRef.current = [];

    if (!isEnabled) return;
    if (excludeAdmin && pathname?.startsWith('/admin')) return;

    const injectInto = (target, html, locationTag) => {
      if (!target || !html || !html.trim()) return;
      try {
        const range = document.createRange();
        range.selectNode(target);
        const fragment = range.createContextualFragment(html);
        const nodes = Array.from(fragment.childNodes);
        nodes.forEach((node) => {
          if (node.nodeType === 1) {
            node.setAttribute('data-kw-custom-script', locationTag);
          }
          target.appendChild(node);
          injectedRef.current.push(node);
        });
      } catch (err) {
        console.error(`CustomSiteScripts (${locationTag}) injection error:`, err);
      }
    };

    injectInto(document.head, headScript, 'head');
    injectInto(document.body, bodyScript, 'body');

    return () => {
      injectedRef.current.forEach((node) => {
        try {
          if (node && node.parentNode) {
            node.parentNode.removeChild(node);
          }
        } catch (e) {}
      });
      injectedRef.current = [];
    };
  }, [isEnabled, excludeAdmin, headScript, bodyScript, pathname]);

  return null;
}
